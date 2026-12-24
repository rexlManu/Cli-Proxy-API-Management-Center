import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MetaQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';

export function MetaQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<MetaQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const soonestRowId = useMemo(
    () => pickUrgentRowId(collectQuotaRowInstants('meta', quota), now),
    [quota, now]
  );
  const data = quota.data;
  if (!data) return <div className={classes.quotaMessage}>{t('meta_quota.empty_data')}</div>;

  return (
    <>
      {data.planName && !limitsOnly && (
        <div className={classes.codexPlan}>
          <span className={classes.codexPlanItem} data-quota-plan="">
            <span className={classes.codexPlanLabel}>{t('meta_quota.plan')}</span>
            <span className={classes.codexPlanValue}>{data.planName}</span>
          </span>
        </div>
      )}
      {data.windows.every((window) => window.usedPercent === null) && (
        <div className={classes.quotaMessage}>{t('meta_quota.empty_data')}</div>
      )}
      {data.windows.map((window) => (
        <QuotaLimitRow
          key={window.id}
          classes={classes}
          label={
            window.id === 'window' && window.durationMinutes
              ? window.durationMinutes % 60 === 0
                ? t('meta_quota.window_duration_hours', { hours: window.durationMinutes / 60 })
                : t('meta_quota.window_duration', { minutes: window.durationMinutes })
              : t(`meta_quota.${window.id}`)
          }
          percent={window.usedPercent === null ? null : 100 - window.usedPercent}
          value={window.usedPercent === null ? t('meta_quota.unknown') : undefined}
          reset={buildResetDisplay(
            null,
            window.resetAt === undefined ? null : window.resetAt * 1000,
            now,
            i18n.resolvedLanguage
          )}
          soon={window.id === soonestRowId}
        />
      ))}
    </>
  );
}
