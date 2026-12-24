import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { IconExternalLink, IconLoader2 } from '@/components/ui/icons';
import iconCodex from '@/assets/icons/codex.svg';
import { captureSiwcBindingApi, oauthApi, type SiwcBindResponse } from '@/services/api/oauth';
import { useAuthStore } from '@/stores/useAuthStore';
import type { AuthFileItem } from '@/types';
import { notifyAuthFilesChanged } from '@/features/authFiles/authFilesEvents';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { createOAuthAttempts, type OAuthAttempt } from '../oauthAttempts';
import { splitAuthUrl } from '../flowView';
import { createSiwcStart, isSiwcCallbackValid } from '../siwcBinding';
import { CopyButton } from './CopyButton';
import { DialogTitle } from './OAuthFlowDialog';
import dialogStyles from './OAuthFlowDialog.module.scss';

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
      className={dialogStyles.dialog}
      title={<DialogTitle title={t('siwc.title')} caption={account} icon={iconCodex} />}
      footer={
        view === 'flow' ? (
          <FlowStatusBar
            generating={phase === 'starting'}
            onCancel={close}
            label={t(phase === 'starting' ? 'siwc.starting' : 'siwc.wait')}
            cancelLabel={t('siwc.cancel')}
          />
        ) : undefined
      }
    >
      <div className={dialogStyles.view} key={view}>
        {view === 'flow' && (
          <div className={dialogStyles.stack}>
            <ol className={dialogStyles.steps}>
              <OpenStep url={session?.url} />
              <CallbackStep
                disabled={!session || phase !== 'wait'}
                value={callback}
                submitting={submitting}
                feedback={feedback}
                onChange={(value) => {
                  setCallback(value);
                  if (feedback && feedback !== 'submitted') setFeedback('');
                }}
                onSubmit={() => void submit()}
              />
            </ol>
          </div>
        )}

        {view === 'failed' && (
          <div className={dialogStyles.stack}>
            <div className={dialogStyles.alert} role="alert">
              {t(`siwc.${phase}`)}
            </div>
            {phase !== 'unsupported' && (
              <div>
                <Button type="button" onClick={restart}>
                  {t('siwc.retry')}
                </Button>
              </div>
            )}
          </div>
        )}

        {view === 'success' && (
          <div className={dialogStyles.result} role="status">
            <svg className={dialogStyles.successMark} viewBox="0 0 52 52" aria-hidden="true">
              <path className={dialogStyles.successCheck} d="M16 27l7 7 14-15" />
            </svg>
            <div className={dialogStyles.resultTitle}>{t('siwc.ok')}</div>
            <div className={dialogStyles.resultActions}>
              <Button type="button" onClick={close}>
                {t('siwc.done')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Step({
  title,
  titleFor,
  children,
}: {
  title: string;
  titleFor?: string;
  children: ReactNode;
}) {
  return (
    <li className={dialogStyles.step}>
      <span className={dialogStyles.stepIndex} aria-hidden="true" />
      <div className={dialogStyles.stepBody}>
        <div className={dialogStyles.stepHead}>
          {titleFor ? (
            <label className={dialogStyles.stepTitle} htmlFor={titleFor}>
              {title}
            </label>
          ) : (
            <span className={dialogStyles.stepTitle}>{title}</span>
          )}
        </div>
        {children}
      </div>
    </li>
  );
}

function OpenStep({ url }: { url?: string }) {
  const { t } = useTranslation();
  const parts = url ? splitAuthUrl(url) : null;
  return (
    <Step title={t('siwc.step_open')}>
      <div className={dialogStyles.urlField} aria-busy={!url}>
        {parts ? (
          <span className={dialogStyles.urlText} title={url}>
            <span className={dialogStyles.urlHost}>{parts.host}</span>
            <span className={dialogStyles.urlRest}>{parts.rest}</span>
          </span>
        ) : (
          <span className={dialogStyles.urlSkeleton} aria-label={t('siwc.starting')} />
        )}
        {url && <CopyButton value={url} label={t('siwc.copy')} />}
      </div>
      <div>
        <Button
          type="button"
          disabled={!url}
          onClick={() => url && window.open(url, '_blank', 'noopener,noreferrer')}
        >
          {t('siwc.open')}
          <IconExternalLink size={14} aria-hidden="true" />
        </Button>
      </div>
    </Step>
  );
}

function CallbackStep({
  disabled,
  value,
  submitting,
  feedback,
  onChange,
  onSubmit,
}: {
  disabled: boolean;
  value: string;
  submitting: boolean;
  feedback: Feedback | '';
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const hintId = useId();
  const feedbackId = useId();
  const isError = feedback === 'invalid_callback' || feedback === 'callback_failed';

  return (
    <Step title={t('siwc.callback')} titleFor={inputId}>
      <p className={dialogStyles.stepHint} id={hintId}>
        {t('siwc.hint')}
      </p>
      <form
        className={dialogStyles.callbackRow}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <input
          id={inputId}
          className={`input ${dialogStyles.callbackInput}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={CALLBACK_PLACEHOLDER}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={isError}
          aria-describedby={feedback ? `${feedbackId} ${hintId}` : hintId}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={disabled || submitting || !value.trim()}
        >
          {submitting && (
            <IconLoader2 size={14} className={dialogStyles.spinning} aria-hidden="true" />
          )}
          {t('siwc.submit')}
        </Button>
      </form>
      {feedback && (
        <p
          id={feedbackId}
          className={isError ? dialogStyles.feedbackError : dialogStyles.feedbackSuccess}
          role={isError ? 'alert' : 'status'}
        >
          {t(`siwc.${feedback}`)}
        </p>
      )}
    </Step>
  );
}

function FlowStatusBar({
  generating,
  label,
  cancelLabel,
  onCancel,
}: {
  generating: boolean;
  label: string;
  cancelLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className={dialogStyles.statusBar} data-tone="waiting">
      <p className={dialogStyles.statusText} role="status" aria-live="polite">
        {generating ? (
          <IconLoader2 size={13} className={dialogStyles.spinning} aria-hidden="true" />
        ) : (
          <span className={dialogStyles.statusDot} aria-hidden="true" />
        )}
        <span className={dialogStyles.statusLabel}>{label}</span>
      </p>
      <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
        {cancelLabel}
      </Button>
    </div>
  );
}
