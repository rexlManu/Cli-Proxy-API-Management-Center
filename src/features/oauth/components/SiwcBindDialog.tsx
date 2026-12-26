import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import iconCodex from '@/assets/icons/codex.svg';
import { captureSiwcBindingApi, oauthApi, type SiwcBindResponse } from '@/services/api/oauth';
import { useAuthStore } from '@/stores/useAuthStore';
import type { AuthFileItem } from '@/types';
import { notifyAuthFilesChanged } from '@/features/authFiles/authFilesEvents';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { createOAuthAttempts, type OAuthAttempt } from '../oauthAttempts';
import { createSiwcStart, isSiwcCallbackValid } from '../siwcBinding';
import {
  AuthLinkStep,
  CallbackStep,
  DialogTitle,
  FlowError,
  FlowStatus,
  FlowSteps,
  FlowSuccess,
} from './FlowParts';

type Phase = 'starting' | 'wait' | 'ok' | 'error' | 'unsupported' | 'expired';
type Feedback = 'submitted' | 'invalid_callback' | 'callback_failed';

const CALLBACK_PLACEHOLDER = 'http://127.0.0.1:1455/auth/callback?code=…&state=…';

export interface SiwcBindDialogProps {
  open: boolean;
  file: AuthFileItem;
  onClose: () => void;
}

/**
 * Binds SIWC to one Codex account. Opening the dialog is the intent, so the session starts at
 * once. The parent mounts it with a new key per opening; closing cancels a pending session.
 */
