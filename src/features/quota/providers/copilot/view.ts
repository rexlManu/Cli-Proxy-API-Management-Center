import type { CopilotQuotaState } from '@/types';
import type { QuotaView, QuotaViewContext } from '../../view';

export function copilotQuotaView({ data }: CopilotQuotaState, { t }: QuotaViewContext): QuotaView {
  if (!data) return { groups: [], message: t('copilot_quota.unavailable') };
  return {
    groups: [
      {
        id: 'limits',
        limits: [
          {
            id: 'premium',
            label: t('copilot_quota.premium'),
            percent: data.percentRemaining,
            amount:
              data.remaining !== null && data.entitlement !== null && data.entitlement > 0
                ? `${data.remaining} / ${data.entitlement}`
                : undefined,
          },
        ],
      },
    ],
  };
}
