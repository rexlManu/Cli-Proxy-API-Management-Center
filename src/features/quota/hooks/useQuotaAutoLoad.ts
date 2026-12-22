import { useEffect, useRef } from 'react';
import { useQuotaStore } from '@/stores/useQuotaStore';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';

/** Loads each visible credential at most once per visit, when it has no result or an error.
 * A cached result stays, so moving between pages sends no extra provider requests.
 * Devin also reloads a cached result, because its query is an active management call.
 */
export function useQuotaAutoLoad(
  entries: QuotaFileEntry[],
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined,
  disabled: boolean,
  loadQuota: (targets: QuotaFileEntry[]) => Promise<void>
) {
  const attempted = useRef(new Set<string>());
  const session = useQuotaStore((state) => state.cacheGeneration);
  const fileGenerations = useQuotaStore((state) => state.fileGenerations);

  useEffect(() => {
    if (disabled) return;
    const targets = entries.filter((entry) => {
      const { type, file } = entry;
      const key = JSON.stringify([
        session,
        fileGenerations[file.name] ?? 0,
        file.name,
        file.authIndex,
      ]);
      if (attempted.current.has(key)) return false;
      // An explicit refresh already started in this effect cycle counts too.
      if (type === 'devin') {
        attempted.current.add(key);
        return useQuotaStore.getState().devinQuota[getQuotaCacheKey(file)]?.status !== 'loading';
      }
      const status = quotaFor(entry)?.status ?? 'idle';
      if (status !== 'idle' && status !== 'error') return false;
      attempted.current.add(key);
      return true;
    });
    if (targets.length > 0) void loadQuota(targets);
  }, [disabled, entries, fileGenerations, loadQuota, quotaFor, session]);
}
