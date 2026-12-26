/** xAI quota: the weekly limit, pay as you go and the monthly credits. */

import type { TFunction } from 'i18next';
import type { XaiBillingSummary, XaiQuotaState } from '@/types';
import { buildResetDisplay, formatQuotaResetTime, parseIsoToMs } from '@/utils/quota';
import {
  resolveXaiCardTier,
  XAI_SUPERGROK_HEAVY_LIMIT_CENTS,
  XAI_SUPERGROK_LIMIT_CENTS,
} from '../../cardTier';
import { XAI_WEEKLY_ROW_ID, collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import {
  clampPercent,
  percentLeft,
  type QuotaFact,
  type QuotaLimit,
  type QuotaView,
  type QuotaViewContext,
} from '../../view';

const formatUsdFromCents = (cents: number | null): string => {
  if (cents === null) return '--';
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
};

/** "What is left / the limit", or only the first half without a limit. */
const formatAmountLeft = (limitCents: number | null, usedCents: number | null): string => {
  const left =
    limitCents !== null && usedCents !== null ? Math.max(0, limitCents - usedCents) : null;
  return limitCents === null
    ? formatUsdFromCents(left)
    : `${formatUsdFromCents(left)} / ${formatUsdFromCents(limitCents)}`;
};

function planLabel(t: TFunction, billing: XaiBillingSummary): string | null {
  if (billing.planLabel) return billing.planLabel;
  if (billing.mode === 'paid-health') return t('xai_quota.plan_paid');
  if (billing.monthlyLimitCents === XAI_SUPERGROK_LIMIT_CENTS) return t('xai_quota.plan_supergrok');
  if (billing.monthlyLimitCents === XAI_SUPERGROK_HEAVY_LIMIT_CENTS) {
    return t('xai_quota.plan_supergrok_heavy');
  }
  return null;
}

export function xaiQuotaView(
  quota: XaiQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  const { billing } = quota;
  if (!billing) return { groups: [], message: t('xai_quota.empty_data') };

  const planName = planLabel(t, billing);
  const plan = planName
    ? { label: t('xai_quota.plan_label'), name: planName, tier: resolveXaiCardTier(billing) }
    : undefined;
  if (billing.mode === 'paid-health') {
    return { plan, groups: [], message: t('xai_quota.paid_health') };
  }

  const onDemandCap = billing.onDemandCapCents ?? 0;
  const prepaidCents = billing.prepaidBalanceCents ?? 0;
  const weeklyLeft = billing.periodType === 'weekly' ? percentLeft(billing.usagePercent) : null;
  const hasWeeklyData =
    billing.periodType === 'weekly' &&
    (weeklyLeft !== null || Boolean(billing.periodEnd) || billing.productUsage.length > 0);
  const hasMonthlyData =
    (billing.monthlyLimitCents !== null ||
      billing.usedCents !== null ||
      Boolean(billing.billingPeriodEnd)) &&
    !(hasWeeklyData && billing.monthlyLimitCents === 0 && billing.usedCents === 0);

  const facts: QuotaFact[] = [];
  if (onDemandCap <= 0) {
    facts.push({
      label: t('xai_quota.pay_as_you_go_label'),
      value: t('xai_quota.pay_as_you_go_disabled'),
    });
  }
  if (prepaidCents > 0) {
    facts.push({ label: t('xai_quota.prepaid'), value: formatUsdFromCents(prepaidCents) });
  }

  const limits: QuotaLimit[] = [];
  if (hasWeeklyData) {
    limits.push({
      id: 'weekly',
      label: t('xai_quota.weekly_limit'),
      percent: weeklyLeft,
      value: weeklyLeft === null ? t('xai_quota.usage_unavailable') : undefined,
      reset: buildResetDisplay(
        formatQuotaResetTime(billing.periodEnd),
        billing.resetAtMs,
        now,
        language
      ),
      // Only the weekly limit is a quota window; the monthly figure is a billing
      // cycle, so it is never the row that "recovers first".
      soon: pickUrgentRowId(collectQuotaRowInstants('xai', quota), now) === XAI_WEEKLY_ROW_ID,
    });
  }
  if (onDemandCap > 0) {
    limits.push({
      id: 'pay-as-you-go',
      label: t('xai_quota.pay_as_you_go_label'),
      percent: percentLeft(billing.onDemandUsedPercent),
      amount: formatAmountLeft(billing.onDemandCapCents, billing.onDemandUsedCents),
    });
  }
  if (hasMonthlyData) {
    limits.push({
      id: 'monthly',
      label: t('xai_quota.monthly_credits'),
      percent: percentLeft(billing.usedPercent),
      reset: buildResetDisplay(
        formatQuotaResetTime(billing.billingPeriodEnd),
        parseIsoToMs(billing.billingPeriodEnd),
        now,
        language
      ),
      amount: formatAmountLeft(billing.monthlyLimitCents, billing.includedUsedCents),
    });
  }

  return {
    plan,
    facts,
    groups: [{ id: 'limits', limits }],
    breakdown:
      billing.productUsage.length > 0
        ? {
            title: t('xai_quota.usage_breakdown'),
            lines: billing.productUsage.map(
              ({ product, usagePercent }) =>
                `${t('xai_quota.product_usage', { product })}: ${
                  usagePercent === null
                    ? t('xai_quota.usage_unavailable')
                    : `${Math.round(clampPercent(usagePercent))}%`
                }`
            ),
          }
        : undefined,
  };
}
