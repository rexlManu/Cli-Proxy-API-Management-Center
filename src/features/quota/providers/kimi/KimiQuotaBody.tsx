import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { KimiQuotaState } from '@/types';
import { buildResetDisplay, formatKimiResetHint } from '@/utils/quota';
import { useNow } from '@/hooks/useNow';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import { planValueClassForTier, resolveKimiCardTier } from '../../cardTier';
import type { QuotaBodyProps } from '../../types';

/** Kimi reports counts. Without a limit, any use means nothing is left. */
const percentLeft = (used: number, limit: number): number | null => {
  if (limit > 0) return Math.max(0, Math.min(100, Math.round(((limit - used) / limit) * 100)));
  return used > 0 ? 0 : null;
};

export function KimiQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<KimiQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const soonestRowId = useMemo(
    () => pickUrgentRowId(collectQuotaRowInstants('kimi', quota), now),
    [quota, now]
  );
  const rows = quota.rows ?? [];

  return (
    <>
      {!limitsOnly && (
        <div className={classes.codexPlan}>
          <span className={classes.codexPlanItem} data-quota-plan="">
            <span className={classes.codexPlanLabel}>{t('kimi_quota.plan_label')}</span>
            <span className={planValueClassForTier(resolveKimiCardTier(quota.planName), classes)}>
              {quota.planName || t('kimi_quota.plan_unknown')}
            </span>
          </span>
        </div>
      )}
      {rows.length === 0 && (
        <div className={classes.quotaMessage}>{t('kimi_quota.empty_data')}</div>
      )}
      {rows.map((row) => (
        <QuotaLimitRow
          key={row.id}
          classes={classes}
          label={
            row.labelKey
              ? t(row.labelKey, (row.labelParams ?? {}) as Record<string, string | number>)
              : (row.label ?? '')
          }
          percent={percentLeft(row.used, row.limit)}
          reset={buildResetDisplay(
            row.resetAtMs == null ? formatKimiResetHint(t, row.resetHint) : null,
            row.resetAtMs,
            now,
            i18n.resolvedLanguage
          )}
          soon={row.id === soonestRowId}
        />
      ))}
    </>
  );
}
