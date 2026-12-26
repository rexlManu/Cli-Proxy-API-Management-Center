import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { getAuthFileIcon } from '@/features/authFiles/constants';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { createOAuthAttempts } from '@/features/oauth/oauthAttempts';
import { validateDevinCallback } from '@/features/oauth/devinOAuth';
import {
  AuthLinkStep,
  CallbackStep,
  DeviceCodeStep,
  DialogTitle,
  FlowError,
  FlowStatus,
  FlowSteps,
  FlowSuccess,
  type FlowFeedback,
} from '@/features/oauth/components/FlowParts';
import { captureCredentialRecovery } from '@/services/api/credentialRecovery';
import { apiClient } from '@/services/api/client';
import { useAuthStore, useThemeStore } from '@/stores';
import type { AuthFileItem } from '@/types/authFile';
import { getErrorMessage } from '@/utils/helpers';
import { readUpstreamError } from '@/utils/upstreamError';

type Login = { state: string; url: string; code?: string };
type Phase = 'starting' | 'wait' | 'success' | 'error';

/**
 * Targeted re-sign-in for one credential. Opening the dialog is the intent, so the session
 * starts immediately; the backend binds it to this credential and updates it in place.
 * Each run owns one attempt: closing, retrying or switching connection cancels it.
 */
export function CredentialRecoveryDialog({
  file,
  revision,
  onClose,
  onRefresh,
}: {
  file: AuthFileItem;
  revision: number;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>('starting');
  const [login, setLogin] = useState<Login>();
  const [error, setError] = useState('');
  const [callback, setCallback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FlowFeedback>();
  const [attempts] = useState(() =>
    createOAuthAttempts({
      setTimeout: (cb, ms) => window.setTimeout(cb, ms),
      clearTimeout: (id) => window.clearTimeout(id),
    })
  );
  // The list reload after sign-in hands us a new `file` object and the parent passes fresh
  // callbacks each render; neither may restart the session, so the run effect reads refs.
  const latest = useRef({ file, onRefresh, t });
  useEffect(() => {
    latest.current = { file, onRefresh, t };
  });

  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((current, prev) => {
      if (
        current.isAuthenticated !== prev.isAuthenticated ||
        current.apiBase !== prev.apiBase ||
        current.managementKey !== prev.managementKey ||
        revision !== apiClient.getConnectionRevision()
      ) {
        attempts.invalidateAll();
        onClose();
      }
    });
    return unsubscribe;
  }, [attempts, onClose, revision]);

  useEffect(() => {
    if (revision !== apiClient.getConnectionRevision()) return;
    const { file: target, t: tr } = latest.current;
    const attempt = attempts.begin('recovery');
    const current = () => attempt.isCurrent() && revision === apiClient.getConnectionRevision();
    const api = captureCredentialRecovery(target, current);
    let cancelSession = () => {};
    const fail = (message: string) => {
      if (!current()) return;
      setError(message);
      setPhase('error');
    };

    // Deferred one tick: an immediate unmount (StrictMode's double effect, a quick close)
    // clears the timer before any server session exists.
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.start();
        const state = res.state;
        if (state) {
          cancelSession = () => void api.cancel(state).catch(() => {});
          if (!current()) {
            cancelSession();
            return;
          }
        }
        if (!current()) return;
        if (!state || !/^https?:\/\//i.test(res.url)) {
          fail(tr('auth_login.missing_state'));
          return;
        }
        setLogin({ state, url: res.url, code: res.user_code });
        setPhase('wait');
        attempt.poll(
          () => api.status(state, attempt.signal),
          (status) => {
            if (!current()) return false;
            if (status.status === 'wait') return true;
            cancelSession = () => {}; // The server closed the session itself.
            if (status.status === 'ok' && !status.error) setPhase('success');
            else fail(status.error || tr('common.error'));
            latest.current.onRefresh();
            return false;
          },
          (err) => fail(getErrorMessage(err, tr('common.error'))),
          3000
        );
      } catch (err) {
        fail(getErrorMessage(err, tr('common.error')));
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
      attempt.invalidate();
      cancelSession();
    };
  }, [attempts, revision, run]);

  const retry = () => {
    setLogin(undefined);
    setError('');
    setCallback('');
    setSubmitting(false);
    setFeedback(undefined);
    setPhase('starting');
    setRun((value) => value + 1);
  };

  const submit = async () => {
    const attempt = attempts.get('recovery');
    if (!attempt || !login || submitting || revision !== apiClient.getConnectionRevision()) return;
    if (validateDevinCallback(callback, login.state)) {
      setFeedback({ tone: 'error', text: t('recovery.wrongCallback') });
      return;
    }
    const current = () => attempt.isCurrent() && revision === apiClient.getConnectionRevision();
    setSubmitting(true);
    setFeedback(undefined);
    try {
      await captureCredentialRecovery(file, current).callback(callback.trim(), attempt.signal);
      if (current()) {
        setFeedback({ tone: 'success', text: t('auth_login.oauth_callback_success') });
        setCallback('');
      }
    } catch (err) {
      if (current()) setFeedback({ tone: 'error', text: getErrorMessage(err, t('common.error')) });
    } finally {
      if (current()) setSubmitting(false);
    }
  };

  const identity = deriveAuthFileIdentity(file);
  const account = identity.kind === 'fileName' ? file.name : identity.primary || file.name;
  const inFlow = phase === 'starting' || phase === 'wait';

  return (
    <Modal
      open
      onClose={onClose}
      width={500}
      title={
        <DialogTitle
          title={t('recovery.sign_in')}
          caption={account}
          icon={getAuthFileIcon(String(file.type ?? file.provider ?? ''), resolvedTheme) ?? ''}
        />
      }
      footer={
        inFlow ? (
          <FlowStatus
            tone={phase === 'wait' ? 'waiting' : 'busy'}
            label={t(phase === 'wait' ? 'auth_login.tile_waiting' : 'siwc.starting')}
          >
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('common.cancel')}
            </Button>
          </FlowStatus>
        ) : undefined
      }
    >
      {inFlow && (
        <FlowSteps>
          <AuthLinkStep
            url={login?.url}
            note={t('recovery.sign_in_hint')}
            title={t('auth_login.step_open_auth_page')}
            openLabel={t('siwc.open')}
            copyLabel={t('siwc.copy')}
            pendingLabel={t('siwc.starting')}
          />
          {login?.code ? (
            <DeviceCodeStep code={login.code} />
          ) : (
            <CallbackStep
              title={t('auth_login.oauth_callback_label')}
              placeholder={t('auth_login.oauth_callback_placeholder')}
              submitLabel={t('siwc.submit')}
              value={callback}
              disabled={!login}
              submitDisabled={!callback.trim()}
              submitting={submitting}
              feedback={feedback}
              onChange={(value) => {
                setCallback(value);
                if (feedback?.tone === 'error') setFeedback(undefined);
              }}
              onSubmit={() => void submit()}
            />
          )}
        </FlowSteps>
      )}

      {phase === 'error' && (
        <div className="flex flex-col items-start gap-4">
          <FlowError>{readUpstreamError(error)}</FlowError>
          <Button onClick={retry}>{t('auth_login.restart_login')}</Button>
        </div>
      )}

      {phase === 'success' && (
        <FlowSuccess
          title={t('recovery.signed_in')}
          actions={<Button onClick={onClose}>{t('siwc.done')}</Button>}
        />
      )}
    </Modal>
  );
}
