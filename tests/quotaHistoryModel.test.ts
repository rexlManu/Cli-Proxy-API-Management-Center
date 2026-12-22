import { describe, expect, test } from 'bun:test';
import {
  averageDrainPerHour,
  drainSeries,
  forecastPool,
  remainingSeries,
  runsOutAt,
  valueAt,
  weeklyReadings,
  type QuotaHistorySample,
} from '../src/features/quota/quotaHistoryModel';

const HOUR = 3_600_000;
const T0 = 1_800_000_000; // unix seconds
const RESET = T0 + 100 * 3600;
const at = (minute: number) => (T0 + minute * 60) * 1000;

const sample = (
  auth: string,
  minute: number,
  used: number,
  resetAt = RESET
): QuotaHistorySample => ({
  t: T0 + minute * 60,
  auth,
  provider: 'claude',
  window: '7d',
  used,
  reset_at: resetAt,
});

const ACCOUNTS = new Map([
  ['a', 1],
  ['b', 1],
]);
const read = (samples: QuotaHistorySample[], minute: number, accounts = ACCOUNTS) =>
  weeklyReadings(samples, 'claude', accounts, at(minute));

describe('quota history model', () => {
  test('keeps the chosen weekly limit of fresh, listed accounts', () => {
    const samples = [
      sample('a', 0, 10),
      { ...sample('a', 0, 50), window: '5h' },
      { ...sample('a', 0, 30), window: '7d-fable' },
      { ...sample('b', 0, 1), provider: 'codex' },
      sample('removed', 0, 1),
    ];
    expect([...read(samples, 0)]).toEqual([
      ['a', [{ tMs: at(0), remaining: 90, resetAtMs: RESET * 1000 }]],
    ]);
    const fable = weeklyReadings(samples, 'claude', ACCOUNTS, at(0), 'fable');
    expect(fable.get('a')?.[0].remaining).toBe(70);
    expect(read(samples, 61).size).toBe(0);
  });

  test('remaining adds up weighted accounts and ends at now', () => {
    const readings = read(
      [sample('a', 0, 10), sample('b', 0, 20)],
      25,
      new Map([
        ['a', 2.5],
        ['b', 1],
      ])
    );
    const series = remainingSeries(readings, at(-10), at(25), 10 * 60_000);
    expect(series[0]).toEqual({ tMs: at(-10), value: null });
    expect(series[series.length - 1]).toEqual({ tMs: at(25), value: 305 });
  });

  test('remaining carries an account across missing readings', () => {
    const readings = read([sample('a', 0, 10, T0 + 5 * 3600), sample('a', 600, 2)], 600);
    const series = remainingSeries(readings, at(0), at(600), 2 * HOUR);
    expect(series.map((p) => p.value)).toEqual([90, 90, 90, 98, 98, 98]);
  });

  test('drain skips resets and gaps', () => {
    const readings = read(
      [
        sample('a', 0, 10),
        sample('a', 10, 16), // 6% in 10 minutes
        sample('a', 20, 2, RESET + 168 * 3600), // reset: not drain
        sample('a', 120, 8), // gap of 100 minutes: not drain
      ],
      120
    );
    const series = drainSeries(readings, at(0), at(120), 10 * 60_000);
    const values = series.map((p) => p.value).filter((v) => v !== null);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every((v) => v === 6)).toBe(true);
  });

  test('average drain adds accounts and counts only covered time', () => {
    const readings = read(
      [sample('a', 0, 10), sample('a', 30, 15), sample('b', 0, 20), sample('b', 30, 25)],
      30
    );
    expect(averageDrainPerHour(readings, at(30), 24 * HOUR)).toBe(20);
  });

  test('does not count drain across the recorded reset boundary', () => {
    const readings = read([sample('a', 0, 10, T0 + 900), sample('a', 30, 20, T0 + 900)], 30);
    expect(averageDrainPerHour(readings, at(30), HOUR)).toBeNull();
  });

  test('forecast drains the account that resets first, then refills it', () => {
    const readings = read([sample('a', 0, 50, T0 + 20 * 3600), sample('b', 0, 0)], 0);
    const points = forecastPool(readings, ACCOUNTS, at(0), at(24 * 60), 2);
    expect(points).toEqual([
      { tMs: at(0), value: 150 },
      { tMs: at(20 * 60), value: 110 },
      { tMs: at(20 * 60), value: 200 },
      { tMs: at(24 * 60), value: 192 },
    ]);
    expect(valueAt(points, at(10 * 60))).toBe(130);
    expect(valueAt(points, at(20 * 60))).toBe(200);
  });

  test('forecast stays at zero until the next reset, and repeats weekly', () => {
    const readings = read([sample('a', 0, 90, T0 + 10 * 3600)], 0);
    const points = forecastPool(readings, ACCOUNTS, at(0), at(180 * 60), 5);
    expect(points.slice(0, 4)).toEqual([
      { tMs: at(0), value: 10 },
      { tMs: at(2 * 60), value: 0 },
      { tMs: at(10 * 60), value: 0 },
      { tMs: at(10 * 60), value: 100 },
    ]);
    expect(valueAt(points, at(178 * 60))).toBe(100);
    expect(runsOutAt(points)).toBe(at(2 * 60));
    expect(runsOutAt([{ tMs: at(0), value: 0 }])).toBeNull();
  });
});
