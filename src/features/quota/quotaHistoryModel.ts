/**
 * Quota history maths: remaining capacity, drain rate and forecast.
 *
 * Pure functions over the samples the proxy records (GET /quota/history). No
 * React and no clock of its own: `now` is always passed in.
 *
 * Only weekly windows are charted. Weekly capacity is what a few accounts add
 * up to, and it resets on a known schedule, so it can be forecast.
 *
 * Accounts can count for more than one: a weight of 2.5 makes an account worth
 * 250%. Every percentage here is already weighted.
 */

import { HOUR_MS } from '@/utils/time/durations';

/** One reading from the proxy. Times are unix seconds. */
export interface QuotaHistorySample {
  t: number;
  auth: string;
  provider: string;
  window: string;
  /** Consumed share of the window, 0..100. */
  used: number;
  reset_at: number;
  period_hours?: number;
}

export interface SeriesPoint {
  tMs: number;
  /** Null marks a gap: no history covers this moment. */
  value: number | null;
}

/** Which weekly limit to chart. Fable has its own limit on some Claude plans. */
export type QuotaScope = 'all' | 'fable';

/** Weight per auth index. Accounts that are not listed are left out. */
export type AccountWeights = ReadonlyMap<string, number>;

/** A reading for one credential, weighted. */
interface Reading {
  tMs: number;
  remaining: number;
  resetAtMs: number;
}

/** Two readings further apart than this are not treated as continuous. */
const MAX_GAP_MS = 30 * 60_000;
/** An account without a reading for this long has no known quota. */
const STALE_MS = 2 * MAX_GAP_MS;
/** A reset moves the reset time forward by about a period; allow clock jitter. */
const RESET_JITTER_MS = 5 * 60_000;
const WEEK_HOURS = 168;
const WEEK_MS = WEEK_HOURS * HOUR_MS;

/** Claude names its weekly windows; Codex states the window length. */
function isWeekly(sample: QuotaHistorySample, provider: string, scope: QuotaScope): boolean {
  if (sample.provider !== provider) return false;
  return provider === 'claude'
    ? sample.window === (scope === 'fable' ? '7d-fable' : '7d')
    : (sample.period_hours ?? 0) >= WEEK_HOURS - 1;
}

/**
 * Weekly readings per account, oldest first. Accounts without a reading in the
 * last hour are left out, so the history adds up to the current capacity.
 */
export function weeklyReadings(
  samples: readonly QuotaHistorySample[],
  provider: string,
  accounts: AccountWeights,
  nowMs: number,
  scope: QuotaScope = 'all'
): Map<string, Reading[]> {
  const byAuth = new Map<string, Reading[]>();
  for (const s of samples) {
    const weight = accounts.get(s.auth);
    if (weight === undefined || !isWeekly(s, provider, scope) || s.t * 1000 > nowMs) continue;
    const list = byAuth.get(s.auth) ?? [];
    list.push({
      tMs: s.t * 1000,
      remaining: (100 - s.used) * weight,
      resetAtMs: s.reset_at * 1000,
    });
    byAuth.set(s.auth, list);
  }
  for (const [auth, list] of byAuth) {
    list.sort((a, b) => a.tMs - b.tMs);
    if (nowMs - list[list.length - 1].tMs > STALE_MS) byAuth.delete(auth);
  }
  return byAuth;
}

/** How much a credential consumed between two readings, or null across a reset or gap. */
function drainBetween(a: Reading, b: Reading): number | null {
  if (b.tMs <= a.tMs || b.tMs - a.tMs > MAX_GAP_MS || a.resetAtMs <= b.tMs) return null;
  if (b.resetAtMs > a.resetAtMs + RESET_JITTER_MS || b.remaining > a.remaining) return null;
  return a.remaining - b.remaining;
}

interface Drain {
  tMs: number;
  amount: number;
  /** Credential this was consumed from. */
  auth: string;
  /** Time the two readings cover. */
  spanMs: number;
}

function drains(readings: ReadonlyMap<string, Reading[]>): Drain[] {
  const out: Drain[] = [];
  for (const [auth, list] of readings) {
    for (let i = 1; i < list.length; i++) {
      const amount = drainBetween(list[i - 1], list[i]);
      if (amount !== null) {
        out.push({ tMs: list[i].tMs, amount, auth, spanMs: list[i].tMs - list[i - 1].tMs });
      }
    }
  }
  return out.sort((a, b) => a.tMs - b.tMs);
}

/**
 * Total remaining across accounts at each step, ending exactly at `toMs`.
 * An account that missed readings keeps its last known value.
 */
