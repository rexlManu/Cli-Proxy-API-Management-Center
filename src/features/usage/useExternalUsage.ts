import { useEffect, useState } from 'react';
import { externalProxiesApi } from '@/services/api';
import type { KeyUsageRow } from '@/services/api/clientKeys';
import type { ExternalProxy, ExternalSeat } from '@/services/api/externalProxies';
import { firstDay } from './model';

export interface ExternalUsage {
  proxy: ExternalProxy;
  rows: KeyUsageRow[];
  /** For the names of the accounts. Empty while they load. */
  seats: ExternalSeat[];
}

/** What our key used on external proxies, for those whose server records it. */
export function useExternalUsage(proxies: ExternalProxy[] | undefined, days: number) {
  const [usage, setUsage] = useState<Record<string, KeyUsageRow[] | null>>({});
  const [seats, setSeats] = useState<Record<string, ExternalSeat[]>>({});
  // The list is fetched again every minute, mostly unchanged.
  const ids = (proxies ?? [])
    .filter(({ disabled }) => !disabled)
    .map(({ id }) => id)
    .join(' ');

  useEffect(() => {
    let current = true;
    for (const id of ids.split(' ').filter(Boolean)) {
      externalProxiesApi.usage(id, firstDay(Date.now(), days)).then(
        (rows) => current && setUsage((all) => ({ ...all, [id]: rows })),
        // Without an answer the proxy is not offered as a source.
        () => undefined
      );
    }
    return () => {
      current = false;
    };
  }, [ids, days]);

  useEffect(() => {
    let current = true;
    for (const id of ids.split(' ').filter(Boolean)) {
      externalProxiesApi.seats(id).then(
        (list) => current && setSeats((all) => ({ ...all, [id]: list })),
        () => undefined
      );
    }
    return () => {
      current = false;
    };
  }, [ids]);

  return (proxies ?? []).flatMap((proxy): ExternalUsage[] => {
    const rows = proxy.disabled ? null : usage[proxy.id];
    return rows ? [{ proxy, rows, seats: seats[proxy.id] ?? [] }] : [];
  });
}
