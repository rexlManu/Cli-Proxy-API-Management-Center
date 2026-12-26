import { useCallback, useEffect, useState } from 'react';
import { useInterval } from '@/hooks/useInterval';
import { apiClient, quotaHistoryApi } from '@/services/api';
import { HOUR_MS, MINUTE_MS } from '@/utils/time/durations';
import { latestWeeklyQuota, type AccountQuota } from '../accountQuota';

const EMPTY: ReadonlyMap<string, AccountQuota> = new Map();

/**
 * Quota the proxy already recorded, by auth index. Reads the proxy only, so opening the page
 * sends nothing to a provider. Older servers have no history: the rows then show no quota.
 */
export function useRecordedQuota(enabled: boolean): ReadonlyMap<string, AccountQuota> {
  const [quota, setQuota] = useState(EMPTY);

  const load = useCallback(() => {
    const revision = apiClient.getConnectionRevision();
    const now = Date.now();
    quotaHistoryApi
      .list(Math.floor((now - HOUR_MS) / 1000))
      .then((samples) => {
        if (revision === apiClient.getConnectionRevision()) {
          setQuota(latestWeeklyQuota(samples, now));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);
  useInterval(load, enabled ? 5 * MINUTE_MS : null);

  return quota;
}
