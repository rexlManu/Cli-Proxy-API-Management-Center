/**
 * What an account reports about its quota, ready to draw. Every provider turns its own state
 * into this one shape (`providers/<name>/view.ts`), so rows, cards and the account details
 * share one set of components. React-free.
 */

import type { TFunction } from 'i18next';
import { formatRelativeInstant, parseIsoToMs, type ResetDisplay } from '@/utils/quota';
import type { QuotaCardTier } from './cardTier';

export interface QuotaViewContext {
  t: TFunction;
  now: number;
  language?: string;
}

export interface QuotaLimit {
  /** The same for this limit on every account of the provider: it is its column in the list. */
  id: string;
  label: string;
  /** Tooltip on the label. */
  hint?: string;
  /** A state beside the label, such as "Enabled". */
  state?: string;
  /** What is left, 0 to 100. Null when the provider does not say. */
  percent: number | null;
  /** Replaces the percentage, such as a money amount. */
  value?: string;
  /** False for balances that have no share to draw. */
  meter?: boolean;
  reset?: ResetDisplay | null;
  /** Shown instead of a reset time. */
  resetNote?: string;
  /** True on the limit that recovers first, during its final hour. */
  soon?: boolean;
  amount?: string;
  /** Says nothing about what is left, so rows and compact cards leave it out. */
  detailOnly?: boolean;
}

export interface QuotaLimitGroup {
  id: string;
  label?: string;
  description?: string;
  limits: QuotaLimit[];
}

export interface QuotaFact {
  label: string;
  value: string;
  detail?: string | null;
}

export interface QuotaResetItem {
  id: string;
  label: string;
  /** Null when the expiry is unknown. */
  expires: ResetDisplay | null;
  soon?: boolean;
}

/** Manual resets the account can still spend. */
export interface QuotaResets {
  count: number;
  /** When the next one expires, such as "in 3 days". */
  nextExpiry: string | null;
  items: QuotaResetItem[];
  error?: string;
}

export interface QuotaView {
  plan?: { label: string; name: string; tier: QuotaCardTier };
  /** When the subscription renews, for the line below the account name. */
  renewsAtMs?: number | null;
  facts?: QuotaFact[];
  groups: QuotaLimitGroup[];
  /** Money beside the limits. Comes after the manual resets. */
  balances?: QuotaLimit[];
  resets?: QuotaResets;
  /** Why there is nothing to draw. */
  message?: string;
  /** The values are old. */
  warning?: string;
  breakdown?: { title: string; lines: string[] };
}

export const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

/** Providers mostly report what is used; the page shows what is left. */
export const percentLeft = (used: number | null): number | null =>
  used === null ? null : clampPercent(100 - used);

/** From here on a limit is nearly used up, the only state that gets a colour. */
const CRITICAL_PERCENT = 10;

export const isNearlyUsedUp = (percent: number | null) =>
  percent !== null && percent <= CRITICAL_PERCENT;

/** The first expiry that is still ahead, such as "in 3 days". */
export function nextExpiry(
  expiries: readonly (string | null | undefined)[],
  { now, language }: Pick<QuotaViewContext, 'now' | 'language'>
): string | null {
  const ahead = expiries
    .map((expiry) => parseIsoToMs(expiry))
    .filter((atMs): atMs is number => atMs !== null && atMs > now);
  return ahead.length > 0 ? formatRelativeInstant(Math.min(...ahead), now, language) : null;
}

export interface QuotaColumn {
  id: string;
  label: string;
  hint?: string;
}

export type QuotaCell = QuotaColumn & { limit: QuotaLimit };

/** The limits of one account as cells of the list. */
export function quotaCells(view: QuotaView): QuotaCell[] {
  return [
    ...view.groups,
    { id: 'balance', limits: view.balances ?? [] } as QuotaLimitGroup,
  ].flatMap((group) =>
    group.limits
      .filter((limit) => !limit.detailOnly)
      .map((limit) => ({
        id: `${group.id}:${limit.id}`,
        label: group.label ? `${group.label} · ${limit.label}` : limit.label,
        hint: group.description ?? limit.hint,
        limit,
      }))
  );
}

/**
 * The columns of a list: every limit any account has, once. A limit only some accounts have
 * keeps its place relative to its neighbours, so "5-hour" stays before "weekly".
 */
export function mergeColumns(accounts: readonly (readonly QuotaColumn[])[]): QuotaColumn[] {
  const columns: QuotaColumn[] = [];
  for (const account of accounts) {
    let at = 0;
    for (const { id, label, hint } of account) {
      const known = columns.findIndex((column) => column.id === id);
      if (known === -1) {
        // Before the next limit both know, or right after the previous one.
        const rest = account.slice(account.findIndex((column) => column.id === id) + 1);
        const next = columns.findIndex((column) => rest.some((other) => other.id === column.id));
        const place = next === -1 ? columns.length : Math.max(at, next);
        columns.splice(place, 0, { id, label, hint });
        at = place + 1;
      } else {
        at = known + 1;
      }
    }
  }
  return columns;
}
