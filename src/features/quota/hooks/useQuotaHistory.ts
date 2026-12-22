import { useEffect, useState } from 'react';
import { quotaHistoryApi } from '@/services/api';
import { DAY_MS } from '@/utils/time/durations';
import type { QuotaHistorySample } from '../quotaHistoryModel';

const REFRESH_MS = 5 * 60_000;

/** The last week of recorded quota readings. Mount with a key per connection. */
export function useQuotaHistory() {
  const [samples, setSamples] = useState<QuotaHistorySample[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      quotaHistoryApi
        .list(Math.floor((Date.now() - 7 * DAY_MS) / 1000))
        .then((next) => {
          if (cancelled) return;
          setSamples(next);
          setStatus('ready');
        })
        .catch(() => {
          if (!cancelled) setStatus('error');
        });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return { samples, status };
}
