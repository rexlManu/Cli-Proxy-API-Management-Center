import type { KimiQuotaState } from '@/types';
import { buildResetDisplay, formatKimiResetHint } from '@/utils/quota';
import { resolveKimiCardTier } from '../../cardTier';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import { clampPercent, type QuotaView, type QuotaViewContext } from '../../view';

/** Kimi reports counts. Without a limit, any use means nothing is left. */
const countLeft = (used: number, limit: number): number | null => {
  if (limit > 0) return clampPercent(Math.round(((limit - used) / limit) * 100));
  return used > 0 ? 0 : null;
};

export function kimiQuotaView(
  quota: KimiQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  const urgent = pickUrgentRowId(collectQuotaRowInstants('kimi', quota), now);
  const rows = quota.rows ?? [];
  return {
    plan: {
      label: t('kimi_quota.plan_label'),
      name: quota.planName || t('kimi_quota.plan_unknown'),
      tier: resolveKimiCardTier(quota.planName),
    },
    message: rows.length === 0 ? t('kimi_quota.empty_data') : undefined,
    groups: [
      {
        id: 'limits',
        limits: rows.map((row) => ({
          id: row.id,
          label: row.labelKey ? t(row.labelKey, row.labelParams ?? {}) : (row.label ?? ''),
          percent: countLeft(row.used, row.limit),
          reset: buildResetDisplay(
            row.resetAtMs == null ? formatKimiResetHint(t, row.resetHint) : null,
            row.resetAtMs,
            now,
            language
          ),
          soon: row.id === urgent,
        })),
      },
    ],
  };
}
