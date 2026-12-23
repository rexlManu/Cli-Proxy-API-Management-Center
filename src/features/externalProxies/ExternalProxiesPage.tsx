/**
 * Other CLIProxyAPI servers as separate upstreams. API keys only reach them when their
 * policy lists them, which is set on the API Keys page.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { ProxyCard } from './components/ProxyCard';
import { ProxyForm } from './components/ProxyForm';
import styles from './ExternalProxiesPage.module.scss';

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

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{t('nav.external_proxies')}</h1>
          <p className={styles.meta}>{t('external_proxies.intro')}</p>
        </div>
        <Button onClick={() => openForm(null)} disabled={!connected || !data}>
          {t('external_proxies.add')}
        </Button>
      </header>

      {error && (
        <p className={styles.cardError} role="alert">
          {error}
        </p>
      )}
      {!data && !error && connected && <Skeleton height={180} />}
      {data?.proxies.length === 0 && (
        <EmptyState
          title={t('external_proxies.empty')}
          description={t('external_proxies.empty_hint')}
        />
      )}
      {data?.proxies.map((proxy) => (
        <ProxyCard
          key={proxy.id}
          proxy={proxy}
          refreshToken={refreshToken}
          nowMs={nowMs}
          usedBy={usedBy.get(proxy.account) ?? []}
          onEdit={() => openForm(proxy)}
          onDelete={() => handleDelete(proxy)}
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
