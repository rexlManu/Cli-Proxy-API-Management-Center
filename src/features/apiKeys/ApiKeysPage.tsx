/**
 * Client API keys: who may use the proxy, on which accounts, and up to which quota.
 *
 * Keys live in the server configuration. Everything else belongs to a policy stored
 * under the hash of the key, so a key cannot be changed here, only added or deleted.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Card } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List } from '@/components/ayane/list-row';
import { Skeleton } from '@/components/ayane/skeleton';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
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
import { KEY_GRID, KeyRow } from './components/KeyRow';
import { summarizeUsage } from '@/features/usage/model';
import { clientKeyId, EXTERNAL_SCOPES, externalScopes, isExternalAccount } from './model';
import { USAGE_DAYS, useClientKeys, type ClientKey } from './useClientKeys';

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
  // Undefined until the user folds a row. A single key starts open, since nothing competes with it.
  const [unfolded, setUnfolded] = useState<string | null>();

  const accounts = useMemo<KeyAccountOption[]>(() => {
    if (!data) return [];
    const usageOf = (id: string) =>
      data.accounts
        .filter((account) => account.id === id)
        .map(
          (account) => `${t(`client_keys.window_${account.window}`)} ${Math.round(account.used)}%`
        )
        .join(' · ');
    const fromFiles = data.files.flatMap((file) => {
      if (typeof file.id !== 'string' || !file.id) return [];
      const type = String(file.provider ?? file.type ?? '');
      return {
        id: file.id,
        name: deriveAuthFileIdentity(file).primary,
        type,
        provider: getTypeLabel(t, type),
        disabled: file.disabled === true,
        usage: usageOf(file.id),
      };
    });
    const fromConfig = data.configAccounts.map(({ id, provider, label }) => ({
      id,
      // Labels repeat for every key of a provider. The end of the ID tells them apart.
      name: `${label} (${id.slice(-6)})`,
      type: provider,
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
        data?.keys.map((key) => [
          key.id,
          summarizeUsage(
            data.usage.filter((row) => row.key === key.id),
            nowMs,
            USAGE_DAYS
          ),
        ])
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
      const scopes = externalScopes(policy, proxy.account);
      if (scopes.length === 0) return [];
      return scopes.length === EXTERNAL_SCOPES.length
        ? proxy.name
        : `${proxy.name} (${scopes.map((scope) => t(`client_keys.external_scope_${scope}`)).join(', ')})`;
    });

  const addButton = (
    <Button onClick={() => openEditor(null)} disabled={!connected}>
      {t('client_keys.add')}
    </Button>
  );

  const expandedId = unfolded === undefined && data?.keys.length === 1 ? data.keys[0].id : unfolded;

  return (
    <div className="flex flex-col gap-panels" aria-busy={(!data && !error) || undefined}>
      <PageHeader
        title={t('nav.api_keys')}
        actions={data && data.keys.length > 0 ? addButton : null}
      />

      {error ? (
        <LoadError
          message={t('client_keys.load_failed', { message: error })}
          onRetry={() => void reload()}
        />
      ) : null}

      {!data && !error && connected ? <Skeleton className="h-60 rounded-md" /> : null}

      {data?.keys.length === 0 ? (
        <EmptyState
          title={t('client_keys.empty')}
          description={t('client_keys.empty_hint')}
          action={addButton}
        />
      ) : null}

      {data && data.keys.length > 0 ? (
        <Card className="@container gap-0 py-0">
          {/* Every cell repeats its label for screen readers and on narrow screens. */}
          <div
            aria-hidden="true"
            className={cn(
              KEY_GRID,
              'hidden border-b border-line py-2.5 text-xs font-medium text-fg-3 @4xl:grid'
            )}
          >
            <span />
            <span>{t('client_keys.accounts')}</span>
            <span>{t('client_keys.limits')}</span>
            <span className="text-right">{t('client_keys.today')}</span>
            <span className="text-right">{t('client_keys.days', { value: USAGE_DAYS })}</span>
          </div>
          <List>
            {data.keys.map((key) => {
              const usage = usageByKey.get(key.id);
              return usage ? (
                <KeyRow
                  key={key.id}
                  apiKey={key}
                  usage={usage}
                  nowMs={nowMs}
                  disabled={!connected}
                  expanded={expandedId === key.id}
                  accountNames={accountNames(key.policy)}
                  externalNames={externalNames(key.policy)}
                  accountName={accountName}
                  providerName={(provider) => getTypeLabel(t, provider)}
                  onToggle={() => setUnfolded(expandedId === key.id ? null : key.id)}
                  onCopy={() => void handleCopy(key)}
                  onEdit={() => openEditor(key)}
                  onDelete={() => handleDelete(key)}
                />
              ) : null;
            })}
          </List>
        </Card>
      ) : null}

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
