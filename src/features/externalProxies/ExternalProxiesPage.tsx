/**
 * Other CLIProxyAPI servers as separate upstreams. API keys only reach them when their
 * policy lists them, which is set on the API Keys page.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRowTravel } from '@/components/providers/hooks/useRowTravel';
import rows from '@/components/providers/RowList.module.scss';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useNow } from '@/hooks/useNow';
import { clientKeysApi, externalProxiesApi } from '@/services/api';
import type { ClientKeyInfo } from '@/services/api/clientKeys';
import type { ExternalProxy, ExternalProxyInput } from '@/services/api/externalProxies';
import { useAuthStore, useNotificationStore } from '@/stores';
import { getErrorMessage } from '@/utils/helpers';
import { externalScope } from '@/features/apiKeys/model';
import { ProxyForm } from './components/ProxyForm';
import { ProxyRow } from './components/ProxyRow';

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
  const [data, setData] = useState<{ proxies: ExternalProxy[]; keys: ClientKeyInfo[] } | null>(
    null
  );
  const [error, setError] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [form, setForm] = useState<{ session: number; proxy: ExternalProxy | null }>({
    session: 0,
    proxy: null,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const listRef = useRowTravel<HTMLUListElement>();
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    if (!connected) return;
    try {
      const [proxies, { keys }] = await Promise.all([
        externalProxiesApi.list(),
        clientKeysApi.list(),
      ]);
      if (request !== requestRef.current) return;
      setData({ proxies, keys });
      setError('');
    } catch (cause: unknown) {
      if (request === requestRef.current) setError(getErrorMessage(cause));
    }
  }, [connected]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshToken((token) => token + 1);
    await load();
  }, [load]);
  useHeaderRefresh(refresh);

  const usedBy = useMemo(() => {
    const names = new Map<string, string[]>();
    for (const { account } of data?.proxies ?? []) {
      names.set(
        account,
        (data?.keys ?? [])
          .filter((key) => externalScope(key.policy, account) !== null)
          .map((key) => key.policy?.label || t('client_keys.unnamed'))
      );
    }
    return names;
  }, [data, t]);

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
    await load();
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
        await load();
      },
    });

  const addButton = (
    <Button onClick={() => openForm(null)} disabled={!connected}>
      {t('external_proxies.add')}
    </Button>
  );

  return (
    <div className={rows.page} aria-busy={(!data && !error) || undefined}>
      <header className={rows.header}>
        <h1>{t('nav.external_proxies')}</h1>
        {data && data.proxies.length > 0 && addButton}
      </header>

      {error && (
        <div className={rows.error} role="alert">
          <span>{t('external_proxies.load_failed', { message: error })}</span>
          <Button variant="secondary" size="sm" onClick={() => void refresh()}>
            {t('common.refresh')}
          </Button>
        </div>
      )}
      {!data && !error && connected && <Skeleton height={160} />}
      {data?.proxies.length === 0 && (
        <EmptyState
          title={t('external_proxies.empty')}
          description={t('external_proxies.empty_hint')}
          action={addButton}
        />
      )}
      {data && data.proxies.length > 0 && (
        <ul className={rows.list} ref={listRef}>
          {data.proxies.map((proxy) => (
            <ProxyRow
              key={proxy.id}
              proxy={proxy}
              refreshToken={refreshToken}
              nowMs={nowMs}
              usedBy={usedBy.get(proxy.account) ?? []}
              busy={busyId !== null || !connected}
              onToggle={(enabled) => void handleToggle(proxy, enabled)}
              onEdit={() => openForm(proxy)}
              onDelete={() => handleDelete(proxy)}
            />
          ))}
        </ul>
      )}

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
