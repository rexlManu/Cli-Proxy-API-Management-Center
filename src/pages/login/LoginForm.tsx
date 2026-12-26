import { useId, useRef, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { Spinner } from '@/components/ayane/spinner';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { IconCheck, IconEye, IconEyeOff } from '@/components/ui/icons';

export interface LoginFormProps {
  /** 输入框中的连接地址（可能为空，此时回退到 detectedBase） */
  apiBase: string;
  detectedBase: string;
  editingBase: boolean;
  managementKey: string;
  showKey: boolean;
  rememberPassword: boolean;
  loading: boolean;
  success?: boolean;
  error: string;
  onApiBaseChange: (value: string) => void;
  onEditingBaseChange: (value: boolean) => void;
  onManagementKeyChange: (value: string) => void;
  onShowKeyChange: (value: boolean) => void;
  onRememberPasswordChange: (value: boolean) => void;
  onSubmit: () => void;
}

export function LoginForm({
  apiBase,
  detectedBase,
  editingBase,
  managementKey,
  showKey,
  rememberPassword,
  loading,
  success = false,
  error,
  onApiBaseChange,
  onEditingBaseChange,
  onManagementKeyChange,
  onShowKeyChange,
  onRememberPasswordChange,
  onSubmit,
}: LoginFormProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const keyId = useId();
  const errorId = useId();
  const keyInputRef = useRef<HTMLInputElement | null>(null);
  const locked = loading || success;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!locked) onSubmit();
  };

  const toggleKeyLabel = showKey ? t('login.hide_key') : t('login.show_key');

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <Field>
          <div className="flex items-center justify-between gap-3">
            <FieldLabel htmlFor={editingBase ? baseId : undefined}>
              {editingBase ? t('login.custom_connection_label') : t('login.connection_current')}
            </FieldLabel>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={editingBase}
              aria-controls={baseId}
              disabled={locked}
              onClick={() => {
                const next = !editingBase;
                onEditingBaseChange(next);
                if (!next) keyInputRef.current?.focus();
              }}
            >
              {editingBase ? t('login.connection_done') : t('login.connection_edit')}
            </Button>
          </div>
          {editingBase ? (
            <Input
              id={baseId}
              className="font-mono"
              type="url"
              inputMode="url"
              autoFocus
              autoComplete="url"
              spellCheck={false}
              placeholder={t('login.custom_connection_placeholder')}
              readOnly={locked}
              value={apiBase}
              onChange={(event) => onApiBaseChange(event.target.value)}
            />
          ) : (
            <div
              id={baseId}
              className="truncate font-mono text-sm text-fg-1"
              title={apiBase || detectedBase}
            >
              {apiBase || detectedBase}
            </div>
          )}
        </Field>

        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={keyId}>{t('login.management_key_label')}</FieldLabel>
          <InputGroup>
            <InputGroupInput
              ref={keyInputRef}
              id={keyId}
              type={showKey ? 'text' : 'password'}
              name="cpa-management-key"
              autoComplete="current-password"
              autoFocus={!editingBase}
              spellCheck={false}
              placeholder={t('login.management_key_placeholder')}
              readOnly={locked}
              value={managementKey}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => onManagementKeyChange(event.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                onClick={() => onShowKeyChange(!showKey)}
                aria-label={toggleKeyLabel}
                aria-pressed={showKey}
                title={toggleKeyLabel}
              >
                {showKey ? <IconEyeOff /> : <IconEye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {error ? (
            <FieldError id={errorId} className="wrap-anywhere">
              {error}
            </FieldError>
          ) : null}
        </Field>

        <SelectionCheckbox
          className="self-start pointer-coarse:min-h-10"
          checked={rememberPassword}
          onChange={onRememberPasswordChange}
          label={t('login.remember_password_label')}
        />
      </FieldGroup>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        disabled={locked}
        aria-busy={loading}
        data-state={success ? 'success' : loading ? 'loading' : undefined}
      >
        {success ? (
          <span className="flex items-center gap-2" role="status">
            <IconCheck size={16} />
            {t('common.connected_status')}
          </span>
        ) : (
          <>
            {loading ? <Spinner size="sm" aria-hidden /> : null}
            {loading ? t('login.submitting') : t('login.submit_button')}
          </>
        )}
      </Button>
    </form>
  );
}
