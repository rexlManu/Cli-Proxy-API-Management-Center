import { useTranslation } from 'react-i18next';
import type { GoogleUltraQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { QuotaGroups } from '../../components/QuotaGroups';
import type { QuotaBodyProps } from '../../types';

export function GoogleUltraQuotaBody({ quota, classes }: QuotaBodyProps<GoogleUltraQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  return (
    <QuotaGroups
      classes={classes}
      groups={quota.groups.map((group) => ({
        id: group.id,
        label: group.label,
        limits: group.buckets.map((bucket) => ({
          id: bucket.id,
          label: t(bucket.label),
          percent: bucket.remainingFraction * 100,
          reset: buildResetDisplay(null, bucket.resetAtMs, now, i18n.resolvedLanguage),
        })),
      }))}
    />
  );
}
