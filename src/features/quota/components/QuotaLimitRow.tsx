/** One limit, the same for every provider: its name, what is left, a bar and the reset time. */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResetDisplay } from '@/utils/quota';
import type { QuotaClassMap } from '../types';
import { QuotaMeter } from './QuotaMeter';
import { QuotaResetLabel } from './QuotaResetLabel';

/** Never rounds a small rest to "0%". */
const formatLeft = (percent: number | null): string => {
  if (percent === null) return '--';
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`;
};

export interface QuotaLimitRowProps {
  classes: QuotaClassMap;
  label: string;
  labelTitle?: string;
  /** What is left, 0 to 100. Null when the provider does not say. */
  percent: number | null;
  /** Replaces the percentage, such as a money amount. */
  value?: ReactNode;
  /** Off for balances that have no share to draw. */
  meter?: boolean;
  reset?: ResetDisplay | null;
  /** Shown instead of a reset time. */
  resetFallback?: string;
  /** True on the limit that recovers first, during its final hour. */
  soon?: boolean;
  amount?: ReactNode;
}

export function QuotaLimitRow({
  classes,
  label,
  labelTitle,
  percent,
  value,
  meter = true,
  reset,
  resetFallback,
  soon = false,
  amount,
}: QuotaLimitRowProps) {
  const { t } = useTranslation();
  return (
    <div
      className={classes.quotaRow}
      title={soon ? t('quota_management.soonest_row_hint') : undefined}
    >
      <div className={classes.quotaRowHeader}>
        <span className={classes.quotaModel} title={labelTitle}>
          {label}
        </span>
        <div className={classes.quotaMeta}>
          <span className={classes.quotaPercent}>{value ?? formatLeft(percent)}</span>
          {reset ? (
            <QuotaResetLabel display={reset} classes={classes} soon={soon} />
          ) : (
            resetFallback && <span className={classes.quotaReset}>{resetFallback}</span>
          )}
        </div>
      </div>
      {meter && <QuotaMeter percent={percent} classes={classes} label={label} />}
      {amount && <div className={classes.quotaAmount}>{amount}</div>}
    </div>
  );
}
