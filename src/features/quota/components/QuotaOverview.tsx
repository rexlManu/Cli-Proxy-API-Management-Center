/**
 * Top of the quota page. Claude and Codex get a forecast card, because the
 * proxy records their history. Other providers, and Claude or Codex without
 * recent history, keep the plain summary.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import { quotaHistoryApi } from '@/services/api';
import type { CodexQuotaState, ResolvedTheme } from '@/types';
import { normalizePlanType, resolveCodexPlanType } from '@/utils/quota';
import { PRO_MAX_CODEX_PLAN_TYPES } from '@/utils/quota/planTier';
import { normalizeAuthIndex } from '@/utils/authIndex';
import { DAY_MS } from '@/utils/time/durations';
import type { QuotaTabId } from '../constants';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import { weeklyReadings, type QuotaHistorySample } from '../quotaHistoryModel';
import { QuotaDrainPanel } from './QuotaDrainPanel';
import { QuotaForecastCard, type ForecastProvider } from './QuotaForecastCard';
import { QuotaSummary } from './QuotaSummary';
import styles from './QuotaOverview.module.scss';

const REFRESH_MS = 5 * 60_000;
const FORECAST_PROVIDERS: readonly ForecastProvider[] = ['claude', 'codex'];
/** Codex Pro Max has 2.5 times the weekly quota. Every other plan counts as one account. */
const PRO_MAX_WEIGHT = 2.5;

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
  const [samples, setSamples] = useState<QuotaHistorySample[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      quotaHistoryApi
        .list(Math.floor((Date.now() - 7 * DAY_MS) / 1000))
        .then((next) => {
          if (cancelled) return;
          setSamples(next);
          setStatus('ready');
        })
        .catch(() => {
          if (!cancelled) setStatus('error');
        });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const forecasts = useMemo(
    () =>
      FORECAST_PROVIDERS.flatMap((provider) => {
        const accounts = new Map<string, number>();
        for (const entry of entries) {
          if (entry.type !== provider) continue;
          const auth = normalizeAuthIndex(entry.file['auth_index'] ?? entry.file.authIndex);
          if (!auth) continue;
          const plan =
            provider === 'codex'
              ? normalizePlanType(
                  (quotaFor(entry) as CodexQuotaState | undefined)?.planType ??
                    resolveCodexPlanType(entry.file)
                )
              : null;
          accounts.set(auth, plan && PRO_MAX_CODEX_PLAN_TYPES.has(plan) ? PRO_MAX_WEIGHT : 1);
        }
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
