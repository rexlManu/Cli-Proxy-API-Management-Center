import { describe, expect, test } from 'bun:test';
import {
  clientKeyId,
  draftFromPolicy,
  externalScope,
  isLimitReached,
  policyFromDraft,
  summarizeUsage,
} from '@/features/apiKeys/model';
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
    expect(externalScope(policy, 'external:x')).toBe('codex');
    expect(externalScope(policy, 'external:y')).toBeNull();
    draft.accounts['external:x'].scope = 'all';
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

  test('a limit counts as reached at its exact value and only in its own window', () => {
    const standing = { provider: 'claude', window: '5h' as const, accounts: 2, used: 80, own: 10 };
    expect(isLimitReached(standing, { account_5h: 80 })).toBe(true);
    expect(isLimitReached(standing, { own_5h: 11, account_weekly: 1 })).toBe(false);
  });
});

test('usage is summed per key, day, account and model', () => {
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
      row({ key: 'other', output: 999 }),
      row({ day: '2026-11-01', output: 999 }),
    ],
    'k',
    Date.UTC(2026, 11, 22, 12),
    3
  );
  expect(summary.days).toEqual([
    { day: '2026-12-20', tokens: 0 },
    { day: '2026-12-21', tokens: 5 },
    { day: '2026-12-22', tokens: 1135 },
  ]);
  expect(summary.today).toEqual({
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