export function remainingSeries(
  readings: ReadonlyMap<string, Reading[]>,
  fromMs: number,
  toMs: number,
  stepMs: number
): SeriesPoint[] {
  const cursors = [...readings.values()].map((list) => ({ list, next: 0 }));
  const at = (t: number): SeriesPoint => {
    let sum: number | null = null;
    for (const cursor of cursors) {
      while (cursor.next < cursor.list.length && cursor.list[cursor.next].tMs <= t) cursor.next++;
      const last = cursor.list[cursor.next - 1];
      if (!last) continue;
      // Between two readings the quota stays as it was, unless the window reset in between.
      const upcoming = cursor.list[cursor.next];
      const known = upcoming && last.resetAtMs <= t ? upcoming : last;
      sum = (sum ?? 0) + known.remaining;
    }
    return { tMs: t, value: sum };
  };
  const out: SeriesPoint[] = [];
  for (let t = fromMs; t < toMs; t += stepMs) out.push(at(t));
  out.push(at(toMs));
  return out;
}

/** Percent consumed per hour, as a one-hour trailing average. Resets are excluded; no data is a gap. */
export function drainSeries(
  readings: ReadonlyMap<string, Reading[]>,
  fromMs: number,
  toMs: number,
  stepMs: number
): SeriesPoint[] {
  const all = drains(readings);
  const out: SeriesPoint[] = [];
  for (let t = fromMs; t <= toMs; t += stepMs) {
    const inWindow = all.filter((d) => d.tMs > t - HOUR_MS && d.tMs <= t);
    out.push({
      tMs: t,
      value: inWindow.length ? inWindow.reduce((sum, d) => sum + d.amount, 0) : null,
    });
  }
  return out;
}

/** Average consumption per hour over the last `windowMs`, counting only time with history. */
export function averageDrainPerHour(
  readings: ReadonlyMap<string, Reading[]>,
  nowMs: number,
  windowMs: number
): number | null {
  const recent = drains(readings).filter((d) => d.tMs > nowMs - windowMs && d.tMs <= nowMs);
  let total = 0;
  let known = false;
  for (const [auth, list] of readings) {
    const last = list[list.length - 1];
    if (!last || nowMs - last.tMs > STALE_MS || last.tMs > nowMs) continue;
    const mine = recent.filter((d) => d.auth === auth);
    const coveredMs = mine.reduce((sum, d) => sum + d.spanMs, 0);
    if (coveredMs <= 0) continue;
    total += (mine.reduce((sum, d) => sum + d.amount, 0) / coveredMs) * HOUR_MS;
    known = true;
  }
  return known ? total : null;
}

/**
 * Projects total remaining capacity from now until `untilMs`.
 *
 * The accounts are one pool that drains at `burnPerHour`. The account that
 * resets first is used first, like the proxy's earliest-reset routing. Each
 * account is full again at its reset time, once a week. A reset is two points
 * at the same time, so it draws as a vertical step.
 */
export function forecastPool(
  readings: ReadonlyMap<string, Reading[]>,
  accounts: AccountWeights,
  nowMs: number,
  untilMs: number,
  burnPerHour: number
): SeriesPoint[] {
  const pool = [...readings].map(([auth, list]) => {
    const last = list[list.length - 1];
    const full = 100 * (accounts.get(auth) ?? 1);
    let { remaining, resetAtMs } = last;
    while (resetAtMs <= nowMs) {
      remaining = full;
      resetAtMs += WEEK_MS;
    }
    return { full, remaining, resetAtMs };
  });
  if (!pool.length) return [];

  const total = () => pool.reduce((sum, account) => sum + account.remaining, 0);
  const points: SeriesPoint[] = [{ tMs: nowMs, value: total() }];
  let t = nowMs;
  while (t < untilMs) {
    pool.sort((a, b) => a.resetAtMs - b.resetAtMs);
    const resetMs = pool[0].resetAtMs;
    const endMs = Math.min(resetMs, untilMs);
    let demand = (burnPerHour * (endMs - t)) / HOUR_MS;
    const available = total();
    if (available > 0 && demand > available) {
      points.push({ tMs: t + (available / burnPerHour) * HOUR_MS, value: 0 });
    }
    for (const account of pool) {
      const used = Math.min(account.remaining, demand);
      account.remaining -= used;
      demand -= used;
    }
    points.push({ tMs: endMs, value: total() });
    t = endMs;
    if (resetMs > untilMs) break;
    for (const account of pool) {
      if (account.resetAtMs !== resetMs) continue;
      account.remaining = account.full;
      account.resetAtMs += WEEK_MS;
    }
    points.push({ tMs: resetMs, value: total() });
  }
  return points;
}

/** Value of a line at `tMs`, or null outside it or in a gap. */
export function valueAt(points: readonly SeriesPoint[], tMs: number): number | null {
  for (let i = points.length - 1; i >= 0; i--) {
    const a = points[i];
    if (a.tMs > tMs) continue;
    const b = points[i + 1];
    if (a.value === null || a.tMs === tMs) return a.value;
    if (!b || b.value === null) return null;
    return a.value + ((b.value - a.value) * (tMs - a.tMs)) / (b.tMs - a.tMs);
  }
  return null;
}

/** When the forecast first reaches zero, or null when it does not or is empty already. */
export function runsOutAt(forecast: readonly SeriesPoint[]): number | null {
  if (!forecast.length || forecast[0].value === 0) return null;
  return forecast.find((point) => point.value === 0)?.tMs ?? null;
}
