/**
 * Claude plan windows, extra usage, and separate read-only dollar balances.
 */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClaudeQuotaState } from '@/types';
import { buildResetDisplay, formatQuotaResetTime, resolveResetMs } from '@/utils/quota';
import { useNow } from '@/hooks/useNow';
import { planValueClassForTier, resolveClaudeCardTier } from '../../cardTier';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

export function ClaudeQuotaBody({
  quota,
  classes,
  afterLimits,
  limitsOnly = false,
}: QuotaBodyProps<ClaudeQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const soonestRowId = useMemo(
    () => pickUrgentRowId(collectQuotaRowInstants('claude', quota), now),
    [quota, now]
  );
  const windows = quota.windows ?? [];
  // An unused extra-usage budget says nothing about the limits.
  const extraUsage =
    limitsOnly && quota.extraUsage?.isEnabled !== true ? null : (quota.extraUsage ?? null);
  const planType = quota.planType ?? null;
  const language = i18n.resolvedLanguage;
  const formatMoney = (value: number | null, currency = 'USD', divisor = 1): string => {
    if (value === null) return '--';
    try {
      return new Intl.NumberFormat(language, {
        style: 'currency',
        currency,
      }).format(value / divisor);
    } catch {
      return `${(value / divisor).toFixed(2)} ${currency}`;
    }
  };

  const hasUserDisabledReason =
    extraUsage?.userDisabled === true || extraUsage?.disabledReason === 'user_disabled';
  // Consolidate upstream off signals into the single state beside the label.
  const extraUsageStatusKey =
    extraUsage?.isEnabled === false || hasUserDisabledReason
      ? 'claude_quota.extra_usage_disabled'
      : extraUsage?.isEnabled === true
        ? 'claude_quota.extra_usage_enabled'
        : 'claude_quota.plan_unknown';
  const extraUsageNotes = extraUsage
    ? [
        extraUsage.spendLimitReached ? t('claude_quota.extra_usage_spend_limit_reached') : '',
        extraUsage.disabledReason && extraUsage.disabledReason !== 'user_disabled'
          ? t('claude_quota.extra_usage_disabled_reason', { reason: extraUsage.disabledReason })
          : '',
      ].filter(Boolean)
    : [];

  return (
    <>
      {quota.stale && (
        <div role="status" className={classes.codexResetCreditsError}>
          {t('claude_quota.stale_snapshot', {
            time: quota.observedAt ? new Date(quota.observedAt).toLocaleString(language) : '--',
          })}
        </div>
      )}
      {!limitsOnly && planType && (
        <div className={classes.codexPlan}>
          <span className={classes.codexPlanItem} data-quota-plan="">
            <span className={classes.codexPlanLabel}>{t('claude_quota.plan_label')}</span>
            <span className={planValueClassForTier(resolveClaudeCardTier(planType), classes)}>
              {t(`claude_quota.${planType}`)}
            </span>
          </span>
        </div>
      )}
      {windows.length === 0 && !extraUsage && !quota.dollarWindows?.length && (
        <div className={classes.quotaMessage}>{t('claude_quota.empty_windows')}</div>
      )}
      {windows.map((window) => (
        <QuotaLimitRow
          key={window.id}
          classes={classes}
          label={window.labelKey ? t(window.labelKey) : window.label}
          percent={window.usedPercent === null ? null : clampPercent(100 - window.usedPercent)}
          reset={buildResetDisplay(window.resetLabel, window.resetAtMs, now, language)}
          resetFallback={limitsOnly ? t('quota_management.no_reset') : undefined}
          soon={window.id === soonestRowId}
        />
      ))}
      {afterLimits}
      {/* Keep the extra-usage state with its label; only numeric usage goes on the right. */}
      {extraUsage && (
        <div className={classes.quotaRow}>
          <div className={classes.quotaRowHeader}>
            <div className={classes.claudeExtraUsageTitle}>
              <span className={classes.quotaModel}>{t('claude_quota.extra_usage_label')}</span>
              <span className={classes.claudeExtraUsageStatus}>{t(extraUsageStatusKey)}</span>
            </div>
            {extraUsage.utilization !== null && (
              <div className={classes.quotaMeta}>
                <span className={classes.quotaPercent}>
                  {t('claude_quota.usage_utilization', { percent: extraUsage.utilization })}
                </span>
              </div>
            )}
          </div>
          <div className={classes.quotaAmount}>
            {t('claude_quota.usage_spent_limit', {
              // Extra-usage amounts are minor units; dollar windows are already dollars.
              spent: formatMoney(extraUsage.usedCredits, extraUsage.currency ?? 'USD', 100),
              limit: formatMoney(extraUsage.monthlyLimit, extraUsage.currency ?? 'USD', 100),
            })}
          </div>
          {extraUsageNotes.length > 0 && (
            <div className={classes.quotaAmount}>{extraUsageNotes.join(' · ')}</div>
          )}
        </div>
      )}
      {(quota.dollarWindows ?? []).map((balance) => (
        <QuotaLimitRow
          key={balance.key}
          classes={classes}
          label={balance.key}
          labelTitle={balance.key}
          percent={balance.utilization === null ? null : clampPercent(100 - balance.utilization)}
          value={t('claude_quota.dollar_balance_remaining', {
            amount: formatMoney(balance.remainingDollars),
          })}
          meter={balance.utilization !== null}
          reset={buildResetDisplay(
            formatQuotaResetTime(balance.resetsAt ?? undefined),
            resolveResetMs([balance.resetsAt]),
            now,
            language
          )}
          resetFallback={`${t('claude_quota.balance_reset')}: ${t('claude_quota.balance_reset_unknown')}`}
          amount={t('claude_quota.usage_spent_limit', {
            spent: formatMoney(balance.usedDollars),
            limit: formatMoney(balance.limitDollars),
          })}
        />
      ))}
    </>
  );
}
