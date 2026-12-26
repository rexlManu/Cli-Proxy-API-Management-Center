/** One provider's weekly quota as a single pool: what is left and when it comes back. */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getTypeLabel } from '@/features/authFiles/constants';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { buildQuotaPool, type ForecastProvider } from '../quotaForecast';
import type { AccountWeights, QuotaHistorySample, QuotaScope } from '../quotaHistoryModel';
import { QuotaChart } from './QuotaChart';
import { QuotaChartCard, type QuotaFigure } from './QuotaChartCard';

export type QuotaPanelProps = {
  provider: ForecastProvider;
  samples: readonly QuotaHistorySample[];
  accounts: AccountWeights;
  now: number;
  /** The external proxy the accounts belong to. */
  source?: string;
};

export function QuotaForecastCard({
  provider,
  samples,
  accounts,
  now,
  source,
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

  const figures: QuotaFigure[] = [];
  if (showTotal || pool.scope !== 'all') {
    figures.push({
      label: t('quota_management.weekly_limit'),
      value: `${Math.round(pool.remaining)}%`,
      unit: t('quota_management.summary_total', { total: pool.capacity }),
    });
  }
  if (pool.runsOutMs !== null) {
    figures.push({
      label: t('quota_management.forecast_runs_out'),
      value: dayTime.format(pool.runsOutMs),
    });
  }
  if (pool.burn !== null) {
    figures.push({
      label: t('quota_management.forecast_burn'),
      value: t('quota_management.forecast_burn_value', { value: pool.burn.toFixed(1) }),
    });
  }
  const notes = [
    // Accounts without a recent reading are not part of the pool.
    pool.accountCount < accounts.size &&
      t('quota_management.forecast_accounts', { count: pool.accountCount }),
    pool.topWeight > 1 && t('quota_management.forecast_pro_max', { value: pool.topWeight }),
  ].filter(Boolean);

  return (
    <QuotaChartCard
      provider={provider}
      source={source}
      figures={figures}
      action={
        pools.length > 1 ? (
          <SegmentedControl
            size="sm"
            aria-label={t('quota_management.weekly_limit')}
            value={pool.scope}
            onValueChange={setSelectedScope}
            options={pools.map(({ scope }) => ({
              value: scope,
              label: scope === 'fable' ? 'Fable' : t('quota_management.forecast_all_models'),
            }))}
          />
        ) : null
      }
    >
      <QuotaChart
        label={`${source ? `${source}, ` : ''}${name}: ${t('quota_management.weekly_limit')}`}
        recorded={pool.history}
        projected={pool.forecast}
        fromMs={days[0]}
        toMs={days[days.length - 1]}
        nowMs={now}
        nowLabel={t('quota_management.history_now')}
        yMax={pool.capacity}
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
      {notes.length > 0 ? (
        <p className="text-xs text-fg-3 tabular-nums">{notes.join(' · ')}</p>
      ) : null}
    </QuotaChartCard>
  );
}
