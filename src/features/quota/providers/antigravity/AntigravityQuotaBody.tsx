import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { AntigravityQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { planValueClassForTier, resolveAntigravityCardTier } from '../../cardTier';
import { QuotaGroups } from '../../components/QuotaGroups';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';
import { antigravityPlanLabel } from '../planLabel';
import {
  resolveAntigravityBucketLabelKey,
  resolveAntigravityGroupLabelKey,
  resolveAntigravityGroupModels,
} from './labels';

const translateLabel = (value: string, key: string | null, t: TFunction) =>
  key ? t(`antigravity_quota.${key}`) : value;

const translateDescription = (value: string | undefined, t: TFunction): string | undefined => {
  const models = value?.match(/^models within this group:\s*(.+)$/i)?.[1].trim();
  return models ? t('antigravity_quota.group_models_description', { models }) : value || undefined;
};

export function AntigravityQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<AntigravityQuotaState>) {
  const { t, i18n } = useTranslation();
  // Countdowns follow the provider's clock, which can differ from this device's.
  const now = useNow() + (quota.serverTimeOffsetMs ?? 0);
  const groups = quota.groups ?? [];
  const planLabel = limitsOnly ? null : antigravityPlanLabel(t, quota.subscription);
  const soonestRowId = useMemo(
    () => pickUrgentRowId(collectQuotaRowInstants('antigravity', quota), now),
    [quota, now]
  );

  return (
    <>
      {planLabel && (
        <div className={classes.codexPlan}>
          <span className={classes.codexPlanItem} data-quota-plan="">
            <span className={classes.codexPlanLabel}>{t('antigravity_quota.plan_label')}</span>
            <span
              className={planValueClassForTier(
                resolveAntigravityCardTier(quota.subscription?.plan),
                classes
              )}
            >
              {planLabel}
            </span>
          </span>
        </div>
      )}
      {groups.length === 0 && (
        <div className={classes.quotaMessage}>{t('antigravity_quota.empty_models')}</div>
      )}
      <QuotaGroups
        classes={classes}
        groups={groups.map((group) => {
          const models = resolveAntigravityGroupModels(group.label, group.description);
          return {
            id: group.id,
            label: translateLabel(group.label, resolveAntigravityGroupLabelKey(group.label), t),
            description: models
              ? t('antigravity_quota.group_models_description', { models: models.join(', ') })
              : translateDescription(group.description, t),
            limits: group.buckets.map((bucket) => ({
              id: bucket.id,
              label: translateLabel(
                bucket.label,
                resolveAntigravityBucketLabelKey(bucket.label, bucket.window),
                t
              ),
              description: translateDescription(bucket.description, t),
              percent: Math.max(0, Math.min(1, bucket.remainingFraction)) * 100,
              reset: buildResetDisplay(
                null,
                bucket.resetAtMs ?? (bucket.resetTime ? Date.parse(bucket.resetTime) : null),
                now,
                i18n.resolvedLanguage
              ),
              soon: bucket.id === soonestRowId,
            })),
          };
        })}
      />
    </>
  );
}
