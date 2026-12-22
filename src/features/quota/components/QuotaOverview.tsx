/**
 * Top of the quota page. Claude and Codex get a forecast card, because the
 * proxy records their history. Other providers, and Claude or Codex without
 * recent history, keep the plain summary.
 */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { CodexQuotaState, ResolvedTheme } from '@/types';
import type { QuotaTabId } from '../constants';
import { useQuotaHistory } from '../hooks/useQuotaHistory';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import { accountWeights, FORECAST_PROVIDERS } from '../quotaForecast';
import { weeklyReadings } from '../quotaHistoryModel';
import { QuotaDrainPanel } from './QuotaDrainPanel';
import { QuotaForecastCard } from './QuotaForecastCard';
import { QuotaSummary } from './QuotaSummary';
import styles from './QuotaOverview.module.scss';

type QuotaOverviewProps = {
  tab: QuotaTabId;
  entries: QuotaFileEntry[];
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined;
  resolvedTheme: ResolvedTheme;
};

/** Mount with a key per connection, so one server's history never shows for another. */
export function QuotaOverview({ tab, entries, quotaFor, resolvedTheme }: QuotaOverviewProps) {
  const { t } = useTranslation();
  const now = useNow();
  const { samples, status } = useQuotaHistory();

  const forecasts = useMemo(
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

  const plainEntries = entries.filter(
    ({ type }) =>
      !forecasts.some(({ provider }) => provider === type) &&
      !(status === 'loading' && (type === 'claude' || type === 'codex'))
  );
  const tabHasForecast = tab === 'claude' || tab === 'codex';

  return (
    <>
      {forecasts.map(({ provider, accounts }) => (
        <QuotaForecastCard
          key={provider}
          provider={provider}
          samples={samples}
          accounts={accounts}
          now={now}
          resolvedTheme={resolvedTheme}
        />
      ))}
      {tabHasForecast &&
        forecasts.map(({ provider, accounts }) => (
          <QuotaDrainPanel
            key={provider}
            provider={provider}
            samples={samples}
            accounts={accounts}
            now={now}
            resolvedTheme={resolvedTheme}
          />
        ))}
      {plainEntries.length > 0 && (
        <QuotaSummary entries={plainEntries} quotaFor={quotaFor} resolvedTheme={resolvedTheme} />
      )}
      {tabHasForecast && forecasts.length === 0 && (
        <p className={styles.note}>
          {t(`quota_management.history_${status === 'ready' ? 'empty' : status}`)}
        </p>
      )}
    </>
  );
}
