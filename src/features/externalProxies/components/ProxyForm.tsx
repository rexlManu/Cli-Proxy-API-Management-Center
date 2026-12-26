import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError, FieldGroup } from '@/components/ayane/field';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import type { ExternalProxy, ExternalProxyInput } from '@/services/api/externalProxies';
import { getErrorMessage } from '@/utils/helpers';

interface ProxyFormProps {
  open: boolean;
  /** Null adds a new proxy. */
  proxy: ExternalProxy | null;
  onClose: () => void;
  onSave: (input: ExternalProxyInput) => Promise<void>;
}

/** Mount with a new key per opening, so typed keys never survive a closed form. */
export function ProxyForm({ open, proxy, onClose, onSave }: ProxyFormProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState<ExternalProxyInput>(() => ({
    name: proxy?.name ?? '',
    base_url: proxy?.base_url ?? '',
    api_key: '',
    management_key: '',
    disabled: proxy?.disabled ?? false,
  }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const keepsKeys = proxy !== null && input.base_url.trim() === proxy.base_url;
  const complete =
    input.name.trim() !== '' &&
    input.base_url.trim() !== '' &&
    (keepsKeys || (input.api_key.trim() !== '' && input.management_key.trim() !== ''));

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      await onSave(input);
      onClose();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause, t('external_proxies.save_failed')));
    } finally {
      setSaving(false);
    }
  };

  const keyPlaceholder = keepsKeys ? t('external_proxies.key_unchanged') : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={saving}
      title={t(proxy === null ? 'external_proxies.add' : 'external_proxies.edit')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="external-proxy-form" loading={saving} disabled={!complete}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id="external-proxy-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (complete && !saving) void save();
        }}
      >
        <FieldGroup>
          <Input
            label={t('external_proxies.name')}
            value={input.name}
            autoFocus
            maxLength={100}
            disabled={saving}
            onChange={(event) => setInput({ ...input, name: event.target.value })}
          />
          <Input
            label={t('external_proxies.endpoint')}
            placeholder="https://proxy.example.com"
            inputMode="url"
            autoComplete="off"
            value={input.base_url}
            disabled={saving}
            onChange={(event) => setInput({ ...input, base_url: event.target.value })}
          />
          <Input
            label={t('external_proxies.api_key')}
            hint={t('external_proxies.api_key_hint')}
            type="password"
            autoComplete="new-password"
            placeholder={keyPlaceholder}
            value={input.api_key}
            disabled={saving}
            onChange={(event) => setInput({ ...input, api_key: event.target.value })}
          />
          <Input
            label={t('external_proxies.management_key')}
            note={t('external_proxies.management_key_note')}
            type="password"
            autoComplete="new-password"
            placeholder={keyPlaceholder}
            value={input.management_key}
            disabled={saving}
            onChange={(event) => setInput({ ...input, management_key: event.target.value })}
          />
          <ToggleSwitch
            checked={!input.disabled}
            disabled={saving}
            label={t('external_proxies.enabled')}
            onChange={(enabled) => setInput({ ...input, disabled: !enabled })}
          />
          {error ? <FieldError className="wrap-anywhere">{error}</FieldError> : null}
        </FieldGroup>
      </form>
    </Modal>
  );
}
