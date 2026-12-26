/** What every sign-in dialog is made of: provider sign-in, Vertex import, SIWC, re-sign-in. */

import { useId, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { Button as AyaneButton } from '@/components/ayane/button';
import { FieldDescription, FieldError } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import { Skeleton } from '@/components/ayane/skeleton';
import { Spinner } from '@/components/ayane/spinner';
import { Button } from '@/components/ui/Button';
import { InfoTip } from '@/components/ui/Tooltip';
import { IconCheck, IconExternalLink } from '@/components/ui/icons';
import { splitAuthUrl } from '../flowView';
import { BrandGlyph } from './BrandGlyph';
import { CopyButton } from './CopyButton';

export interface DialogHeading {
  title: string;
  /** The account a dialog is about; a plain sign-in has none. */
  caption?: string;
  icon: string;
}

export function DialogTitle({ title, caption, icon }: DialogHeading) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <BrandGlyph src={icon} size={28} className="size-7 shrink-0 object-contain" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{title}</span>
        {caption && (
          <span className="truncate text-xs font-normal text-fg-3" title={caption}>
            {caption}
          </span>
        )}
      </span>
    </span>
  );
}

export function FlowError({ children }: { children: ReactNode }) {
  return (
    <Alert variant="negative">
      <AlertTitle className="min-w-0 font-medium wrap-anywhere">{children}</AlertTitle>
    </Alert>
  );
}

export function FlowSteps({ children }: { children: ReactNode }) {
  return (
    <ol className="flex list-decimal flex-col gap-5 pl-5 marker:font-medium marker:text-fg-3">
      {children}
    </ol>
  );
}

export function FlowStep({
  title,
  titleFor,
  note,
  aside,
  children,
}: {
  title: string;
  /** Makes the title the label of this control. */
  titleFor?: string;
  /** Only needed now and then, so it sits in an InfoTip after the title. */
  note?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="pl-1">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-h-5 items-center font-medium text-fg-1">
          {titleFor ? <label htmlFor={titleFor}>{title}</label> : <span>{title}</span>}
          {note ? <InfoTip content={note} label={title} /> : null}
          {aside ? <span className="ml-2 text-xs font-normal text-fg-3">{aside}</span> : null}
        </div>
        {children}
      </div>
    </li>
  );
}

/** The sign-in link: to check, to copy and to open. A placeholder while it is generated. */
export function AuthLinkStep({
  url,
  note,
  title,
  openLabel,
  copyLabel,
  pendingLabel,
}: {
  url?: string;
  note?: string;
  title: string;
  openLabel: string;
  copyLabel: string;
  pendingLabel: string;
}) {
  const parts = url ? splitAuthUrl(url) : null;
  const open = (
    <>
      {openLabel}
      <IconExternalLink data-icon="inline-end" aria-hidden="true" />
    </>
  );
  return (
    <FlowStep title={title} note={note}>
      <div
        className="flex h-9 min-w-0 items-center gap-2 rounded-sm ay-inset pr-1 pl-2.5 pointer-coarse:h-11"
        aria-busy={!url}
      >
        {parts ? (
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg-3" title={url}>
            {/* The host stands out, so the reader can check where the link leads. */}
            <span className="text-fg-1">{parts.host}</span>
            {parts.rest}
          </span>
        ) : (
          <Skeleton className="mr-1.5 h-3 flex-1" role="img" aria-label={pendingLabel} />
        )}
        {url && <CopyButton value={url} label={copyLabel} />}
      </div>
      <div>
        {url ? (
          <AyaneButton
            variant="primary"
            nativeButton={false}
            render={<a href={url} target="_blank" rel="noopener noreferrer" />}
          >
            {open}
          </AyaneButton>
        ) : (
          <Button disabled>{open}</Button>
        )}
      </div>
    </FlowStep>
  );
}

export function DeviceCodeStep({ code }: { code: string }) {
  const { t } = useTranslation();
  return (
    <FlowStep title={t('auth_login.step_enter_device_code')}>
      <div className="flex flex-wrap items-center gap-3">
        <output
          className="rounded-sm ay-inset px-3 py-2 font-mono text-xl text-fg-1 select-all"
          aria-label={t('auth_login.device_code_label')}
        >
          {code}
        </output>
        <CopyButton value={code} label={t('auth_login.device_code_copy')} showLabel />
      </div>
    </FlowStep>
  );
}

export type FlowFeedback = { tone: 'success' | 'error'; text: string };

/** For a browser that cannot reach the proxy: paste the address the sign-in ended on. */
export function CallbackStep({
  title,
  hint,
  aside,
  placeholder,
  submitLabel,
  value,
  disabled,
  submitDisabled = false,
  submitting = false,
  feedback,
  onChange,
  onSubmit,
}: {
  title: string;
  hint?: string;
  aside?: ReactNode;
  placeholder: string;
  submitLabel: string;
  value: string;
  disabled: boolean;
  submitDisabled?: boolean;
  submitting?: boolean;
  feedback?: FlowFeedback;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : '';
  const feedbackId = feedback ? `${id}-feedback` : '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <FlowStep title={title} titleFor={id} aside={aside}>
      {hint ? (
        <FieldDescription id={hintId} className="wrap-anywhere">
          {hint}
        </FieldDescription>
      ) : null}
      <form className="flex min-w-0 flex-wrap gap-2" onSubmit={submit}>
        <div className="min-w-0 flex-1 basis-56 font-mono">
          <Input
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={feedback?.tone === 'error'}
            aria-describedby={[feedbackId, hintId].filter(Boolean).join(' ') || undefined}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={disabled || submitDisabled}
          loading={submitting}
        >
          {submitLabel}
        </Button>
      </form>
      {feedback?.tone === 'error' ? (
        <FieldError id={feedbackId} className="wrap-anywhere">
          {feedback.text}
        </FieldError>
      ) : feedback ? (
        <p id={feedbackId} role="status" className="text-xs text-fg-2">
          {feedback.text}
        </p>
      ) : null}
    </FlowStep>
  );
}

/** The footer of a running sign-in: what it waits for, and the way out. */
export function FlowStatus({
  tone = 'waiting',
  label,
  children,
}: {
  tone?: 'busy' | 'waiting' | 'error';
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 border-t border-line pt-3">
      <p
        role="status"
        aria-live="polite"
        data-tone={tone}
        className="flex min-w-0 items-center gap-2 text-xs text-fg-2 data-[tone=error]:text-negative"
      >
        {tone === 'busy' ? (
          <Spinner size="sm" aria-hidden />
        ) : (
          <span
            aria-hidden="true"
            data-tone={tone}
            className="size-1.5 shrink-0 rounded-full bg-brand data-[tone=error]:bg-negative"
          />
        )}
        <span className="min-w-0 wrap-anywhere">{label}</span>
      </p>
      {children}
    </div>
  );
}

/** The end of a sign-in that worked. */
export function FlowSuccess({
  title,
  actions,
  children,
}: {
  title: string;
  actions: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-3 text-center" role="status">
      <span className="grid size-10 place-items-center rounded-sm ay-slot text-positive">
        <IconCheck size={20} aria-hidden="true" />
      </span>
      <div className="text-base font-semibold text-fg-1">{title}</div>
      {children}
      <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  );
}
