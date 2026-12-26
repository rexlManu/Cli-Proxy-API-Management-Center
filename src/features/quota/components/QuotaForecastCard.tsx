/** One provider's weekly quota as a single pool: what is left and when it comes back. */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getTypeLabel } from '@/features/authFiles/constants';
import type { ResolvedTheme } from '@/types';
import { buildQuotaPool, providerLineColor, type ForecastProvider } from '../quotaForecast';
import type { AccountWeights, QuotaHistorySample, QuotaScope } from '../quotaHistoryModel';
import { QuotaChart } from './QuotaChart';
import { QuotaPanelHead } from './QuotaPanelHead';
import styles from './QuotaForecast.module.scss';

export type QuotaPanelProps = {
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
  showTotal,
}: QuotaPanelProps & {
  /** Off when the heading above the accounts already gives the total of all models. */
  showTotal: boolean;
}) {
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
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
  });
  const { days } = pool;
  const name = getTypeLabel(t, provider);

  return (
    <section className={styles.panel}>
      <QuotaPanelHead provider={provider} resolvedTheme={resolvedTheme}>
        {pools.length > 1 && (
          <div className={styles.scopes}>
            {pools.map(({ scope }) => (
              <button
                key={scope}
                type="button"
                aria-pressed={scope === pool.scope}
                onClick={() => setSelectedScope(scope)}
              >
                {scope === 'fable' ? 'Fable' : t('quota_management.forecast_all_models')}
              </button>
            ))}
          </div>
        )}
      </QuotaPanelHead>

      <p className={styles.facts}>
        {(showTotal || pool.scope !== 'all') && (
          <span>
            <strong>{Math.round(pool.remaining)}%</strong>{' '}
            {t('quota_management.summary_total', { total: pool.capacity })}
          </span>
        )}
        {/* Accounts without a recent reading are not part of the pool. */}
        {pool.accountCount < accounts.size && (
          <span>{t('quota_management.forecast_accounts', { count: pool.accountCount })}</span>
        )}
        {pool.topWeight > 1 && (
          <span>{t('quota_management.forecast_pro_max', { value: pool.topWeight })}</span>
        )}
        {pool.runsOutMs !== null && (
          <span>
            {t('quota_management.forecast_runs_out')}{' '}
            <strong>{dayTime.format(pool.runsOutMs)}</strong>
          </span>
        )}
        {pool.burn !== null && (
          <span>
            {t('quota_management.forecast_burn')}{' '}
            <strong>
              {t('quota_management.forecast_burn_value', { value: pool.burn.toFixed(1) })}
            </strong>
          </span>
        )}
      </p>

      <QuotaChart
        label={`${name}: ${t('quota_management.weekly_limit')}`}
        recorded={pool.history}
        projected={pool.forecast}
        fromMs={days[0]}
        toMs={days[days.length - 1]}
        nowMs={now}
        nowLabel={t('quota_management.history_now')}
        yMax={pool.capacity}
        color={providerLineColor(provider, resolvedTheme)}
        ticks={days.slice(0, -1).map((day, i) => (day + days[i + 1]) / 2)}
        formatX={(tMs) => `${weekday.format(tMs)} ${new Date(tMs).getDate()}`}
        formatY={(value) => `${Math.round(value)}%`}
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
