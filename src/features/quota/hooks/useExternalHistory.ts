import { useEffect, useState } from 'react';
import type { ExternalSource } from '@/features/externalProxies/useExternalSources';
import { externalProxiesApi } from '@/services/api';
import { DAY_MS } from '@/utils/time/durations';
import type { QuotaHistorySample } from '../quotaHistoryModel';

/** The last week of quota readings per external proxy, for servers that record them. */
export function useExternalHistory(sources: readonly ExternalSource[] | null) {
  const [samples, setSamples] = useState<Record<string, QuotaHistorySample[]>>({});

  // Reads again whenever the seats do, which is every few minutes.
  useEffect(() => {
    let current = true;
    for (const { proxy, seats } of sources ?? []) {
      if (proxy.disabled || !seats) continue;
      externalProxiesApi.quotaHistory(proxy.id, Math.floor((Date.now() - 7 * DAY_MS) / 1000)).then(
        (next) => current && setSamples((all) => ({ ...all, [proxy.id]: next })),
        // The charts are extra; the accounts above already show an unreachable server.
        () => undefined
      );
    }
    return () => {
      current = false;
    };
  }, [sources]);

  return samples;
}
