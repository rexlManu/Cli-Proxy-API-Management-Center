/** Weekly quota per provider in one line each. The quota page has the full forecast. */

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import { useQuotaHistory } from '@/features/quota/hooks/useQuotaHistory';
import { accountWeights, buildQuotaPool, FORECAST_PROVIDERS } from '@/features/quota/quotaForecast';
import { useNow } from '@/hooks/useNow';
import type { ResolvedTheme } from '@/types';
import type { AuthFileItem } from '@/types/authFile';
import { Meter } from './Meter';
import styles from './QuotaGlance.module.scss';

type QuotaGlanceProps = {
  files: readonly AuthFileItem[];
  resolvedTheme: ResolvedTheme;
};

export function QuotaGlance({ files, resolvedTheme }: QuotaGlanceProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const { samples } = useQuotaHistory();

  const pools = useMemo(
    () =>
      FORECAST_PROVIDERS.flatMap((provider) => {
        const own = files.filter((file) => !file.disabled && file.type === provider);
        const pool = buildQuotaPool(provider, samples, accountWeights(provider, own), now);
        return pool ? [{ provider, pool }] : [];
      }),
    [files, samples, now]
  );
  if (pools.length === 0) return null;

  const dayTime = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <section className={styles.grid} aria-label={t('quota_management.weekly_limit')}>
      {pools.map(({ provider, pool }) => {
        const icon = getAuthFileIcon(provider, resolvedTheme);
        const name = getTypeLabel(t, provider);
        const share = (pool.remaining / pool.capacity) * 100;
        return (
          <Link key={provider} to="/quota" className={styles.card}>
            <span className={styles.head}>
              {icon && <img src={icon} alt="" width={18} height={18} />}
              <span className={styles.name}>{name}</span>
              <span className={styles.muted}>{t('quota_management.weekly_limit')}</span>
            </span>
            <span className={styles.total}>
              <strong>{Math.round(pool.remaining)}%</strong>
              <span className={styles.muted}>
                {t('quota_management.summary_total', { total: pool.capacity })}
              </span>
            </span>
            <Meter
              value={share}
              tone={share < 15 ? 'critical' : share < 35 ? 'warning' : 'good'}
              ariaLabel={`${name}: ${t('quota_management.weekly_limit')}`}
            />
            <span className={styles.foot}>
              <span>
                {t('quota_management.forecast_burn')}{' '}
                <b>
                  {pool.burn === null
                    ? '--'
                    : t('quota_management.forecast_burn_value', { value: pool.burn.toFixed(1) })}
                </b>
              </span>
              {pool.runsOutMs !== null && (
                <span>
                  {t('quota_management.forecast_runs_out')} <b>{dayTime.format(pool.runsOutMs)}</b>
                </span>
              )}
            </span>
          </Link>
        );
      })}
    </section>
  );
}
