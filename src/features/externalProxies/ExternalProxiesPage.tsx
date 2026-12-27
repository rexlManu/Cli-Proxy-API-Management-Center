/**
 * Other CLIProxyAPI servers as separate upstreams. API keys only reach them when their
 * policy lists them, which is set on the API Keys page.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/ayane/empty-state';
import { Skeleton } from '@/components/ayane/skeleton';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useNow } from '@/hooks/useNow';
import { externalProxiesApi } from '@/services/api';
import type { ExternalProxy, ExternalProxyInput } from '@/services/api/externalProxies';
import { useAuthStore, useNotificationStore } from '@/stores';
import { getErrorMessage } from '@/utils/helpers';
import { externalScopes } from '@/features/apiKeys/model';
import { ProxyCard } from './components/ProxyCard';
import { ProxyForm } from './components/ProxyForm';
import { useExternalSources } from './useExternalSources';

export function ExternalProxiesPage() {
  const apiBase = useAuthStore((state) => state.apiBase);
  return <ScopedExternalProxiesPage key={apiBase} />;
}

function ScopedExternalProxiesPage() {
  const { t } = useTranslation();
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const showNotification = useNotificationStore((state) => state.showNotification);
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const nowMs = useNow(true);
  const { sources, keys, error, reload: refresh } = useExternalSources();
  const [form, setForm] = useState<{ session: number; proxy: ExternalProxy | null }>({
    session: 0,
    proxy: null,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useHeaderRefresh(refresh);

  const usedBy = useMemo(() => {
    const names = new Map<string, string[]>();
    for (const { proxy } of sources ?? []) {
      names.set(
        proxy.account,
        keys
          .filter((key) => externalScopes(key.policy, proxy.account).length > 0)
          .map((key) => key.policy?.label || t('client_keys.unnamed'))
      );
    }
    return names;
  }, [sources, keys, t]);

  const openForm = (proxy: ExternalProxy | null) => {
    setForm((current) => ({ session: current.session + 1, proxy }));
    setFormOpen(true);
  };

  const handleSave = async (input: ExternalProxyInput) => {
    await externalProxiesApi.save(form.proxy?.id ?? null, input);
    showNotification(t('external_proxies.saved'), 'success');
    await refresh();
  };

  const handleToggle = async (proxy: ExternalProxy, enabled: boolean) => {
    setBusyId(proxy.id);
    try {
      // Empty keys keep the stored ones, because the endpoint stays the same.
      await externalProxiesApi.save(proxy.id, {
        name: proxy.name,
        base_url: proxy.base_url,
        api_key: '',
        management_key: '',
        disabled: !enabled,
      });
    } catch (cause: unknown) {
      showNotification(getErrorMessage(cause, t('external_proxies.save_failed')), 'error');
    }
    await refresh();
    setBusyId(null);
  };

  const handleDelete = (proxy: ExternalProxy) =>
    showConfirmation({
      title: t('external_proxies.delete_title'),
      message: t('external_proxies.delete_message', { name: proxy.name }),
      confirmText: t('common.delete'),
      variant: 'danger',
      onConfirm: async () => {
        try {
          await externalProxiesApi.delete(proxy.id);
        } catch (cause: unknown) {
          showNotification(getErrorMessage(cause, t('external_proxies.save_failed')), 'error');
        }
        await refresh();
      },
    });

  const addButton = (
    <Button onClick={() => openForm(null)} disabled={!connected}>
      {t('external_proxies.add')}
    </Button>
  );

  return (
    <div className="flex flex-col gap-panels" aria-busy={(!sources && !error) || undefined}>
      <PageHeader
        title={t('nav.external_proxies')}
        actions={sources && sources.length > 0 ? addButton : null}
      />

      {error ? (
        <LoadError
          message={t('external_proxies.load_failed', { message: error })}
          onRetry={() => void refresh()}
        />
      ) : null}
      {!sources && !error && connected ? <Skeleton className="h-40 rounded-md" /> : null}
      {sources?.length === 0 ? (
        <EmptyState
          title={t('external_proxies.empty')}
          description={t('external_proxies.empty_hint')}
          action={addButton}
        />
      ) : null}
      {sources?.map((source) => (
        <ProxyCard
          key={source.proxy.id}
          source={source}
          nowMs={nowMs}
          usedBy={usedBy.get(source.proxy.account) ?? []}
          busy={busyId !== null || !connected}
          onToggle={(enabled) => void handleToggle(source.proxy, enabled)}
          onEdit={() => openForm(source.proxy)}
          onDelete={() => handleDelete(source.proxy)}
        />
      ))}

      <ProxyForm
        key={form.session}
        open={formOpen}
        proxy={form.proxy}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
