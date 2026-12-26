/** Claude plan windows, extra usage and separate read-only dollar balances. */

import type { ClaudeExtraUsage, ClaudeQuotaState } from '@/types';
import { buildResetDisplay, formatQuotaResetTime, resolveResetMs } from '@/utils/quota';
import { resolveClaudeCardTier } from '../../cardTier';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import { percentLeft, type QuotaLimit, type QuotaView, type QuotaViewContext } from '../../view';

const formatMoney = (value: number | null, language?: string, currency = 'USD', divisor = 1) => {
  if (value === null) return '--';
  try {
    return new Intl.NumberFormat(language, { style: 'currency', currency }).format(value / divisor);
  } catch {
    return `${(value / divisor).toFixed(2)} ${currency}`;
  }
};

function extraUsageLimit(usage: ClaudeExtraUsage, { t, language }: QuotaViewContext): QuotaLimit {
  const userDisabled = usage.userDisabled === true || usage.disabledReason === 'user_disabled';
  // Consolidate upstream off signals into the single state beside the label.
  const state =
    usage.isEnabled === false || userDisabled
      ? 'claude_quota.extra_usage_disabled'
      : usage.isEnabled === true
        ? 'claude_quota.extra_usage_enabled'
        : 'claude_quota.plan_unknown';
  // Extra-usage amounts are minor units; dollar windows are already dollars.
  const money = (value: number | null) =>
    formatMoney(value, language, usage.currency ?? 'USD', 100);
  return {
    id: 'extra-usage',
    label: t('claude_quota.extra_usage_label'),
    state: t(state),
    percent: null,
    meter: false,
    value:
      usage.utilization === null
        ? undefined
        : t('claude_quota.usage_utilization', { percent: usage.utilization }),
    amount: [
      (usage.usedCredits !== null || usage.monthlyLimit !== null) &&
        t('claude_quota.usage_spent_limit', {
          spent: money(usage.usedCredits),
          limit: money(usage.monthlyLimit),
        }),
      usage.spendLimitReached && t('claude_quota.extra_usage_spend_limit_reached'),
      usage.disabledReason &&
        usage.disabledReason !== 'user_disabled' &&
        t('claude_quota.extra_usage_disabled_reason', { reason: usage.disabledReason }),
    ]
      .filter(Boolean)
      .join(' · '),
    // An unused extra-usage budget says nothing about the limits.
    detailOnly: usage.isEnabled !== true,
  };
}

export function claudeQuotaView(quota: ClaudeQuotaState, context: QuotaViewContext): QuotaView {
  const { t, now, language } = context;
  const urgent = pickUrgentRowId(collectQuotaRowInstants('claude', quota), now);
  const windows = quota.windows ?? [];
  const dollarWindows = quota.dollarWindows ?? [];

  return {
    plan: quota.planType
      ? {
          label: t('claude_quota.plan_label'),
          name: t(`claude_quota.${quota.planType}`),
          tier: resolveClaudeCardTier(quota.planType),
        }
      : undefined,
    warning: quota.stale
      ? t('claude_quota.stale_snapshot', {
          time: quota.observedAt ? new Date(quota.observedAt).toLocaleString(language) : '--',
        })
      : undefined,
    message:
      windows.length === 0 && !quota.extraUsage && dollarWindows.length === 0
        ? t('claude_quota.empty_windows')
        : undefined,
    groups: [
      {
        id: 'windows',
        limits: windows.map((window) => ({
          id: window.id,
          label: window.labelKey ? t(window.labelKey) : window.label,
          percent: percentLeft(window.usedPercent),
          reset: buildResetDisplay(window.resetLabel, window.resetAtMs, now, language),
          resetNote: t('quota_management.no_reset'),
          soon: window.id === urgent,
        })),
      },
    ],
    balances: [
      ...(quota.extraUsage ? [extraUsageLimit(quota.extraUsage, context)] : []),
      ...dollarWindows.map((balance) => ({
        id: balance.key,
        label: balance.key,
        percent: percentLeft(balance.utilization),
        value: t('claude_quota.dollar_balance_remaining', {
          amount: formatMoney(balance.remainingDollars, language),
        }),
        meter: balance.utilization !== null,
        reset: buildResetDisplay(
          formatQuotaResetTime(balance.resetsAt ?? undefined),
          resolveResetMs([balance.resetsAt]),
          now,
          language
        ),
        resetNote: `${t('claude_quota.balance_reset')}: ${t('claude_quota.balance_reset_unknown')}`,
        soon: balance.key === urgent,
        amount: t('claude_quota.usage_spent_limit', {
          spent: formatMoney(balance.usedDollars, language),
          limit: formatMoney(balance.limitDollars, language),
        }),
      })),
    ],
  };
}
