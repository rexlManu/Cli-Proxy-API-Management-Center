import { useCallback, useEffect, useRef, useState } from 'react';
import { firstDay } from '@/features/usage/model';
import { clientKeysApi, externalProxiesApi } from '@/services/api';
import type { ClientKeyInfo, KeyUsageRow } from '@/services/api/clientKeys';
import type { ExternalProxy, ExternalSeat } from '@/services/api/externalProxies';
import { useAuthStore } from '@/stores';
import { getErrorMessage } from '@/utils/helpers';

const REFRESH_MS = 5 * 60_000;
export const EXTERNAL_USAGE_DAYS = 30;

/** An external proxy with what its server says about its accounts. */
export interface ExternalSource {
  proxy: ExternalProxy;
  /** Null until they were read once. */
  seats: ExternalSeat[] | null;
  /** Our use of each seat over the last 30 days. Null when that server does not record it. */
  usage: KeyUsageRow[] | null;
  /** Why the last read failed. Older seats stay. */
  error: string;
}

/**
 * All external proxies and their accounts. Every server answers on its own time, so each one
 * appears as soon as it did. `keys` tells which API keys may use them. Mount with a key per connection.
 */
export function useExternalSources() {
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const [sources, setSources] = useState<ExternalSource[] | null>(null);
  const [keys, setKeys] = useState<ClientKeyInfo[]>([]);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    if (!connected) return;
    const isCurrent = () => request === requestRef.current;
    let proxies: ExternalProxy[];
    try {
      const [list, clients] = await Promise.all([externalProxiesApi.list(), clientKeysApi.list()]);
      if (!isCurrent()) return;
      proxies = list;
      setKeys(clients.keys);
    } catch (cause: unknown) {
      if (isCurrent()) setError(getErrorMessage(cause));
      return;
    }
    setError('');
    setSources((previous) =>
      proxies.map((proxy) => {
        const known = previous?.find((source) => source.proxy.id === proxy.id);
        return known?.proxy.base_url === proxy.base_url
          ? { ...known, proxy }
          : { proxy, seats: null, usage: null, error: '' };
      })
    );
    const update = (id: string, change: Partial<ExternalSource>) => {
      if (!isCurrent()) return;
      setSources(
        (current) =>
          current?.map((source) => (source.proxy.id === id ? { ...source, ...change } : source)) ??
          null
      );
    };
    const since = firstDay(Date.now(), EXTERNAL_USAGE_DAYS);
    await Promise.all(
      proxies
        .filter(({ disabled }) => !disabled)
        .flatMap(({ id }) => [
          externalProxiesApi.seats(id).then(
            (seats) => update(id, { seats, error: '' }),
            (cause: unknown) => update(id, { error: getErrorMessage(cause) })
          ),
          // Only an addition to the seats, so a failure is not worth a message.
          externalProxiesApi.usage(id, since).then(
            (usage) => update(id, { usage }),
            () => undefined
          ),
        ])
    );
  }, [connected]);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => void reload(), REFRESH_MS);
    return () => {
      requestRef.current += 1;
      clearInterval(timer);
    };
  }, [reload]);

  return { sources, keys, error, reload };
}
