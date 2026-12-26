/** Manual resets as one list column: how many are left and when the next one expires. */

import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay, parseIsoToMs } from '@/utils/quota';
import type { QuotaClassMap } from '../types';

export interface QuotaResetCountProps {
  label: string;
  count: number;
  expiries: readonly (string | null | undefined)[];
  classes: QuotaClassMap;
}

export function QuotaResetCount({ label, count, expiries, classes }: QuotaResetCountProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const next = expiries
    .map((expiry) => parseIsoToMs(expiry))
    .filter((expiry): expiry is number => expiry !== null && expiry > now)
    .sort((a, b) => a - b)[0];
  const display = buildResetDisplay(null, next, now, i18n.resolvedLanguage);
  return (
    <div className={classes.quotaRow}>
      <div className={classes.quotaRowHeader}>
        <span className={classes.quotaModel}>{label}</span>
        <div className={classes.quotaMeta}>
          <span className={classes.quotaPercent}>{count}</span>
          {display && (
            <span className={classes.quotaReset} title={display.absolute}>
              {t('quota_management.expires', { time: display.relative ?? display.absolute })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
