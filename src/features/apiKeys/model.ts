import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type {
  KeyAccountRule,
  KeyLimits,
  KeyPolicy,
  KeyStanding,
  KeyUsageRow,
} from '@/services/api/clientKeys';
import { DAY_MS } from '@/utils/time/durations';

export const LIMIT_FIELDS = ['account_5h', 'account_weekly', 'own_5h', 'own_weekly'] as const;
export type LimitField = (typeof LIMIT_FIELDS)[number];
type LimitsDraft = Record<LimitField, string>;

/** "codex" covers every model that is not a Claude model. */
export const EXTERNAL_SCOPES = ['all', 'codex', 'claude'] as const;
export type ExternalScope = (typeof EXTERNAL_SCOPES)[number];

export interface AccountDraft {
  selected: boolean;
  weight: string;
  limits: LimitsDraft;
  /** Which models of an external proxy the key may use. Own accounts are always "all". */
  scope: ExternalScope;
}

/** Form state of one policy. Numbers stay text until they are saved. */
export interface PolicyDraft {
  label: string;
  restrict: boolean;
  limits: LimitsDraft;
  accounts: Record<string, AccountDraft>;
}

export type DraftError = 'limit' | 'weight' | 'no_accounts';

/** External proxies are closed to every key that does not list them, see the proxy. */
export const isExternalAccount = (id: string): boolean => id.startsWith('external:');

/** Policies list a whole proxy as "external:id", or one part of it as "external:id:codex". */
function splitExternalAccount(id: string): { account: string; scope: ExternalScope } {
  const [prefix, proxyId, part] = id.split(':');
  return {
    account: `${prefix}:${proxyId}`,
    scope: part === 'codex' || part === 'claude' ? part : 'all',
  };
}

/** What a policy allows on one external proxy, or null when it is closed. */
export function externalScope(policy: KeyPolicy | null, account: string): ExternalScope | null {
  const scopes = Object.keys(policy?.accounts ?? {})
    .filter(isExternalAccount)
    .map(splitExternalAccount)
    .filter((entry) => entry.account === account)
    .map((entry) => entry.scope);
  if (scopes.length === 0) return null;
  return scopes.length === 1 ? scopes[0] : 'all';
}

/** Must match KeyID in the proxy: SHA-256 of the trimmed key. */
export const clientKeyId = (apiKey: string): string =>
  bytesToHex(sha256(new TextEncoder().encode(apiKey.trim())));

const numberText = (value: number | undefined): string =>
  value === undefined ? '' : String(value);

const draftLimits = (limits: KeyLimits = {}): LimitsDraft => ({
  account_5h: numberText(limits.account_5h),
  account_weekly: numberText(limits.account_weekly),
  own_5h: numberText(limits.own_5h),
  own_weekly: numberText(limits.own_weekly),
});

/** Accounts missing from accountIds stay in the draft, so a save never drops their rules. */
export function draftFromPolicy(policy: KeyPolicy | null, accountIds: string[]): PolicyDraft {
  // The form has one row per external proxy, whatever part of it the policy lists.
  const rules = Object.fromEntries(
    Object.entries(policy?.accounts ?? {}).map(([id, rule]) => [
      isExternalAccount(id) ? splitExternalAccount(id).account : id,
      rule,
    ])
  );
  const ids = new Set([...accountIds, ...Object.keys(rules)]);
  return {
    label: policy?.label ?? '',
    restrict: policy?.restrict ?? false,
    limits: draftLimits(policy?.limits),
    accounts: Object.fromEntries(
      [...ids].map((id) => [
        id,
        {
          selected: id in rules,
          weight: numberText(rules[id]?.weight),
          limits: draftLimits(rules[id]),
          scope: externalScope(policy, id) ?? 'all',
        },
      ])
    ),
  };
}

/** Undefined for an empty field, null for anything the proxy would refuse. */
function parseLimit(text: string): number | undefined | null {
  // Many keyboards only offer a decimal comma.
  const normalized = text.trim().replace(',', '.');
  if (!normalized) return undefined;
  const value = Number(normalized);
  return value > 0 && value <= 100 ? value : null;
}

export const isValidLimit = (text: string): boolean => parseLimit(text) !== null;

