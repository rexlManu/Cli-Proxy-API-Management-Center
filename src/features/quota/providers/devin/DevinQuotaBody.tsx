import { useTranslation } from 'react-i18next';
import type { DevinQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { QuotaLimitRow } from '../../components/QuotaLimitRow';
import { QuotaResetLabel } from '../../components/QuotaResetLabel';
import { collectQuotaRowInstants, pickUrgentRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';

export function DevinQuotaBody({
  quota,
  classes,
  limitsOnly = false,
}: QuotaBodyProps<DevinQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const locale = i18n.resolvedLanguage;
  const urgentRow = pickUrgentRowId(collectQuotaRowInstants('devin', quota), now);
  const plan = limitsOnly ? null : quota.plan;
  const planEnd = limitsOnly ? null : buildResetDisplay(null, quota.planEndMs, now, locale);

  return (
    <>
      {(plan || planEnd) && (
        <div className={classes.codexPlan}>
          {plan && (
            <span className={classes.codexPlanItem} data-quota-plan="">
              <span className={classes.codexPlanLabel}>{t('devin_quota.plan_label')}</span>
              <span className={classes.codexPlanValue}>{plan}</span>
            </span>
          )}
          {planEnd && (
            <span className={classes.codexPlanItem}>
              <span className={classes.codexPlanLabel}>{t('devin_quota.plan_end')}</span>
              <QuotaResetLabel display={planEnd} classes={classes} />
            </span>
          )}
        </div>
      )}
      {quota.windows.map((window) => (
        <QuotaLimitRow
          key={window.id}
          classes={classes}
          label={t(`devin_quota.${window.id}`)}
          percent={window.remainingPercent}
          value={window.remainingPercent === null ? t('devin_quota.unavailable') : undefined}
          reset={buildResetDisplay(null, window.resetAtMs, now, locale)}
          resetFallback={t('devin_quota.reset_unknown')}
          soon={window.id === urgentRow}
        />
      ))}
    </>
  );
}
