import type { DevinQuotaState } from '@/types';
import { buildResetDisplay } from '@/utils/quota';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaView, QuotaViewContext } from '../../view';

export function devinQuotaView(
  quota: DevinQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  const urgent = pickUrgentRowId(collectQuotaRowInstants('devin', quota), now);
  const planEnd = buildResetDisplay(null, quota.planEndMs, now, language);
  return {
    plan: quota.plan
      ? { label: t('devin_quota.plan_label'), name: quota.plan, tier: 'standard' }
      : undefined,
    facts: planEnd
      ? [{ label: t('devin_quota.plan_end'), value: planEnd.absolute, detail: planEnd.relative }]
      : [],
    groups: [
      {
        id: 'windows',
        limits: quota.windows.map((window) => ({
          id: window.id,
          label: t(`devin_quota.${window.id}`),
          percent: window.remainingPercent,
          value: window.remainingPercent === null ? t('devin_quota.unavailable') : undefined,
          reset: buildResetDisplay(null, window.resetAtMs, now, language),
          resetNote: t('devin_quota.reset_unknown'),
          soon: window.id === urgent,
        })),
      },
    ],
  };
}
