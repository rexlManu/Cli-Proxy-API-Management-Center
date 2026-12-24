/** What is left of the weekly quota, per provider and account. The quota page has the forecast. */

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/Skeleton';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import { classifyQuotaFiles } from '@/features/quota/logic';
import { useQuotaHistory } from '@/features/quota/hooks/useQuotaHistory';
import { accountWeights, buildQuotaPool, FORECAST_PROVIDERS } from '@/features/quota/quotaForecast';
import { weeklyReadings } from '@/features/quota/quotaHistoryModel';
import { useNow } from '@/hooks/useNow';
import { useQuotaStore } from '@/stores';
import { normalizeAuthIndex } from '@/utils/authIndex';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import type { ResolvedTheme } from '@/types';
import type { AuthFileItem } from '@/types/authFile';
import { toneForRemaining } from '../utils';
import { Meter } from './Meter';
import styles from './QuotaGlance.module.scss';

type QuotaGlanceProps = {
  files: readonly AuthFileItem[];
  accountName: (file: AuthFileItem) => string;
  resolvedTheme: ResolvedTheme;
};

export function QuotaGlance({ files, accountName, resolvedTheme }: QuotaGlanceProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const { samples, status } = useQuotaHistory();
  const codexQuota = useQuotaStore((state) => state.codexQuota);
  const entries = useMemo(() => classifyQuotaFiles([...files]), [files]);

  const providers = useMemo(
    () =>
      FORECAST_PROVIDERS.flatMap((provider) => {
        const own = entries.filter(({ type }) => type === provider).map(({ file }) => file);
        const weights = accountWeights(
          provider,
          own,
          (file) => codexQuota[getQuotaCacheKey(file)]?.planType
        );
        const readings = weeklyReadings(samples, provider, weights, now);
        const accounts = own.flatMap((file) => {
          const auth = normalizeAuthIndex(file['auth_index'] ?? file.authIndex) ?? '';
          const last = readings.get(auth)?.slice(-1)[0] ?? null;
          if (!last && file.disabled) return [];
          return [{ file, last, capacity: (weights.get(auth) ?? 1) * 100 }];
        });
        if (accounts.length === 0) return [];
        return [{ provider, accounts, pool: buildQuotaPool(provider, samples, weights, now) }];
      }),
    [codexQuota, entries, samples, now]
  );
  if (providers.length === 0) return null;

  const loading = status === 'loading';
  if (!loading && providers.every(({ pool }) => pool === null)) {
    return (
      <section className={styles.panel} aria-labelledby="dashboard-quota">
        <h2 id="dashboard-quota">{t('quota_management.weekly_limit')}</h2>
        <p className={styles.muted} role="status">
          {t(
            status === 'error' ? 'quota_management.history_error' : 'quota_management.history_empty'
          )}
        </p>
      </section>
    );
  }

  const dayTime = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
  });

  return (
    <section
      className={styles.grid}
      aria-label={t('quota_management.weekly_limit')}
      aria-busy={loading}
    >
      {providers.map(({ provider, pool, accounts }) => {
        const icon = getAuthFileIcon(provider, resolvedTheme);
        return (
          <article key={provider} className={styles.panel}>
            <h2>
              {icon && <img src={icon} alt="" width={18} height={18} />}
              <Link to="/quota">{getTypeLabel(t, provider)}</Link>
              <span className={styles.muted}>{t('quota_management.weekly_limit')}</span>
            </h2>
            <div className={styles.summary}>
              {pool ? (
                <>
                  <p>
                    <strong>{Math.round(pool.remaining)}%</strong>{' '}
                    {t('dashboard.quota_left', { total: pool.capacity })}
                  </p>
                  {pool.runsOutMs !== null ? (
                    <p className={styles.runsOut}>
                      {t('quota_management.forecast_runs_out')} {dayTime.format(pool.runsOutMs)}
                    </p>
                  ) : (
                    pool.burn !== null && (
                      <p>
                        {t('quota_management.forecast_burn')}{' '}
                        <b>
                          {t('quota_management.forecast_burn_value', {
                            value: pool.burn.toFixed(1),
                          })}
                        </b>
                      </p>
                    )
                  )}
                </>
              ) : loading ? (
                <Skeleton width={160} height={28} />
              ) : (
                <p>{t('dashboard.quota_no_reading')}</p>
              )}
            </div>
            <ul className={styles.accounts}>
              {accounts.map(({ file, last, capacity }) => {
                const name = accountName(file);
                const share = last ? (last.remaining / capacity) * 100 : 0;
                return (
                  <li key={file.name}>
                    <span className={styles.name} title={name}>
                      {name}
                    </span>
                    {last ? (
                      <>
                        <Meter
                          value={share}
                          tone={toneForRemaining(share)}
                          ariaLabel={`${name}: ${t('quota_management.weekly_limit')}`}
                        />
                        <span className={styles.value}>{Math.round(last.remaining)}%</span>
                        <span className={styles.reset}>
                          {last.resetAtMs > now &&
                            t('dashboard.quota_resets', { time: dayTime.format(last.resetAtMs) })}
                        </span>
                      </>
                    ) : loading ? (
                      <Skeleton className={styles.wide} height={8} />
                    ) : (
                      <span className={`${styles.wide} ${styles.muted}`}>
                        {t('dashboard.quota_no_reading')}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
    </section>
  );
}
