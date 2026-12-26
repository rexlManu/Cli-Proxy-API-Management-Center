import { useTranslation } from 'react-i18next';
import type { CopilotQuotaState } from '@/types';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import type { QuotaBodyProps } from '../../types';

export function CopilotQuotaBody({ quota, classes }: QuotaBodyProps<CopilotQuotaState>) {
  const { t } = useTranslation();
  const data = quota.data;
  if (!data) return <div className={classes.quotaMessage}>{t('copilot_quota.unavailable')}</div>;

  return (
    <QuotaLimitRow
      classes={classes}
      label={t('copilot_quota.premium')}
      percent={data.percentRemaining}
      amount={
        data.remaining !== null && data.entitlement !== null && data.entitlement > 0
          ? `${data.remaining} / ${data.entitlement}`
          : undefined
      }
    />
  );
}
