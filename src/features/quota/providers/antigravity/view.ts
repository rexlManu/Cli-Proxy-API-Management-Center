import type { TFunction } from 'i18next';
import type { AntigravityQuotaState } from '@/types';
import { buildResetDisplay } from '@/utils/quota';
import { resolveAntigravityCardTier } from '../../cardTier';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import { clampPercent, type QuotaView, type QuotaViewContext } from '../../view';
import {
  resolveAntigravityBucketLabelKey,
  resolveAntigravityGroupLabelKey,
  resolveAntigravityGroupModels,
} from './labels';
import { antigravityPlanLabel } from './planLabel';

const translateLabel = (value: string, key: string | null, t: TFunction) =>
  key ? t(`antigravity_quota.${key}`) : value;

const translateDescription = (value: string | undefined, t: TFunction): string | undefined => {
  const models = value?.match(/^models within this group:\s*(.+)$/i)?.[1].trim();
  return models ? t('antigravity_quota.group_models_description', { models }) : value || undefined;
};

export function antigravityQuotaView(
  quota: AntigravityQuotaState,
  { t, now: deviceNow, language }: QuotaViewContext
): QuotaView {
  // Countdowns follow the provider's clock, which can differ from this device's.
  const now = deviceNow + (quota.serverTimeOffsetMs ?? 0);
  const urgent = pickUrgentRowId(collectQuotaRowInstants('antigravity', quota), now);
  const groups = quota.groups ?? [];
  const planName = antigravityPlanLabel(t, quota.subscription);

  return {
    plan: planName
      ? {
          label: t('antigravity_quota.plan_label'),
          name: planName,
          tier: resolveAntigravityCardTier(quota.subscription?.plan),
        }
      : undefined,
    message: groups.length === 0 ? t('antigravity_quota.empty_models') : undefined,
    groups: groups.map((group) => {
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
          hint: translateDescription(bucket.description, t),
          percent: clampPercent(bucket.remainingFraction * 100),
          reset: buildResetDisplay(
            null,
            bucket.resetAtMs ?? (bucket.resetTime ? Date.parse(bucket.resetTime) : null),
            now,
            language
          ),
          soon: bucket.id === urgent,
        })),
      };
    }),
  };
}
