import type { GoogleUltraQuotaState } from '@/types';
import { buildResetDisplay } from '@/utils/quota';
import type { QuotaView, QuotaViewContext } from '../../view';

export function googleUltraQuotaView(
  quota: GoogleUltraQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  return {
    groups: quota.groups.map((group) => ({
      id: group.id,
      label: group.label,
      limits: group.buckets.map((bucket) => ({
        id: bucket.id,
        label: t(bucket.label),
        percent: bucket.remainingFraction * 100,
        reset: buildResetDisplay(null, bucket.resetAtMs, now, language),
      })),
    })),
  };
}
