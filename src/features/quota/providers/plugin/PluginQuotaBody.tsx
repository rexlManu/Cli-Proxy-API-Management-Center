import { useTranslation } from 'react-i18next';
import type { PluginQuotaMetric, PluginQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { QuotaGroups } from '../../components/QuotaGroups';
import type { QuotaBodyProps } from '../../types';
import { pluginPlanLabel } from '../planLabel';

const formatMetric = (metric: PluginQuotaMetric): string => {
  const value =
    metric.format === 'currency' && metric.currency
      ? new Intl.NumberFormat(undefined, { style: 'currency', currency: metric.currency }).format(
          metric.value
        )
      : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(metric.value);
  return metric.unit ? `${value} ${metric.unit}` : value;
};

export function PluginQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<PluginQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const plan = pluginPlanLabel(quota.subscription);
  const planChip = limitsOnly ? null : plan;

  if (!plan && quota.summary.length === 0 && quota.groups.length === 0) {
    return <div className={classes.quotaMessage}>{t('plugin_quota.empty_data')}</div>;
  }

  return (
    <>
      {(planChip || quota.summary.length > 0) && (
        <div className={classes.codexPlan}>
          {planChip && (
            <span className={classes.codexPlanItem} data-quota-plan="">
              <span className={classes.codexPlanLabel}>{t('plugin_quota.plan_label')}</span>
              <span className={classes.codexPlanValue}>{planChip}</span>
            </span>
          )}
          {quota.summary.map((metric) => (
            <span key={metric.key} className={classes.codexPlanItem}>
              <span className={classes.codexPlanLabel}>{metric.label}</span>
              <span className={classes.codexPlanValue}>{formatMetric(metric)}</span>
            </span>
          ))}
        </div>
      )}
      <QuotaGroups
        classes={classes}
        groups={quota.groups.map((group) => ({
          id: group.id,
          label: group.label,
          description: group.description,
          limits: group.buckets.map((bucket) => ({
            id: bucket.id,
            label: bucket.label,
            description: bucket.description,
            percent: Math.max(0, Math.min(1, bucket.remainingFraction)) * 100,
            // A time the plugin wrote in its own words is shown as it is.
            reset: buildResetDisplay(
              bucket.resetAtMs == null ? bucket.resetTime : null,
              bucket.resetAtMs,
              now,
              i18n.resolvedLanguage
            ),
          })),
        }))}
      />
    </>
  );
}