export function SiwcBindDialog({ open, file, onClose }: SiwcBindDialogProps) {
  const { t } = useTranslation();
  const { name } = file;
  const [run, setRun] = useState(0);
  const [session, setSession] = useState<SiwcBindResponse>();
  const [phase, setPhase] = useState<Phase>('starting');
  const [callback, setCallback] = useState('');
  const [feedback, setFeedback] = useState<Feedback | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const attemptRef = useRef<OAuthAttempt | null>(null);
  const startRef = useRef<ReturnType<typeof createSiwcStart<SiwcBindResponse>> | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Another connection or a logout ends the session here; late answers must not be shown.
  useEffect(
    () =>
      useAuthStore.subscribe((current, previous) => {
        if (
          current.isAuthenticated !== previous.isAuthenticated ||
          current.apiBase !== previous.apiBase ||
          current.managementKey !== previous.managementKey
        ) {
          attemptRef.current?.invalidate();
          startRef.current?.close();
          closeRef.current();
        }
      }),
    []
  );

  useEffect(() => {
    const attempts = createOAuthAttempts({
      setTimeout: (fn, delay) => window.setTimeout(fn, delay),
      clearTimeout: (timer) => window.clearTimeout(timer),
    });
    const attempt = attempts.begin(name);
    attemptRef.current = attempt;
    const api = captureSiwcBindingApi();
    const startup = createSiwcStart({
      start: () => api.start(name),
      cancel: api.cancel,
      onResult: (result) => {
        if (!attempt.isCurrent()) return;
        const state = result.state;
        const url = new URL(result.url);
        if (
          result.status !== 'ok' ||
          result.flow !== 'siwc_bind' ||
          !state ||
          !['https:', 'http:'].includes(url.protocol) ||
          !(result.expires_in > 0)
        ) {
          throw new Error('Invalid binding session');
        }
        setSession(result);
        setPhase('wait');
        const expiresAt = Date.now() + result.expires_in * 1000;
        attempt.poll<{ status: 'wait' | 'ok' | 'error' | 'expired' }>(
          () =>
            Date.now() >= expiresAt
              ? Promise.resolve({ status: 'expired' as const })
              : oauthApi.getAuthStatus(state, attempt.signal),
          (result) => {
            setPhase(result.status);
            if (result.status === 'ok') {
              startup.complete();
              notifyAuthFilesChanged();
            }
            return result.status === 'wait';
          },
          () => setPhase('error'),
          2000
        );
      },
      onError: (error: unknown) => {
        if (!attempt.isCurrent()) return;
        setPhase(
          typeof error === 'object' && error !== null && 'status' in error && error.status === 404
            ? 'unsupported'
            : 'error'
        );
      },
    });
    startRef.current = startup;
    // One tick later, so an immediate unmount never opens a server session.
    const timer = window.setTimeout(() => void startup.start(), 0);
    return () => {
      window.clearTimeout(timer);
      attempt.invalidate();
      startup.close();
      if (attemptRef.current === attempt) attemptRef.current = null;
      if (startRef.current === startup) startRef.current = null;
    };
  }, [name, run]);

  const close = () => {
    attemptRef.current?.invalidate();
    startRef.current?.close();
    onClose();
  };

  const restart = () => {
    setSession(undefined);
    setCallback('');
    setFeedback('');
    setSubmitting(false);
    setPhase('starting');
    setRun((value) => value + 1);
  };

  const submit = async () => {
    const attempt = attemptRef.current;
    if (!session || !attempt?.isCurrent() || phase !== 'wait' || submitting) return;
    if (!isSiwcCallbackValid(callback, session.state)) {
      setFeedback('invalid_callback');
      return;
    }
    setSubmitting(true);
    setFeedback('');
    try {
      await oauthApi.submitCallback('codex', callback, attempt.signal);
      if (attempt.isCurrent()) setFeedback('submitted');
    } catch {
      if (attempt.isCurrent()) setFeedback('callback_failed');
    } finally {
      if (attempt.isCurrent()) setSubmitting(false);
    }
  };

  const account = deriveAuthFileIdentity(file).primary;
  const view =
    phase === 'ok' ? 'success' : phase === 'starting' || phase === 'wait' ? 'flow' : 'failed';

  return (
    <Modal
      open={open}
      onClose={close}
      width={500}
      title={<DialogTitle title={t('siwc.title')} caption={account} icon={iconCodex} />}
      footer={
        view === 'flow' ? (
          <FlowStatus
            tone={phase === 'starting' ? 'busy' : 'waiting'}
            label={t(phase === 'starting' ? 'siwc.starting' : 'siwc.wait')}
          >
            <Button variant="ghost" size="sm" onClick={close}>
              {t('siwc.cancel')}
            </Button>
          </FlowStatus>
        ) : undefined
      }
    >
      {view === 'flow' && (
        <FlowSteps>
          <AuthLinkStep
            url={session?.url}
            title={t('siwc.step_open')}
            openLabel={t('siwc.open')}
            copyLabel={t('siwc.copy')}
            pendingLabel={t('siwc.starting')}
          />
          <CallbackStep
            title={t('siwc.callback')}
            hint={t('siwc.hint')}
            placeholder={CALLBACK_PLACEHOLDER}
            submitLabel={t('siwc.submit')}
            value={callback}
            disabled={!session || phase !== 'wait'}
            submitDisabled={!callback.trim()}
            submitting={submitting}
            feedback={
              feedback
                ? {
                    tone: feedback === 'submitted' ? 'success' : 'error',
                    text: t(`siwc.${feedback}`),
                  }
                : undefined
            }
            onChange={(value) => {
              setCallback(value);
              if (feedback && feedback !== 'submitted') setFeedback('');
            }}
            onSubmit={() => void submit()}
          />
        </FlowSteps>
      )}

      {view === 'failed' && (
        <div className="flex flex-col items-start gap-4">
          <FlowError>{t(`siwc.${phase}`)}</FlowError>
          {phase !== 'unsupported' && <Button onClick={restart}>{t('siwc.retry')}</Button>}
        </div>
      )}

      {view === 'success' && (
        <FlowSuccess
          title={t('siwc.ok')}
          actions={<Button onClick={close}>{t('siwc.done')}</Button>}
        />
      )}
    </Modal>
  );
}
