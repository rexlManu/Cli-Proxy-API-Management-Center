/** What an account row knows about quota: the share left in its longest shared window. */

import { buildTimelineLanes } from '@/features/quota/quotaTimelineModel';
import type { QuotaHistorySample } from '@/features/quota/quotaHistoryModel';
import type { QuotaProviderType } from './constants';

export type AccountQuota = {
  /** Percent left, 0 to 100. */
  remaining: number;
  resetAtMs: number | null;
};

const WEEK_HOURS = 168;

/** From a quota that was loaded in this session. Null when nothing usable is known. */
export function readAccountQuota(
  provider: QuotaProviderType | null,
  quota: { status?: string } | undefined
): AccountQuota | null {
  if (!provider || !quota) return null;
  // Antigravity accounts have independent pools; the emptiest one is what runs out first.
  let lowest: AccountQuota | null = null;
  for (const lane of buildTimelineLanes({ name: '', displayName: '', provider, quota })) {
    if (lane.remaining === null || (lowest && lane.remaining >= lowest.remaining)) continue;
    lowest = { remaining: Math.round(lane.remaining), resetAtMs: lane.anchorMs };
  }
  return lowest;
}

/** Newest weekly reading per auth index, from the samples the proxy records by itself. */
export function latestWeeklyQuota(
  samples: readonly QuotaHistorySample[],
  nowMs: number
): Map<string, AccountQuota> {
  const newest = new Map<string, QuotaHistorySample>();
  for (const sample of samples) {
    const weekly =
      sample.provider === 'claude'
        ? sample.window === '7d'
        : (sample.period_hours ?? 0) >= WEEK_HOURS - 1;
    // A reading from before the last reset says nothing about now.
    if (!weekly || sample.reset_at * 1000 <= nowMs) continue;
    const known = newest.get(sample.auth);
    if (!known || sample.t > known.t) newest.set(sample.auth, sample);
  }
  return new Map(
    Array.from(newest, ([auth, sample]) => [
      auth,
      {
        remaining: Math.round(Math.min(100, Math.max(0, 100 - sample.used))),
        resetAtMs: sample.reset_at * 1000,
      },
    ])
  );
}
