import { describe, expect, test } from 'bun:test';
import {
  maskQuotaEmail,
  quotaAccountName,
  summarizeWeeklyLanes,
  weeklyTotal,
} from '@/features/quota/ledger';
import type { QuotaFileEntry } from '@/features/quota/logic';
import { buildTimelineLane } from '@/features/quota/quotaTimelineModel';
import type { CodexQuotaState } from '@/types';

describe('account names', () => {
  test('hides addresses in filenames and keeps non-email identities', () => {
    expect(maskQuotaEmail('claude-test@example.dev.json')).toBe('claude-t•••@e•••.dev.json');
    expect(maskQuotaEmail('google-ultra-me@example.com.json')).toBe(
      'google-ultra-m•••@e•••.com.json'
    );
    expect(maskQuotaEmail('codex-account.json')).toBe('codex-account.json');
  });

  test('drops the extension and the provider the heading already names', () => {
    expect(quotaAccountName('claude-ada@example.com.json', 'claude')).toBe('ada@example.com');
    expect(quotaAccountName('Codex-work.json', 'codex')).toBe('work');
    expect(quotaAccountName('devin-a.json · me@example.com', 'devin')).toBe('a · me@example.com');
    expect(quotaAccountName('team.json', 'claude')).toBe('team');
    expect(quotaAccountName('claude-.json', 'claude')).toBe('claude-.json');
  });
});

describe('weekly totals', () => {
  const lane = {
    ...buildTimelineLane({ name: 'a', displayName: '', provider: 'claude', quota: undefined }),
    periodHours: 168,
  };

  test('unknown quotas do not count as empty accounts', () => {
    const lanes = [{ lane: { ...lane, remaining: 58 } }, { lane: { ...lane, remaining: 100 } }];
    expect(summarizeWeeklyLanes([...lanes, { lane }])).toEqual({
      remaining: 158,
      capacity: 200,
      knownCount: 2,
    });
    expect(summarizeWeeklyLanes([{ lane }])).toBeNull();
  });

  test('gives no weekly total when an account reports another period', () => {
    expect(
      summarizeWeeklyLanes([
        { lane: { ...lane, remaining: 58 } },
        { lane: { ...lane, remaining: 80, periodHours: 720 } },
      ])
    ).toBeNull();
  });

  test('counts a larger plan by its weight and leaves a single account to its row', () => {
    const entries = ['a', 'b'].map((name): QuotaFileEntry => ({
      type: 'codex',
      file: { name: `${name}.json`, type: 'codex' },
    }));
    const quota = (planType: string): CodexQuotaState => ({
      status: 'success',
      planType,
      windows: [
        {
          id: 'weekly',
          label: '',
          usedPercent: 50,
          resetLabel: '',
          resetAtMs: 1,
          periodHours: 168,
        },
      ],
    });
    const quotaFor = (entry: QuotaFileEntry) =>
      quota(entry.file.name === 'a.json' ? 'promax' : 'plus');
    expect(weeklyTotal('codex', entries, quotaFor)).toEqual({
      remaining: 175,
      capacity: 350,
      knownCount: 2,
    });
    expect(weeklyTotal('codex', entries.slice(0, 1), quotaFor)).toBeNull();
  });
});
