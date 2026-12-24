/**
 * Client API keys: who may use the proxy, on which accounts, and up to which quota.
 *
 * Keys live in the server configuration. Everything else belongs to a policy stored
 * under the hash of the key, so a key cannot be changed here, only added or deleted.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRowTravel } from '@/components/providers/hooks/useRowTravel';
import rows from '@/components/providers/RowList.module.scss';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { getTypeLabel } from '@/features/authFiles/constants';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { saveApiKeyName } from '@/features/config/apiKeyNames';
import { useNow } from '@/hooks/useNow';
import { apiKeysApi, clientKeysApi } from '@/services/api';
import type { KeyPolicy } from '@/services/api/clientKeys';
import { guardConfigConnection } from '@/services/api/configValue';
import { useAuthStore, useConfigStore, useNotificationStore } from '@/stores';
import { copyToClipboard } from '@/utils/clipboard';
import { getErrorMessage } from '@/utils/helpers';
import { KeyEditor, type KeyAccountOption } from './components/KeyEditor';
import { KeyRow } from './components/KeyRow';
import { clientKeyId, externalScope, isExternalAccount, summarizeUsage } from './model';
import { USAGE_DAYS, useClientKeys, type ClientKey } from './useClientKeys';
import styles from './ApiKeysPage.module.scss';

export function ApiKeysPage() {
  const apiBase = useAuthStore((state) => state.apiBase);
  return <ScopedApiKeysPage key={apiBase} apiBase={apiBase} />;
}

function ScopedApiKeysPage({ apiBase }: { apiBase: string }) {
  const { t } = useTranslation();
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const fetchConfig = useConfigStore((state) => state.fetchConfig);
  const showNotification = useNotificationStore((state) => state.showNotification);
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const nowMs = useNow(true);
  const { data, error, reload } = useClientKeys();
  // The session number remounts the editor, so each opening starts from the stored policy.
  const [editor, setEditor] = useState<{ session: number; apiKey: ClientKey | null }>({
    session: 0,
    apiKey: null,
  });
  const [editorOpen, setEditorOpen] = useState(false);
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const listRef = useRowTravel<HTMLUListElement>();

  const accounts = useMemo<KeyAccountOption[]>(() => {
    if (!data) return [];
    const usageOf = (id: string) =>
      data.accounts
        .filter((account) => account.id === id)
        .map(
          (account) => `${t(`client_keys.window_${account.window}`)} ${Math.round(account.used)}%`
        )
        .join(' · ');
    const fromFiles = data.files.flatMap((file) =>
      typeof file.id === 'string' && file.id
        ? [
            {
              id: file.id,
              name: deriveAuthFileIdentity(file).primary,
              provider: getTypeLabel(t, String(file.provider ?? file.type ?? '')),
              disabled: file.disabled === true,
              usage: usageOf(file.id),
            },
          ]
        : []
    );
    const fromConfig = data.configAccounts.map(({ id, provider, label }) => ({
      id,
      // Labels repeat for every key of a provider. The end of the ID tells them apart.
      name: `${label} (${id.slice(-6)})`,
      provider: getTypeLabel(t, provider),
      disabled: false,
      usage: usageOf(id),
    }));
    return [...fromFiles, ...fromConfig].sort(
      (a, b) => a.provider.localeCompare(b.provider) || a.name.localeCompare(b.name)
    );
  }, [data, t]);

  const usageByKey = useMemo(
    () =>
      new Map(
        data?.keys.map((key) => [key.id, summarizeUsage(data.usage, key.id, nowMs, USAGE_DAYS)])
      ),
    [data, nowMs]
  );

  const accountName = (id: string) =>
    accounts.find((account) => account.id === id)?.name ??
    // Usage of an external proxy is counted per protocol, such as "external:ab12:claude".
    data?.externalProxies.find((proxy) => id.startsWith(proxy.account))?.name ??
    id;

  const openEditor = (apiKey: ClientKey | null) => {
    setEditor((current) => ({ session: current.session + 1, apiKey }));
    setEditorOpen(true);
  };

  const afterChange = async () => {
    await Promise.all([reload(), fetchConfig(true).catch(() => undefined)]);
  };

  const handleSave = async (value: string, policy: KeyPolicy) => {
    // Rules come first, so a new key never works without them.
    const assertConnection = guardConfigConnection();
    await clientKeysApi.savePolicy(clientKeyId(value), policy);
    assertConnection();
    if (editor.apiKey === null) await apiKeysApi.add(value);
    // The server has the label now, so the old browser name must not come back.
    saveApiKeyName(apiBase, value, '');
    showNotification(t('client_keys.saved'), 'success');
    await afterChange();
  };

  const handleCopy = async (key: ClientKey) => {
    const copied = await copyToClipboard(key.value);
    showNotification(
      t(copied ? 'notification.link_copied' : 'notification.copy_failed'),
      copied ? 'success' : 'error'
    );
  };

  const handleDelete = (key: ClientKey) => {
    showConfirmation({
      title: t('client_keys.delete_title'),
      message: t('client_keys.delete_message', {
        name: key.name || t('client_keys.unnamed'),
      }),
      confirmText: t('common.delete'),
      variant: 'danger',
      onConfirm: async () => {
        try {
          await apiKeysApi.remove(key.value);
        } catch (cause: unknown) {
          showNotification(getErrorMessage(cause, t('client_keys.error_save')), 'error');
        }
        await afterChange();
      },
    });
  };

  const accountNames = (policy: KeyPolicy | null) =>
    policy?.restrict
      ? Object.keys(policy.accounts ?? {})
          .filter((id) => !isExternalAccount(id))
          .map(accountName)
      : null;
  const externalNames = (policy: KeyPolicy | null) =>
    (data?.externalProxies ?? []).flatMap((proxy) => {
      const scope = externalScope(policy, proxy.account);
      if (scope === null) return [];
      return scope === 'all'
        ? proxy.name
        : `${proxy.name} (${t(`client_keys.external_scope_${scope}`)})`;
    });

  const addButton = (
    <Button onClick={() => openEditor(null)} disabled={!connected}>
      {t('client_keys.add')}
    </Button>
  );

  return (
    <div className={rows.page} aria-busy={(!data && !error) || undefined}>
      <header className={rows.header}>
        <h1>{t('nav.api_keys')}</h1>
        {data && data.keys.length > 0 && addButton}
      </header>

      {error && (
        <div className={rows.error} role="alert">
          <span>{t('client_keys.load_failed', { message: error })}</span>
          <Button variant="secondary" size="sm" onClick={() => void reload()}>
            {t('common.refresh')}
          </Button>
        </div>
      )}

      {!data && !error && connected && <Skeleton height={236} />}

      {data?.keys.length === 0 && (
        <EmptyState
          title={t('client_keys.empty')}
          description={t('client_keys.empty_hint')}
          action={addButton}
        />
      )}

      {data && data.keys.length > 0 && (
        <div className={styles.panel}>
          {/* Every cell repeats its label for screen readers and on narrow screens. */}
          <div className={`${styles.keyGrid} ${styles.columns}`} aria-hidden="true">
            <span />
            <span>{t('client_keys.accounts')}</span>
            <span>{t('client_keys.limits')}</span>
            <span>{t('client_keys.today')}</span>
            <span>{t('client_keys.days', { value: USAGE_DAYS })}</span>
          </div>
          <ul className={rows.list} ref={listRef}>
            {data.keys.map((key) => {
              const usage = usageByKey.get(key.id);
              return usage ? (
                <KeyRow
                  key={key.id}
                  apiKey={key}
                  usage={usage}
                  nowMs={nowMs}
                  disabled={!connected}
                  expanded={unfolded === key.id}
                  accountNames={accountNames(key.policy)}
                  externalNames={externalNames(key.policy)}
                  accountName={accountName}
                  providerName={(provider) => getTypeLabel(t, provider)}
                  onToggle={() => setUnfolded((id) => (id === key.id ? null : key.id))}
                  onCopy={() => void handleCopy(key)}
                  onEdit={() => openEditor(key)}
                  onDelete={() => handleDelete(key)}
                />
              ) : null;
            })}
          </ul>
        </div>
      )}

      {data && (
        <KeyEditor
          key={editor.session}
          open={editorOpen}
          apiKey={editor.apiKey?.value ?? null}
          policy={editor.apiKey?.policy ?? null}
          name={editor.apiKey?.name ?? ''}
          existingKeys={data.keys.map((key) => key.value)}
          accounts={accounts}
          externalProxies={data.externalProxies}
          onClose={() => setEditorOpen(false)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
