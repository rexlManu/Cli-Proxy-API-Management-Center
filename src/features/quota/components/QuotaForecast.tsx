/**
 * Below the accounts: how the quota will develop. One chart type at a time, because each one
 * answers another question. Only Claude and Codex have a recorded history; quota windows
 * exist for every provider that reports a reset time.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoTip } from '@/components/ui/Tooltip';
import { Select } from '@/components/ui/Select';
import { useNow } from '@/hooks/useNow';
import type { CodexQuotaState, ResolvedTheme } from '@/types';
import { useQuotaHistory } from '../hooks/useQuotaHistory';
import { weeklyTotal } from '../ledger';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import { accountWeights, FORECAST_PROVIDERS } from '../quotaForecast';
import { weeklyReadings } from '../quotaHistoryModel';
import { buildTimelineLanes, laneHasWindow } from '../quotaTimelineModel';
import { QuotaDrainPanel } from './QuotaDrainPanel';
import { QuotaForecastCard } from './QuotaForecastCard';
import { QuotaTimeline } from './QuotaTimeline';
import styles from './QuotaForecast.module.scss';

type ForecastView = 'forecast' | 'drain' | 'windows';

const DRAIN_HOURS = ['24', '168'] as const;

type QuotaForecastProps = {
  entries: QuotaFileEntry[];
  /** The accounts on the current page. The timeline draws one row for each. */
  pageEntries: QuotaFileEntry[];
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined;
  displayNameFor: (name: string) => string;
  /** The accounts have provider headings, which give the weekly totals. */
  grouped: boolean;
  resolvedTheme: ResolvedTheme;
};

/** Mount with a key per connection, so one server's history never shows for another. */
export function QuotaForecast({
  entries,
  pageEntries,
  quotaFor,
  displayNameFor,
  grouped,
  resolvedTheme,
}: QuotaForecastProps) {
  const { t } = useTranslation();
  const now = useNow();
  const { samples, status } = useQuotaHistory();
  const [selected, setSelected] = useState<ForecastView | null>(null);
  const [hours, setHours] = useState<(typeof DRAIN_HOURS)[number]>('24');

  const pools = useMemo(
    () =>
      FORECAST_PROVIDERS.flatMap((provider) => {
        const own = entries.filter(({ type }) => type === provider);
        const plans = new Map(
          own.map((entry) => [
            entry.file,
            (quotaFor(entry) as CodexQuotaState | undefined)?.planType,
          ])
        );
        const accounts = accountWeights(
          provider,
          own.map(({ file }) => file),
          (file) => plans.get(file)
        );
        return weeklyReadings(samples, provider, accounts, now).size > 0
          ? [{ provider, accounts }]
          : [];
      }),
    [entries, quotaFor, samples, now]
  );
  const hasHistoryProvider = entries.some(({ type }) =>
    FORECAST_PROVIDERS.some((provider) => provider === type)
  );
  const hasWindows = pageEntries.some((entry) =>
    buildTimelineLanes({
      name: '',
      displayName: '',
      provider: entry.type,
      quota: quotaFor(entry),
    }).some(laneHasWindow)
  );

  const views: ForecastView[] = [
    ...(pools.length > 0
      ? (['forecast', 'drain'] as const)
      : // Without data the tab stays, because its note says why there is no forecast.
        hasHistoryProvider && status !== 'loading'
        ? (['forecast'] as const)
        : []),
    ...(hasWindows ? (['windows'] as const) : []),
  ];
  if (views.length === 0) return null;

  const fallback = pools.length === 0 && hasWindows ? 'windows' : views[0];
  const view = selected && views.includes(selected) ? selected : fallback;
  const labels: Record<ForecastView, string> = {
    forecast: t('quota_management.forecast_title'),
    drain: t('quota_management.history_tab_drain'),
    windows: t('quota_management.windows_title'),
  };

  return (
    <section className={styles.section} aria-label={labels[view]}>
      <div className={styles.head}>
        {views.length === 1 ? (
          <h2>{labels[view]}</h2>
        ) : (
          <div className={styles.views} role="group">
            {views.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === view}
                onClick={() => setSelected(option)}
              >
                {labels[option]}
              </button>
            ))}
          </div>
        )}
        {view === 'drain' && (
          <div className={styles.range}>
            <InfoTip content={t('quota_management.history_drain_note')} label={labels.drain} />
            <Select
              value={hours}
              ariaLabel={t('quota_management.history_drain_range')}
              options={DRAIN_HOURS.map((value) => ({
                value,
                label: t(`quota_management.history_last_${value}`),
              }))}
              onChange={(value) => setHours(value === '168' ? '168' : '24')}
            />
          </div>
        )}
      </div>

      {view === 'windows' ? (
        <QuotaTimeline
          entries={pageEntries}
          quotaFor={quotaFor}
          displayNameFor={displayNameFor}
          resolvedTheme={resolvedTheme}
        />
      ) : pools.length === 0 ? (
        <p className={styles.note}>
          {t(`quota_management.history_${status === 'error' ? 'error' : 'empty'}`)}
        </p>
      ) : (
        <div className={styles.panels}>
          {pools.map(({ provider, accounts }) => {
            const props = { provider, accounts, samples, now, resolvedTheme };
            return view === 'drain' ? (
              <QuotaDrainPanel key={provider} {...props} hours={Number(hours)} />
            ) : (
              <QuotaForecastCard
                key={provider}
                {...props}
                showTotal={!grouped || !weeklyTotal(provider, entries, quotaFor)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
