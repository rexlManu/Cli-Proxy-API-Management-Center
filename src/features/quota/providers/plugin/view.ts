import type { PluginQuotaMetric, PluginQuotaState } from '@/types';
import { buildResetDisplay } from '@/utils/quota';
import { clampPercent, type QuotaView, type QuotaViewContext } from '../../view';

const formatMetric = (metric: PluginQuotaMetric): string => {
  const value =
    metric.format === 'currency' && metric.currency
      ? new Intl.NumberFormat(undefined, { style: 'currency', currency: metric.currency }).format(
          metric.value
        )
      : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(metric.value);
  return metric.unit ? `${value} ${metric.unit}` : value;
};

export function pluginQuotaView(
  quota: PluginQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  const { subscription, summary, groups } = quota;
  const planName = subscription?.tierName || subscription?.plan || subscription?.tierId;

  return {
    plan: planName
      ? { label: t('plugin_quota.plan_label'), name: planName, tier: 'standard' }
      : undefined,
    message:
      !planName && summary.length === 0 && groups.length === 0
        ? t('plugin_quota.empty_data')
        : undefined,
    groups: [
      {
        id: 'summary',
        limits: summary.map((metric) => ({
          id: metric.key,
          label: metric.label,
          percent: null,
          value: formatMetric(metric),
          meter: false,
        })),
      },
      ...groups.map((group) => ({
        id: group.id,
        label: group.label,
        description: group.description,
        limits: group.buckets.map((bucket) => ({
          id: bucket.id,
          label: bucket.label,
          hint: bucket.description,
          percent: clampPercent(bucket.remainingFraction * 100),
          // A time the plugin wrote in its own words is shown as it is.
          reset: buildResetDisplay(
            bucket.resetAtMs == null ? bucket.resetTime : null,
            bucket.resetAtMs,
            now,
            language
          ),
        })),
      })),
    ],
  };
}
