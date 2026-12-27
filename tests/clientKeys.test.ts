import { describe, expect, test } from 'bun:test';
import {
  clientKeyId,
  draftFromPolicy,
  externalScopes,
  isValidLimit,
  keyLimitLines,
  policyFromDraft,
} from '@/features/apiKeys/model';
import { groupUsage, summarizeUsage } from '@/features/usage/model';
import type { KeyPolicy, KeyUsageRow } from '@/services/api/clientKeys';

describe('client key policies', () => {
  test('the key id matches the SHA-256 the proxy uses', () => {
    expect(clientKeyId(' abc ')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  test('an unchanged draft saves the same policy, including rules of deleted accounts', () => {
    const policy: KeyPolicy = {
      label: 'Laptop',
      restrict: true,
      accounts: { a: { weight: 0, own_5h: 12.5 }, deleted: {} },
      limits: { account_weekly: 80 },
    };
    expect(policyFromDraft(draftFromPolicy(policy, ['a', 'b']))).toEqual(policy);
  });

  test('an unrestricted key stores only accounts with rules', () => {
    const draft = draftFromPolicy(null, ['a', 'b']);
    draft.accounts.b.weight = '3';
    expect(policyFromDraft(draft)).toEqual({
      label: '',
      restrict: false,
      accounts: { b: { weight: 3 } },
      limits: {},
    });
  });

  test('an external proxy is only stored when it is selected', () => {
    const draft = draftFromPolicy(null, ['a', 'external:x', 'external:y']);
    draft.accounts['external:x'].selected = true;
    draft.accounts['external:y'].weight = '5';
    expect(policyFromDraft(draft)).toMatchObject({ accounts: { 'external:x': {} } });
    expect(Object.keys((policyFromDraft(draft) as KeyPolicy).accounts ?? {})).toEqual([
      'external:x',
    ]);
  });

  test('one part of an external proxy survives editing and can be widened', () => {
    const policy: KeyPolicy = {
      label: '',
      restrict: false,
      accounts: { 'external:x:codex': { weight: 0 } },
      limits: {},
    };
    const draft = draftFromPolicy(policy, ['external:x']);
    expect(policyFromDraft(draft)).toEqual(policy);
    expect(externalScopes(policy, 'external:x')).toEqual(['codex']);
    expect(externalScopes(policy, 'external:y')).toEqual([]);
    draft.accounts['external:x'].scopes = ['codex', 'gemini'];
    expect(policyFromDraft(draft)).toMatchObject({
      accounts: { 'external:x:codex': { weight: 0 }, 'external:x:gemini': { weight: 0 } },
    });
    draft.accounts['external:x'].scopes = ['claude', 'codex', 'gemini'];
    expect(policyFromDraft(draft)).toMatchObject({ accounts: { 'external:x': { weight: 0 } } });
  });

  test('invalid drafts are refused', () => {
    const limit = draftFromPolicy(null, ['a']);
    limit.limits.own_5h = '0';
    expect(policyFromDraft(limit)).toBe('limit');
    const weight = draftFromPolicy(null, ['a']);
    weight.accounts.a.weight = '1.5';
    expect(policyFromDraft(weight)).toBe('weight');
    expect(policyFromDraft({ ...draftFromPolicy(null, ['a']), restrict: true })).toBe(
      'no_accounts'
    );
  });

  test('percent fields accept a decimal comma and refuse everything outside 0 to 100', () => {
    for (const text of ['', ' ', '0.5', '12,5', '100']) expect(isValidLimit(text)).toBe(true);
    for (const text of ['0', '-1', '100.1', 'abc', '1e9']) expect(isValidLimit(text)).toBe(false);
    const draft = draftFromPolicy(null, []);
    draft.limits.own_weekly = '12,5';
    expect(policyFromDraft(draft)).toMatchObject({ limits: { own_weekly: 12.5 } });
  });

  test('an untouched new key stores an empty policy, which means full access', () => {
    expect(policyFromDraft(draftFromPolicy(null, ['a', 'external:x']))).toEqual({
      label: '',
      restrict: false,
      accounts: {},
      limits: {},
    });
  });
});

describe('limit lines of a key', () => {
  const standing = { accounts: 2, used: 80, own: 10 };
  const standings = [
    { ...standing, provider: 'claude', window: '5h' as const },
    { ...standing, provider: 'claude', window: 'weekly' as const, reset_at: 5 },
    { ...standing, provider: 'codex', window: 'weekly' as const, used: 79.9 },
  ];

  test('no limits give no lines, whatever the usage', () => {
    expect(keyLimitLines(null, standings)).toEqual([]);
    expect(keyLimitLines({ limits: {} }, standings)).toEqual([]);
  });

  test('a limit is reached at its exact value, only in its own window and for its own kind', () => {
    const lines = keyLimitLines({ limits: { account_weekly: 80, own_5h: 11 } }, standings);
    expect(lines.map((line) => [line.field, line.provider, line.value, line.reached])).toEqual([
      ['account_weekly', 'claude', 80, true],
      ['account_weekly', 'codex', 79.9, false],
      ['own_5h', 'claude', 10, false],
    ]);
    expect(lines[0].resetAt).toBe(5);
  });

  test('a limit without a quota reading is still listed', () => {
    expect(keyLimitLines({ limits: { own_weekly: 30 } }, [])).toEqual([
      { field: 'own_weekly', provider: null, value: 0, limit: 30, reached: false },
    ]);
  });
});

test('usage is summed per day, account and model', () => {
  const row = (patch: Partial<KeyUsageRow>): KeyUsageRow => ({
    day: '2026-12-22',
    key: 'k',
    auth: 'a',
    model: 'm',
    requests: 1,
    ...patch,
  });
  const summary = summarizeUsage(
    [
      row({ input: 10, cache_write: 5, cache_read: 100, output: 20, failed: 1 }),
      row({ day: '2026-12-21', output: 5 }),
      row({ model: 'big', output: 1000 }),
      row({ day: '2026-11-01', output: 999 }),
    ],
    Date.UTC(2026, 11, 22, 12),
    3
  );
  expect(summary.days).toEqual([
    { day: '2026-12-20', tokens: 0 },
    { day: '2026-12-21', tokens: 5 },
    { day: '2026-12-22', tokens: 1135 },
  ]);
  expect(summary.today).toMatchObject({
    requests: 2,
    failed: 1,
    input: 15,
    cached: 100,
    output: 1020,
    tokens: 1135,
  });
  expect(summary.breakdown.map((entry) => [entry.model, entry.tokens])).toEqual([
    ['big', 1000],
    ['m', 140],
  ]);
});

test('usage groups add up every row of a group, largest first', () => {
  const row = { day: '2026-12-26', key: 'k', requests: 1 };
  const rows: KeyUsageRow[] = [
    { ...row, auth: 'a', model: 'small', output: 1 },
    { ...row, auth: 'a', model: 'big', input: 5, cache_write: 5, cache_read: 90, failed: 1 },
    { ...row, auth: 'b', model: 'big', output: 10 },
  ];
  expect(groupUsage(rows, ({ model }) => model)).toEqual([
    { id: 'big', requests: 2, failed: 1, input: 10, cached: 90, output: 10, tokens: 110 },
    { id: 'small', requests: 1, failed: 0, input: 0, cached: 0, output: 1, tokens: 1 },
  ]);
});
