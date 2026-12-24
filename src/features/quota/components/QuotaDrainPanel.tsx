/** Drain rate of one provider's weekly quota: percent used per hour over time. */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getTypeLabel } from '@/features/authFiles/constants';
import { HOUR_MS } from '@/utils/time/durations';
import { providerLineColor } from '../quotaForecast';
import { drainSeries, weeklyReadings } from '../quotaHistoryModel';
import { QuotaChart } from './QuotaChart';
import type { QuotaPanelProps } from './QuotaForecastCard';
import { QuotaPanelHead } from './QuotaPanelHead';
import styles from './QuotaForecast.module.scss';

const STEP_MS = 30 * 60_000;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

const round = (value: number) => Math.round(value * 10) / 10;

export function QuotaDrainPanel({
  provider,
  samples,
  accounts,
  now,
  resolvedTheme,
  hours,
}: QuotaPanelProps & { hours: number }) {
  const { t, i18n } = useTranslation();
  const fromMs = now - hours * HOUR_MS;
  const drain = useMemo(
    () => drainSeries(weeklyReadings(samples, provider, accounts, now), fromMs, now, STEP_MS),
    [samples, provider, accounts, now, fromMs]
  );

  const locale = i18n.resolvedLanguage;
  const dayTime = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  const axis = new Intl.DateTimeFormat(
    locale,
    hours <= 24 ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }
  );
  const peak = Math.max(0, ...drain.map((point) => point.value ?? 0));

  return (
    <section className={styles.panel}>
      <QuotaPanelHead provider={provider} resolvedTheme={resolvedTheme} />
      <p className={styles.facts}>
        <span>{t('quota_management.history_peak', { value: round(peak) })}</span>
      </p>
      <QuotaChart
        label={`${getTypeLabel(t, provider)}: ${t('quota_management.history_tab_drain')}`}
        recorded={drain}
        fromMs={fromMs}
        toMs={now}
        nowMs={now}
        nowLabel={t('quota_management.history_now')}
        yMax={Math.max(5, Math.ceil(peak / 5) * 5)}
        color={providerLineColor(provider, resolvedTheme)}
        ticks={TICKS.map((share) => fromMs + share * (now - fromMs))}
        formatX={(tMs) => axis.format(tMs)}
        formatY={(value) => `${round(value)}%`}
        formatHover={(tMs, value) =>
          t('quota_management.history_hover_drain', {
            time: dayTime.format(tMs),
            value: round(value),
          })
        }
      />
    </section>
  );
}
