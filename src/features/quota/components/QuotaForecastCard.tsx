/**
 * One provider's weekly quota as a single pool: what is left now, how fast it
 * goes, and a forecast with every upcoming reset.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResolvedTheme } from '@/types';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import { buildQuotaPool, type ForecastProvider } from '../quotaForecast';
import type { AccountWeights, QuotaHistorySample, QuotaScope } from '../quotaHistoryModel';
import { QuotaForecastChart } from './QuotaForecastChart';
import styles from './QuotaForecastCard.module.scss';

const COLORS: Record<ForecastProvider, Record<'light' | 'dark', string>> = {
  claude: { light: '#c05621', dark: '#e8957a' },
  codex: { light: '#3a5fcd', dark: '#8aabf5' },
};

type QuotaForecastCardProps = {
  provider: ForecastProvider;
  samples: readonly QuotaHistorySample[];
  accounts: AccountWeights;
  now: number;
  resolvedTheme: ResolvedTheme;
};

export function QuotaForecastCard({
  provider,
  samples,
  accounts,
  now,
  resolvedTheme,
}: QuotaForecastCardProps) {
  const { t, i18n } = useTranslation();
  const [selectedScope, setSelectedScope] = useState<QuotaScope>('all');

  const pools = useMemo(() => {
    const scopes: QuotaScope[] = provider === 'claude' ? ['all', 'fable'] : ['all'];
    return scopes.flatMap((scope) => buildQuotaPool(provider, samples, accounts, now, scope) ?? []);
  }, [samples, provider, accounts, now]);

  const pool = pools.find(({ scope }) => scope === selectedScope) ?? pools[0];
  if (!pool) return null;

  const locale = i18n.resolvedLanguage;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const dayTime = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  const icon = getAuthFileIcon(provider, resolvedTheme);
  const name = getTypeLabel(t, provider);

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        {icon && <img src={icon} alt="" width={20} height={20} />}
        <h2>{name}</h2>
        <span className={styles.muted}>
          {t('quota_management.forecast_accounts', { count: pool.accountCount })}
        </span>
        {pools.length > 1 && (
          <div className={styles.scopes}>
            {pools.map(({ scope, remaining }) => (
              <button
                key={scope}
                type="button"
                aria-pressed={scope === pool.scope}
                onClick={() => setSelectedScope(scope)}
              >
                {scope === 'fable' ? 'Fable' : t('quota_management.forecast_all_models')}
                <span>{Math.round(remaining)}%</span>
              </button>
            ))}
          </div>
        )}
      </header>

      <div className={styles.totals}>
        <strong>{Math.round(pool.remaining)}%</strong>
        <span className={styles.muted}>
          {t('quota_management.summary_total', { total: pool.capacity })}
        </span>
        {pool.topWeight > 1 && (
          <span className={styles.muted}>
            {t('quota_management.forecast_pro_max', { value: pool.topWeight })}
          </span>
        )}
        <div className={styles.rates}>
          {pool.runsOutMs !== null && (
            <div>
              <span className={styles.muted}>{t('quota_management.forecast_runs_out')}</span>
              <span>{dayTime.format(pool.runsOutMs)}</span>
            </div>
          )}
          <div>
            <span className={styles.muted}>{t('quota_management.forecast_burn')}</span>
            <span>
              {pool.burn === null
                ? '--'
                : t('quota_management.forecast_burn_value', { value: pool.burn.toFixed(1) })}
            </span>
          </div>
        </div>
      </div>

      <QuotaForecastChart
        label={`${name}: ${t('quota_management.weekly_limit')}`}
        history={pool.history}
        forecast={pool.forecast}
        days={pool.days}
        nowMs={now}
        nowLabel={t('quota_management.history_now')}
        capacity={pool.capacity}
        color={COLORS[provider][resolvedTheme === 'dark' ? 'dark' : 'light']}
        formatDay={(dayMs) => `${weekday.format(dayMs)} ${new Date(dayMs).getDate()}`}
        formatHover={(tMs, value, projected) =>
          t(
            projected
              ? 'quota_management.history_hover_projected'
              : 'quota_management.history_hover',
            { time: dayTime.format(tMs), value: Math.round(value * 10) / 10 }
          )
        }
      />
    </section>
  );
}
