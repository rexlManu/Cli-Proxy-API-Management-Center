import type { MetaQuotaState } from '@/types';
import { buildResetDisplay } from '@/utils/quota';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import { percentLeft, type QuotaView, type QuotaViewContext } from '../../view';

export function metaQuotaView(
  quota: MetaQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  const { data } = quota;
  if (!data) return { groups: [], message: t('meta_quota.empty_data') };
  const urgent = pickUrgentRowId(collectQuotaRowInstants('meta', quota), now);

  return {
    plan: data.planName
      ? { label: t('meta_quota.plan'), name: data.planName, tier: 'standard' }
      : undefined,
    message: data.windows.every((window) => window.usedPercent === null)
      ? t('meta_quota.empty_data')
      : undefined,
    groups: [
      {
        id: 'windows',
        limits: data.windows.map((window) => ({
          id: window.id,
          label:
            window.id === 'window' && window.durationMinutes
              ? window.durationMinutes % 60 === 0
                ? t('meta_quota.window_duration_hours', { hours: window.durationMinutes / 60 })
                : t('meta_quota.window_duration', { minutes: window.durationMinutes })
              : t(`meta_quota.${window.id}`),
          percent: percentLeft(window.usedPercent),
          value: window.usedPercent === null ? t('meta_quota.unknown') : undefined,
          reset: buildResetDisplay(
            null,
            window.resetAt === undefined ? null : window.resetAt * 1000,
            now,
            language
          ),
          soon: window.id === urgent,
        })),
      },
    ],
  };
}
