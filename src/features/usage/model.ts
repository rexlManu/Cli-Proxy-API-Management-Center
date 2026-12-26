/** Token usage: sums over the daily rows the proxy records. React-free. */

import type { KeyUsageRow } from '@/services/api/clientKeys';
import { DAY_MS } from '@/utils/time/durations';

export interface UsageTotals {
  requests: number;
  failed: number;
  input: number;
  cached: number;
  output: number;
  tokens: number;
}

export type UsageGroup = UsageTotals & { id: string };

export interface UsageSummary {
  total: UsageTotals;
  today: UsageTotals;
  /** One entry per day, oldest first, including days without usage. */
  days: { day: string; tokens: number }[];
  /** Totals per account and model, largest first. */
  breakdown: (UsageTotals & { auth: string; model: string })[];
}

const emptyTotals = (): UsageTotals => ({
  requests: 0,
  failed: 0,
  input: 0,
  cached: 0,
  output: 0,
  tokens: 0,
});

function addRow(totals: UsageTotals, row: KeyUsageRow): void {
  const input = (row.input ?? 0) + (row.cache_write ?? 0) + (row.other ?? 0);
  const cached = row.cache_read ?? 0;
  const output = row.output ?? 0;
  totals.requests += row.requests;
  totals.failed += row.failed ?? 0;
  totals.input += input;
  totals.cached += cached;
  totals.output += output;
  totals.tokens += input + cached + output;
}

/** The proxy counts usage in UTC days. */
export const utcDay = (timeMs: number): string => new Date(timeMs).toISOString().slice(0, 10);

/** The first UTC day of a period that ends today. */
export const firstDay = (nowMs: number, dayCount: number): string =>
  utcDay(nowMs - (dayCount - 1) * DAY_MS);

/** Totals per group, largest first. */
export function groupUsage(
  rows: readonly KeyUsageRow[],
  groupOf: (row: KeyUsageRow) => string
): UsageGroup[] {
  const groups = new Map<string, UsageGroup>();
  for (const row of rows) {
    const id = groupOf(row);
    const group = groups.get(id) ?? { ...emptyTotals(), id };
    addRow(group, row);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => b.tokens - a.tokens || b.requests - a.requests);
}

export function summarizeUsage(
  allRows: readonly KeyUsageRow[],
  nowMs: number,
  dayCount: number
): UsageSummary {
  const today = utcDay(nowMs);
  const days = Array.from({ length: dayCount }, (_, index) => firstDay(nowMs, dayCount - index));
  const rows = allRows.filter(({ day }) => day >= days[0] && day <= today);
  const total = emptyTotals();
  rows.forEach((row) => addRow(total, row));
  const byDay = new Map(groupUsage(rows, (row) => row.day).map((group) => [group.id, group]));
  return {
    total,
    today: byDay.get(today) ?? emptyTotals(),
    days: days.map((day) => ({ day, tokens: byDay.get(day)?.tokens ?? 0 })),
    breakdown: groupUsage(rows, (row) => JSON.stringify([row.auth, row.model])).map(
      ({ id, ...totals }) => {
        const [auth, model] = JSON.parse(id) as [string, string];
        return { ...totals, auth, model };
      }
    ),
  };
}