function parseLimits(draft: LimitsDraft): KeyLimits | null {
  const limits: KeyLimits = {};
  for (const field of LIMIT_FIELDS) {
    const value = parseLimit(draft[field]);
    if (value === null) return null;
    if (value !== undefined) limits[field] = value;
  }
  return limits;
}

export function policyFromDraft(draft: PolicyDraft): KeyPolicy | DraftError {
  const limits = parseLimits(draft.limits);
  if (!limits) return 'limit';
  const accounts: Record<string, KeyAccountRule> = {};
  for (const [id, account] of Object.entries(draft.accounts)) {
    const mustBeListed = draft.restrict || isExternalAccount(id);
    if (mustBeListed && !account.selected) continue;
    const rule: KeyAccountRule | null = parseLimits(account.limits);
    if (!rule) return 'limit';
    const weightText = account.weight.trim();
    if (weightText) {
      const weight = Number(weightText);
      if (!Number.isInteger(weight) || weight < 0 || weight > 100) return 'weight';
      rule.weight = weight;
    }
    // An unrestricted key only stores accounts that differ from the default.
    if (mustBeListed || Object.keys(rule).length > 0) {
      accounts[account.scope === 'all' ? id : `${id}:${account.scope}`] = rule;
    }
  }
  if (draft.restrict && Object.keys(accounts).length === 0) return 'no_accounts';
  return { label: draft.label.trim(), restrict: draft.restrict, accounts, limits };
}

export const percent = (value: number): string => `${Math.round(value)}%`;

/** One limit of a key against one provider's quota, as the list shows it. */
export interface KeyLimitLine {
  field: LimitField;
  /** Null while the proxy has no quota reading for this window. */
  provider: string | null;
  value: number;
  limit: number;
  /** The limit currently stops the key on this provider. */
  reached: boolean;
  /** Unix seconds. */
  resetAt?: number;
}

/** Weekly before 5-hour limits, and the key's own share before that of everybody. */
const LINE_ORDER: LimitField[] = ['own_weekly', 'account_weekly', 'own_5h', 'account_5h'];

export function keyLimitLines(policy: KeyPolicy | null, standings: KeyStanding[]): KeyLimitLine[] {
  return LINE_ORDER.flatMap((field): KeyLimitLine[] => {
    const limit = policy?.limits?.[field];
    if (limit === undefined) return [];
    const window = field.endsWith('_5h') ? '5h' : 'weekly';
    const lines = standings
      .filter((standing) => standing.window === window)
      .map((standing) => {
        const value = field.startsWith('own') ? standing.own : standing.used;
        return {
          field,
          provider: standing.provider,
          value,
          limit,
          reached: value >= limit,
          resetAt: standing.reset_at,
        };
      });
    return lines.length > 0 ? lines : [{ field, provider: null, value: 0, limit, reached: false }];
  });
}

export interface UsageTotals {
  requests: number;
  failed: number;
  input: number;
  cached: number;
  output: number;
  tokens: number;
}

export interface KeyUsageSummary {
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

export function summarizeUsage(
  rows: KeyUsageRow[],
  keyId: string,
  nowMs: number,
  dayCount: number
): KeyUsageSummary {
  const today = utcDay(nowMs);
  const days = new Map(
    Array.from({ length: dayCount }, (_, index) => [
      utcDay(nowMs - (dayCount - 1 - index) * DAY_MS),
      0,
    ])
  );
  const summary = { total: emptyTotals(), today: emptyTotals() };
  const breakdown = new Map<string, KeyUsageSummary['breakdown'][number]>();
  for (const row of rows) {
    if (row.key !== keyId || !days.has(row.day)) continue;
    addRow(summary.total, row);
    if (row.day === today) addRow(summary.today, row);
    const day = emptyTotals();
    addRow(day, row);
    days.set(row.day, (days.get(row.day) ?? 0) + day.tokens);
    const group = JSON.stringify([row.auth, row.model]);
    const entry = breakdown.get(group) ?? { ...emptyTotals(), auth: row.auth, model: row.model };
    addRow(entry, row);
    breakdown.set(group, entry);
  }
  return {
    ...summary,
    days: [...days].map(([day, tokens]) => ({ day, tokens })),
    breakdown: [...breakdown.values()].sort((a, b) => b.tokens - a.tokens),
  };
}
