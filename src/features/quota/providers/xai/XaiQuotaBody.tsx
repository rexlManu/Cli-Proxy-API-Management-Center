/** xAI quota: the weekly limit, pay as you go and the monthly credits. */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { XaiQuotaState } from '@/types';
import { buildResetDisplay, formatQuotaResetTime, parseIsoToMs } from '@/utils/quota';
import { useNow } from '@/hooks/useNow';
import { planValueClassForTier, resolveXaiCardTier } from '../../cardTier';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import { XAI_WEEKLY_ROW_ID, collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';
import { xaiPlanLabel } from '../planLabel';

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

const percentLeft = (used: number | null): number | null =>
  used === null ? null : Math.min(100, Math.max(0, 100 - used));

export function XaiQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<XaiQuotaState>) {
  const { t, i18n } = useTranslation();
  // Ahead of the early return below — hooks cannot be conditional.
  const now = useNow();
  const locale = i18n.resolvedLanguage;
  // Only the weekly limit is a quota window; the monthly figure is a billing
  // cycle, so it is never the row that "recovers first".
  const weeklySoon = useMemo(
    () => pickUrgentRowId(collectQuotaRowInstants('xai', quota), now) === XAI_WEEKLY_ROW_ID,
    [quota, now]
  );
  const billing = quota.billing;

  if (!billing) {
    return <div className={classes.quotaMessage}>{t('xai_quota.empty_data')}</div>;
  }

  const planLabel = limitsOnly ? null : xaiPlanLabel(t, billing);
  const planChip = planLabel && (
    <span className={classes.codexPlanItem} data-quota-plan="">
      <span className={classes.codexPlanLabel}>{t('xai_quota.plan_label')}</span>
      <span className={planValueClassForTier(resolveXaiCardTier(billing), classes)}>
        {planLabel}
      </span>
    </span>
  );

  if (billing.mode === 'paid-health') {
    return (
      <>
        {planChip && <div className={classes.codexPlan}>{planChip}</div>}
        <div className={classes.quotaMessage}>{t('xai_quota.paid_health')}</div>
      </>
    );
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

  return (
    <>
      {!limitsOnly && (planChip || onDemandCap <= 0 || prepaidCents > 0) && (
        <div className={classes.codexPlan}>
          {planChip}
          {onDemandCap <= 0 && (
            <span className={classes.codexPlanItem}>
              <span className={classes.codexPlanLabel}>{t('xai_quota.pay_as_you_go_label')}</span>
              <span className={classes.codexPlanValue}>
                {t('xai_quota.pay_as_you_go_disabled')}
              </span>
            </span>
          )}
          {prepaidCents > 0 && (
            <span className={classes.codexPlanItem}>
              <span className={classes.codexPlanLabel}>{t('xai_quota.prepaid')}</span>
              <span className={classes.codexPlanValue}>{formatUsdFromCents(prepaidCents)}</span>
            </span>
          )}
        </div>
      )}
      {hasWeeklyData && (
        <QuotaLimitRow
          classes={classes}
          label={t('xai_quota.weekly_limit')}
          percent={weeklyLeft}
          value={weeklyLeft === null ? t('xai_quota.usage_unavailable') : undefined}
          reset={buildResetDisplay(
            formatQuotaResetTime(billing.periodEnd),
            billing.resetAtMs,
            now,
            locale
          )}
          soon={weeklySoon}
        />
      )}
      {onDemandCap > 0 && (
        <QuotaLimitRow
          classes={classes}
          label={t('xai_quota.pay_as_you_go_label')}
          percent={percentLeft(billing.onDemandUsedPercent)}
          amount={formatAmountLeft(billing.onDemandCapCents, billing.onDemandUsedCents)}
        />
      )}
      {hasMonthlyData && (
        <QuotaLimitRow
          classes={classes}
          label={t('xai_quota.monthly_credits')}
          percent={percentLeft(billing.usedPercent)}
          // A billing cycle, not a quota window, so it is never "soon".
          reset={buildResetDisplay(
            formatQuotaResetTime(billing.billingPeriodEnd),
            parseIsoToMs(billing.billingPeriodEnd),
            now,
            locale
          )}
          amount={formatAmountLeft(billing.monthlyLimitCents, billing.includedUsedCents)}
        />
      )}
      {!limitsOnly && billing.productUsage.length > 0 && (
        <div className={classes.quotaMessage}>
          <div>{t('xai_quota.usage_breakdown')}</div>
          {billing.productUsage.map((item) => (
            <div key={item.product}>
              {t('xai_quota.product_usage', { product: item.product })}
              {': '}
              {item.usagePercent === null
                ? t('xai_quota.usage_unavailable')
                : `${Math.round(Math.max(0, Math.min(100, item.usagePercent)))}%`}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
