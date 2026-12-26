import { useCallback, useId, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { FieldError, FieldGroup } from '@/components/ayane/field';
import { Spinner } from '@/components/ayane/spinner';
import { Textarea } from '@/components/ayane/textarea';
import { Collapsible } from '@/components/ui/Collapsible';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { useNotificationStore } from '@/stores';
import type {
  PrefixProxyEditorField,
  PrefixProxyEditorFieldValue,
  PrefixProxyEditorState,
} from '@/features/authFiles/hooks/useAuthFilesPrefixProxyEditor';
import {
  supportsAuthFileSiwc,
  supportsAuthFileUsingApi,
  supportsAuthFileWebsockets,
} from '@/features/authFiles/constants';
import { MAX_CREDENTIAL_WEIGHT } from '@/utils/credentialWeight';
import { AuthFileExcludedModelsField } from './AuthFileExcludedModelsField';
import { AuthFilePolicyFields } from './AuthFilePolicyFields';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { credentialPolicyError, readCredentialPolicy } from '../credentialPolicy';

/** Fields the API layer derives; the raw view shows only what the server sent. */
const DERIVED_INFO_KEYS = [
  'successCount',
  'failureCount',
  'recentRequests',
  'runtimeOnly',
  'authIndex',
  'statusMessage',
  'recovery',
  'modified',
  // Not 'email': the server uses the same key, so removing it would hide real data.
  'projectId',
];

/** Settings that are on or off, with the providers that have them. */
const SWITCHES = [
  { field: 'disableCooling', key: 'disable_cooling', supported: () => true },
  { field: 'websockets', key: 'websockets', supported: supportsAuthFileWebsockets },
  { field: 'useSiwc', key: 'use_siwc', supported: supportsAuthFileSiwc },
  { field: 'usingApi', key: 'using_api', supported: supportsAuthFileUsingApi },
] as const;

export type AuthFileDetailsDialogProps = {
  /** Heading; falls back to the file name. */
  title?: string;
  description?: string;
  /** Health, quota and facts of the account, shown above its settings. */
  overview?: ReactNode;
  disableControls: boolean;
  editor: PrefixProxyEditorState | null;
  updatedText: string;
  dirty: boolean;
  onClose: () => void;
  onCopyText: (text: string) => void | Promise<void>;
  onSave: () => void;
  onChange: (field: PrefixProxyEditorField, value: PrefixProxyEditorFieldValue) => void;
};

/** One account: how it is doing, its settings, and the raw file. Asks before it drops edits. */
export function AuthFileDetailsDialog(props: AuthFileDetailsDialogProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const hintIdBase = useId();
  const { disableControls, updatedText, dirty, onClose, onCopyText, onSave, onChange } = props;
  // The last account stays drawn while the dialog fades out.
  const [last, setLast] = useState(props.editor);
  if (props.editor && props.editor !== last) setLast(props.editor);
  const editor = props.editor ?? last;
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const locked = disableControls || editor?.saving === true || !editor?.json;

  const confirmClose = useCallback((): boolean | Promise<boolean> => {
    if (!dirty || editor?.saving === true) return true;
    return new Promise<boolean>((resolve) => {
      showConfirmation({
        title: t('providersPage.unsavedChanges.title'),
        message: t('providersPage.unsavedChanges.message'),
        variant: 'danger',
        confirmText: t('providersPage.unsavedChanges.discard'),
        cancelText: t('providersPage.unsavedChanges.keepEditing'),
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
  }, [dirty, editor?.saving, showConfirmation, t]);

  const handleCancelClick = useCallback(() => {
    void Promise.resolve(confirmClose()).then((ok) => {
      if (ok) onClose();
    });
  }, [confirmClose, onClose]);

  const handleSettingsLinkClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      if (editor?.saving) return;

      void Promise.resolve(confirmClose()).then((ok) => {
        if (ok) void navigate('/config?field=routingStrategy');
      });
    },
    [confirmClose, editor?.saving, navigate]
  );

  const formatJsonText = (text: string) => {
    if (!text) return '';
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  };
  const previewText = formatJsonText(updatedText);
  const invalidContentPreview = editor?.invalidContentPreview ?? '';
  const fileInfoText = editor?.fileInfoText ?? '';
  const displayInfoText = useMemo(() => {
    if (!fileInfoText) return '';
    try {
      const parsed = JSON.parse(fileInfoText) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        DERIVED_INFO_KEYS.forEach((key) => {
          delete record[key];
        });
        return JSON.stringify(record, null, 2);
      }
    } catch {
      /* 非 JSON 原样展示 */
    }
    return fileInfoText;
  }, [fileInfoText]);

  return (
    <Modal
      open={Boolean(props.editor)}
      onClose={onClose}
      confirmClose={confirmClose}
      width={640}
      closeDisabled={editor?.saving === true}
      title={props.title || editor?.fileName || ''}
      description={props.description}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={handleCancelClick}
            disabled={editor?.saving === true}
          >
            {dirty ? t('common.cancel') : t('common.close')}
          </Button>
          <Button
            onClick={onSave}
            loading={editor?.saving === true}
            disabled={
              disableControls ||
              editor?.saving === true ||
              !dirty ||
              !editor?.json ||
              Boolean(editor?.headersTouched && editor.headersError) ||
              Boolean(editor?.weightError) ||
              Boolean(credentialPolicyError(editor?.policy))
            }
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      {editor && (
        <div className="flex flex-col gap-6">
          {props.overview}
          {editor.loading ? (
            <p role="status" className="flex items-center gap-2 text-fg-3">
              <Spinner size="sm" aria-hidden />
              {t('auth_files.prefix_proxy_loading')}
            </p>
          ) : (
            <>
              {editor.error && (
                <Alert variant="negative">
                  <AlertTitle className="min-w-0 wrap-anywhere">{editor.error}</AlertTitle>
                </Alert>
              )}
              {editor.json && (
                <section
                  className="flex flex-col gap-4 border-t border-line pt-5"
                  aria-labelledby={`${hintIdBase}-settings`}
                >
                  <h3 className="text-base" id={`${hintIdBase}-settings`}>
                    {t('auth_files.section_settings')}
                  </h3>
                  <FieldGroup>
                    <Input
                      label={t('auth_files.note_label')}
                      value={editor.note}
                      placeholder={t('auth_files.note_placeholder')}
                      disabled={locked}
                      onChange={(e) => onChange('note', e.target.value)}
                    />
                    <Input
                      label={t('auth_files.prefix_label')}
                      value={editor.prefix}
                      disabled={locked}
                      onChange={(e) => onChange('prefix', e.target.value)}
                    />
                    <Input
                      label={t('auth_files.proxy_url_label')}
                      value={editor.proxyUrl}
                      placeholder={t('auth_files.proxy_url_placeholder')}
                      disabled={locked}
                      onChange={(e) => onChange('proxyUrl', e.target.value)}
                    />
                    <Input
                      label={t('auth_files.priority_label')}
                      value={editor.priority}
                      placeholder={t('auth_files.priority_placeholder')}
                      hint={t('auth_files.priority_hint')}
                      disabled={locked}
                      onChange={(e) => onChange('priority', e.target.value)}
                    />
                    <Input
                      label={t('auth_files.weight_label')}
                      type="number"
                      step="1"
                      max={MAX_CREDENTIAL_WEIGHT}
                      value={editor.weight}
                      placeholder="1"
                      // 取值语义进标签后的 InfoTip；「需开启加权轮询才生效」不读就会白填，
                      // 且含跳转链接（提示里无法键盘到达），作为常驻 note 留在输入框下方。
                      hint={t('auth_files.weight_hint')}
                      note={
                        <Trans
                          i18nKey="auth_files.weight_strategy_note"
                          components={{
                            settingsLink: (
                              <Link
                                to="/config?field=routingStrategy"
                                onClick={handleSettingsLinkClick}
                              />
                            ),
                          }}
                        />
                      }
                      error={editor.weightError ?? undefined}
                      disabled={locked}
                      onChange={(e) => onChange('weight', e.target.value)}
                    />
                    <div className="divide-y divide-line border-y border-line">
                      {SWITCHES.filter(({ supported }) => supported(editor.providerKey)).map(
                        ({ field, key }) => (
                          <div
                            key={field}
                            className="flex min-h-10 items-center justify-between gap-4 py-2"
                          >
                            <FieldLabel
                              as="label"
                              label={t(`auth_files.${key}_label`)}
                              hint={t(`auth_files.${key}_hint`)}
                              hintId={`${hintIdBase}-${field}`}
                            />
                            <ToggleSwitch
                              checked={editor[field]}
                              onChange={(value) => onChange(field, value)}
                              disabled={locked}
                              ariaLabel={t(`auth_files.${key}_label`)}
                              ariaDescribedBy={`${hintIdBase}-${field}`}
                            />
                          </div>
                        )
                      )}
                    </div>
                    <AuthFileExcludedModelsField
                      fileName={editor.fileName}
                      value={editor.excludedModelsText}
                      disabled={locked}
                      onChange={(value) => onChange('excludedModelsText', value)}
                    />
                    <div className="flex flex-col gap-1.5">
                      <FieldLabel
                        htmlFor={`${hintIdBase}-headers`}
                        label={t('auth_files.headers_label')}
                      />
                      <div className="font-mono">
                        <Textarea
                          id={`${hintIdBase}-headers`}
                          value={editor.headersText}
                          placeholder={t('auth_files.headers_placeholder')}
                          rows={4}
                          aria-invalid={Boolean(editor.headersError)}
                          aria-describedby={
                            editor.headersError ? `${hintIdBase}-headers-error` : undefined
                          }
                          disabled={locked}
                          onChange={(e) => onChange('headersText', e.target.value)}
                        />
                      </div>
                      <FieldError id={`${hintIdBase}-headers-error`}>
                        {editor.headersError}
                      </FieldError>
                    </div>
                    <AuthFilePolicyFields
                      draft={editor.policy ?? readCredentialPolicy(editor.json)}
                      disabled={disableControls || editor.saving}
                      onChange={onChange}
                    />
                  </FieldGroup>
                </section>
              )}
              <Collapsible label={t('auth_files.raw_file')} className="-mx-3">
                <div className="flex flex-col gap-4">
                  <RawText label={t('auth_files.prefix_proxy_info_label')} text={displayInfoText} />
                  {editor.json ? (
                    <RawText label={t('auth_files.prefix_proxy_source_label')} text={previewText} />
                  ) : (
                    <RawText
                      label={t('auth_files.prefix_proxy_invalid_content_label')}
                      text={invalidContentPreview}
                    />
                  )}
                  <div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void onCopyText(updatedText)}
                      disabled={editor.saving || !updatedText}
                    >
                      {t('common.copy')}
                    </Button>
                  </div>
                </div>
              </Collapsible>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Text to read and copy: focusable, so the keyboard can scroll and select it. */
function RawText({ label, text }: { label: string; text: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} label={label} />
      <div className="font-mono">
        <Textarea id={id} className="max-h-72" readOnly value={text} />
      </div>
    </div>
  );
}
