import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { FieldError } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import { Button } from '@/components/ui/Button';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { IconChevronDown } from '@/components/ui/icons';
import { checkLoginProxyUrl, maskProxyUrl, shouldShowLoginProxyError } from '../loginProxy';

export interface LoginProxyFieldProps {
  value: string;
  /** Trimmed value of the last login refused because of the proxy, if any. */
  rejectedValue: string | null;
  onChange: (value: string) => void;
}

/**
 * Optional page-level proxy for built-in and plugin OAuth logins. Collapsed by default so the one-click
 * tile flow stays the obvious path; while a value is set the collapsed row keeps showing it,
 * so an active proxy cannot be forgotten.
 */
export function LoginProxyField({ value, rejectedValue, onChange }: LoginProxyFieldProps) {
  const { t } = useTranslation();
  const panelId = useId();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(rejectedValue !== null);
  const [touched, setTouched] = useState(false);
  const focusOnExpand = useRef(false);

  const check = checkLoginProxyUrl(value);
  const active = check.kind !== 'empty';
  const showError = shouldShowLoginProxyError(value, { touched, rejectedValue });
  const invalid = check.kind === 'invalid' || showError;

  useEffect(() => {
    if (expanded && focusOnExpand.current) {
      focusOnExpand.current = false;
      inputRef.current?.focus();
    }
  }, [expanded]);

  // A refused login reveals the field so its inline error is visible once the dialog closes.
  const [seenRejectedValue, setSeenRejectedValue] = useState(rejectedValue);
  if (rejectedValue !== seenRejectedValue) {
    setSeenRejectedValue(rejectedValue);
    if (rejectedValue !== null) setExpanded(true);
  }

  const toggle = () => {
    focusOnExpand.current = !expanded;
    setExpanded((open) => !open);
  };

  const clear = () => {
    onChange('');
    setTouched(false);
    inputRef.current?.focus();
  };

  // Nothing set: the collapsed chip alone says it is optional, so no status is shown.
  const statusText = !active
    ? null
    : invalid
      ? t('auth_login.login_proxy_status_invalid')
      : maskProxyUrl(check.kind === 'valid' ? check.url : value);

  return (
    <div
      className="group/proxy ay-row"
      data-active={active || undefined}
      data-invalid={(active && invalid) || undefined}
    >
      <button
        type="button"
        className="flex min-h-10 w-full items-center gap-3 rounded-sm px-4 text-left hover:bg-glint"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className="font-medium text-fg-2">{t('auth_login.login_proxy_toggle')}</span>
        {statusText && (
          <span className="min-w-0 truncate font-mono text-xs text-fg-1 group-data-invalid/proxy:font-sans group-data-invalid/proxy:text-negative">
            {statusText}
          </span>
        )}
        <IconChevronDown
          size={14}
          aria-hidden="true"
          className={cn('ml-auto shrink-0 text-fg-3', expanded && 'rotate-180')}
        />
      </button>

      <div
        id={panelId}
        className="flex max-w-xl flex-col gap-1.5 px-4 pt-1 pb-4"
        hidden={!expanded}
      >
        <FieldLabel htmlFor={inputId} label={t('auth_login.login_proxy_label')} />
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 font-mono">
            <Input
              ref={inputRef}
              id={inputId}
              type="text"
              inputMode="url"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onBlur={() => setTouched(true)}
              placeholder={t('auth_login.login_proxy_placeholder')}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={showError}
              aria-describedby={showError ? errorId : undefined}
            />
          </div>
          {value && (
            <Button variant="ghost" onClick={clear}>
              {t('auth_login.login_proxy_clear')}
            </Button>
          )}
        </div>
        {showError && <FieldError id={errorId}>{t('auth_login.login_proxy_invalid')}</FieldError>}
      </div>
    </div>
  );
}
