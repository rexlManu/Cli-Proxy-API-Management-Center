/**
 * Below the accounts: how the quota will develop. One chart type at a time, because each one
 * answers another question. Only Claude and Codex have a recorded history; quota windows
 * exist for every provider that reports a reset time.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { InfoTip } from '@/components/ui/Tooltip';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { useNow } from '@/hooks/useNow';
import type { CodexQuotaState } from '@/types';
import type { ExternalSource } from '@/features/externalProxies/useExternalSources';
import type { QuotaTabId } from '../constants';
import { useExternalHistory } from '../hooks/useExternalHistory';
import { useQuotaHistory } from '../hooks/useQuotaHistory';
import { weeklyTotal } from '../ledger';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import { accountWeights, FORECAST_PROVIDERS, planWeight } from '../quotaForecast';
import { weeklyReadings } from '../quotaHistoryModel';
import { buildTimelineLanes, laneHasWindow } from '../quotaTimelineModel';
import { QuotaDrainPanel } from './QuotaDrainPanel';
import { QuotaForecastCard } from './QuotaForecastCard';
import { QuotaTimeline } from './QuotaTimeline';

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
  /** External proxies get charts of their own: their quota is not ours. */
  external: readonly ExternalSource[] | null;
  tab: QuotaTabId;
};

/** Mount with a key per connection, so one server's history never shows for another. */
export function QuotaForecast({
  entries,
  pageEntries,
  quotaFor,
  displayNameFor,
  grouped,
  external,
  tab,
}: QuotaForecastProps) {
  const { t } = useTranslation();
  const now = useNow();
  const { samples, status } = useQuotaHistory();
  const externalSamples = useExternalHistory(external);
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
  const externalPools = useMemo(
    () =>
      (external ?? []).flatMap(({ proxy, seats }) => {
        const readings = externalSamples[proxy.id];
        if (!readings) return [];
        return FORECAST_PROVIDERS.filter((provider) => tab === 'all' || tab === provider).flatMap(
          (provider) => {
            const accounts = new Map(
              (seats ?? [])
                .filter((seat) => seat.provider === provider && !seat.disabled)
                .map((seat) => [seat.id, planWeight(provider, seat.plan)])
            );
            return weeklyReadings(readings, provider, accounts, now).size > 0
              ? [{ provider, accounts, samples: readings, source: proxy.name }]
              : [];
          }
        );
      }),
    [external, externalSamples, tab, now]
  );
  const allPools = [
    ...pools.map((pool) => ({ ...pool, samples, source: undefined })),
    ...externalPools,
  ];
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
    ...(allPools.length > 0
      ? (['forecast', 'drain'] as const)
      : // Without data the tab stays, because its note says why there is no forecast.
        hasHistoryProvider && status !== 'loading'
        ? (['forecast'] as const)
        : []),
    ...(hasWindows ? (['windows'] as const) : []),
  ];
  if (views.length === 0) return null;

  const fallback = allPools.length === 0 && hasWindows ? 'windows' : views[0];
  const view = selected && views.includes(selected) ? selected : fallback;
  const labels: Record<ForecastView, string> = {
    forecast: t('quota_management.forecast_title'),
    drain: t('quota_management.history_tab_drain'),
    windows: t('quota_management.windows_title'),
  };

  return (
    <section aria-label={labels[view]} className="mt-2 flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {views.length === 1 ? (
          <h2 className="text-base">{labels[view]}</h2>
        ) : (
          <SegmentedControl
            aria-label={t('quota_management.view_label')}
            value={view}
            onValueChange={setSelected}
            options={views.map((value) => ({ value, label: labels[value] }))}
          />
        )}
        {view === 'drain' ? (
          <div className="flex items-center gap-2">
            <InfoTip content={t('quota_management.history_drain_note')} label={labels.drain} />
            <SegmentedControl
              aria-label={t('quota_management.history_drain_range')}
              value={hours}
              onValueChange={setHours}
              options={DRAIN_HOURS.map((value) => ({
                value,
                label: t(`quota_management.history_last_${value}`),
              }))}
            />
          </div>
        ) : null}
      </div>

      {view === 'windows' ? (
        <QuotaTimeline entries={pageEntries} quotaFor={quotaFor} displayNameFor={displayNameFor} />
      ) : allPools.length === 0 ? (
        <p className="text-fg-3">
          {t(`quota_management.history_${status === 'error' ? 'error' : 'empty'}`)}
        </p>
      ) : (
        <div className={cn('grid gap-panels', allPools.length > 1 && 'lg:grid-cols-2')}>
          {allPools.map((pool) => {
            const { provider, source } = pool;
            const key = `${source ?? ''}:${provider}`;
            const props = { ...pool, now };
            return view === 'drain' ? (
              <QuotaDrainPanel key={key} {...props} hours={Number(hours)} />
            ) : (
              <QuotaForecastCard
                key={key}
                {...props}
                showTotal={
                  source !== undefined || !grouped || !weeklyTotal(provider, entries, quotaFor)
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
