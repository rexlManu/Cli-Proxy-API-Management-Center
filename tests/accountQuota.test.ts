import { describe, expect, test } from 'bun:test';
import { latestWeeklyQuota, readAccountQuota } from '../src/features/authFiles/accountQuota';
import { needsAuthFileFilters } from '../src/features/authFiles/logic';
import type { QuotaHistorySample } from '../src/features/quota/quotaHistoryModel';

const NOW = Date.UTC(2026, 0, 10);
const reset = NOW / 1000 + 3600;
const sample = (overrides: Partial<QuotaHistorySample>): QuotaHistorySample => ({
  t: NOW / 1000 - 60,
  auth: 'a',
  provider: 'claude',
  window: '7d',
  used: 40,
  reset_at: reset,
  period_hours: 168,
  ...overrides,
});

describe('quota on an account row', () => {
  test('takes the newest weekly reading of each account', () => {
    const quota = latestWeeklyQuota(
      [
        sample({ used: 40 }),
        sample({ used: 55.4, t: NOW / 1000 - 30 }),
        sample({ window: '5h', used: 99, period_hours: 5, t: NOW / 1000 }),
        sample({ window: '7d-fable', used: 98, t: NOW / 1000 }),
        sample({ auth: 'b', provider: 'codex', window: 'secondary', used: 10 }),
        sample({ auth: 'b', provider: 'codex', window: 'primary', used: 90, period_hours: 5 }),
      ],
      NOW
    );
    expect(quota.get('a')).toEqual({ remaining: 45, resetAtMs: reset * 1000 });
    expect(quota.get('b')?.remaining).toBe(90);
  });

  test('forgets readings from before the last reset', () => {
    expect(latestWeeklyQuota([sample({ reset_at: NOW / 1000 - 1 })], NOW).size).toBe(0);
  });

  test('reads the shared weekly window of a loaded quota and nothing from other states', () => {
    const quota = {
      status: 'success',
      windows: [
        { id: 'five-hour', usedPercent: 90, resetAtMs: NOW + 1, periodHours: 5 },
        { id: 'seven-day', usedPercent: 61, resetAtMs: NOW + 2, periodHours: 168 },
        { id: 'seven-day-fable', usedPercent: 99, resetAtMs: NOW + 1, periodHours: 168 },
      ],
    };
    expect(readAccountQuota('claude', quota)).toEqual({ remaining: 39, resetAtMs: NOW + 2 });
    expect(readAccountQuota('claude', { status: 'loading' })).toBeNull();
    expect(readAccountQuota('claude', undefined)).toBeNull();
    expect(readAccountQuota(null, quota)).toBeNull();
  });

  test('shows the emptiest of the independent Antigravity pools', () => {
    const pool = (id: string, remainingFraction: number) => ({
      id,
      label: id,
      buckets: [{ label: id, remainingFraction, resetAtMs: NOW + 5, periodHours: 168 }],
    });
    const quota = { status: 'success', groups: [pool('one', 0.8), pool('two', 0.2)] };
    expect(readAccountQuota('antigravity', quota)?.remaining).toBe(20);
  });
});

test('filters appear only once a list is too long to scan', () => {
  expect(needsAuthFileFilters(1)).toBe(false);
  expect(needsAuthFileFilters(8)).toBe(false);
  expect(needsAuthFileFilters(9)).toBe(true);
});
