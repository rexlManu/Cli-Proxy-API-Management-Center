/**
 * One provider's weekly quota as a single pool, ready to draw. Used by the
 * quota page and the dashboard, so both always show the same numbers.
 */

import type { AuthFileItem, ResolvedTheme } from '@/types';
import { normalizeAuthIndex } from '@/utils/authIndex';
import { normalizePlanType, resolveCodexPlanType, TYPE_COLORS } from '@/utils/quota';
import { PRO_MAX_CODEX_PLAN_TYPES } from '@/utils/quota/planTier';
import { HOUR_MS } from '@/utils/time/durations';
import {
  averageDrainPerHour,
  forecastPool,
  remainingSeries,
  runsOutAt,
  weeklyReadings,
  type AccountWeights,
  type QuotaHistorySample,
  type QuotaScope,
} from './quotaHistoryModel';

/** Providers whose usage history the proxy records. */
export const FORECAST_PROVIDERS = ['claude', 'codex'] as const;
export type ForecastProvider = (typeof FORECAST_PROVIDERS)[number];

/** The forecast covers two weeks: three past days, today, and ten days ahead. */
const PAST_DAYS = 3;
const TOTAL_DAYS = 14;
const STEP_MS = 10 * 60_000;
const BURN_MS = 3 * HOUR_MS;
/** Codex Pro Max has 2.5 times the weekly quota. Every other plan counts as one account. */
const PRO_MAX_WEIGHT = 2.5;

/** Midnights from three days ago on. Uses calendar days, so clock changes are safe. */
function chartDays(nowMs: number): number[] {
  const now = new Date(nowMs);
  return Array.from({ length: TOTAL_DAYS + 1 }, (_, i) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - PAST_DAYS + i).getTime()
  );
}

export const providerLineColor = (provider: ForecastProvider, theme: ResolvedTheme): string =>
  (TYPE_COLORS[provider][theme] ?? TYPE_COLORS[provider].light).text;

/** How many ordinary accounts one account is worth. */
export const planWeight = (provider: string, plan: string | null | undefined): number =>
  provider === 'codex' && PRO_MAX_CODEX_PLAN_TYPES.has(normalizePlanType(plan) ?? '')
    ? PRO_MAX_WEIGHT
    : 1;

/** Weight per auth index. `planOf` can supply a fresher plan than the auth file holds. */
export function accountWeights(
  provider: ForecastProvider,
  files: readonly AuthFileItem[],
  planOf?: (file: AuthFileItem) => string | null | undefined
): AccountWeights {
  const accounts = new Map<string, number>();
  for (const file of files) {
    const auth = normalizeAuthIndex(file['auth_index'] ?? file.authIndex);
    if (!auth) continue;
    accounts.set(auth, planWeight(provider, planOf?.(file) ?? resolveCodexPlanType(file)));
  }
  return accounts;
}

/** Null when no account has a recent reading. */
export function buildQuotaPool(
  provider: ForecastProvider,
  samples: readonly QuotaHistorySample[],
  accounts: AccountWeights,
  now: number,
  scope: QuotaScope = 'all'
) {
  const readings = weeklyReadings(samples, provider, accounts, now, scope);
  if (readings.size === 0) return null;
  const days = chartDays(now);
  const burn = averageDrainPerHour(readings, now, BURN_MS);
  const history = remainingSeries(readings, days[0], now, STEP_MS);
  const forecast = forecastPool(readings, accounts, now, days[TOTAL_DAYS], burn ?? 0);
  const weights = [...readings.keys()].map((auth) => accounts.get(auth) ?? 1);
  return {
    scope,
    days,
    burn,
    history,
    forecast,
    remaining: history[history.length - 1].value ?? 0,
    capacity: weights.reduce((sum, weight) => sum + weight * 100, 0),
    accountCount: readings.size,
    topWeight: Math.max(...weights),
    runsOutMs: runsOutAt(forecast),
  };
}
