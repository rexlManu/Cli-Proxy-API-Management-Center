import type { CodexQuotaState } from '@/types';
import { QUOTA_TAB_ORDER } from './constants';
import type { QuotaFileEntry } from './logic';
import type { QuotaCardState } from './providers';
import type { QuotaProviderType } from './providers/types';
import { planWeight } from './quotaForecast';
import { buildTimelineLane, type TimelineLane } from './quotaTimelineModel';

const PROVIDER_PREFIX = new RegExp(
  `^(?:${QUOTA_TAB_ORDER.filter((type) => type !== 'plugin').join('|')})-`,
  'i'
);

/** Hide the address in credential filenames until the user chooses to show it. */
export function maskQuotaEmail(name: string): string {
  return name.replace(/([\w.+-]+)@([\w.-]+)/g, (_, local: string, domain: string) => {
    const providerPrefix = local.match(PROVIDER_PREFIX)?.[0] ?? '';
    const initial = local.slice(providerPrefix.length, providerPrefix.length + 1);
    const [host, ...suffix] = domain.split('.');
    return `${providerPrefix}${initial}•••@${host.slice(0, 1)}•••${suffix.length ? `.${suffix.join('.')}` : ''}`;
  });
}

/**
 * The part of a credential filename that names the account: without the provider prefix, which
 * the group heading or the icon already shows, and without the file extension.
 */
export function quotaAccountName(name: string, provider: string): string {
  const prefix = `${provider.toLowerCase()}-`;
  const base = name.replace(/\.json(?=$| · )/i, '');
  const short = base.toLowerCase().startsWith(prefix) ? base.slice(prefix.length) : base;
  return short || name;
}

const WEEK_HOURS = 168;

/**
 * What a group of accounts has left of its weekly limits together. Unknown quotas stay unknown
 * and do not count as empty accounts. Null when nothing is known, or when a limit is not weekly.
 */
export function summarizeWeeklyLanes(
  lanes: readonly { lane: TimelineLane; weight?: number }[]
): { remaining: number; capacity: number; knownCount: number } | null {
  const known = lanes.filter(({ lane }) => lane.remaining !== null);
  if (!known.length) return null;
  if (known.some(({ lane }) => Math.abs((lane.periodHours ?? 0) - WEEK_HOURS) > 1)) return null;
  return known.reduce(
    (sum, { lane, weight = 1 }) => ({
      ...sum,
      remaining: sum.remaining + (lane.remaining ?? 0) * weight,
      capacity: sum.capacity + 100 * weight,
    }),
    { remaining: 0, capacity: 0, knownCount: known.length }
  );
}

/** The total for the heading of a provider. A single account already says it in its row. */
export function weeklyTotal(
  provider: QuotaProviderType,
  entries: readonly QuotaFileEntry[],
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined
) {
  const total = summarizeWeeklyLanes(
    entries
      .filter(({ type }) => type === provider)
      .map((entry) => {
        const quota = quotaFor(entry);
        return {
          lane: buildTimelineLane({ name: entry.file.name, displayName: '', provider, quota }),
          weight: planWeight(provider, (quota as CodexQuotaState | undefined)?.planType),
        };
      })
  );
  return total && total.knownCount > 1 ? total : null;
}
