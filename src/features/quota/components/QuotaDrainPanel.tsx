/** Drain rate of one provider's weekly quota: percent used per hour over time. */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import type { ResolvedTheme } from '@/types';
import { TYPE_COLORS } from '@/utils/quota';
import { HOUR_MS } from '@/utils/time/durations';
import {
  drainSeries,
  weeklyReadings,
  type AccountWeights,
  type QuotaHistorySample,
} from '../quotaHistoryModel';
import type { ForecastProvider } from './QuotaForecastCard';
import { QuotaHistoryChart } from './QuotaHistoryChart';
import styles from './QuotaDrainPanel.module.scss';

const STEP_MS = 30 * 60_000;
const DRAIN_HOURS = ['24', '168'] as const;

type QuotaDrainPanelProps = {
  provider: ForecastProvider;
  samples: readonly QuotaHistorySample[];
  accounts: AccountWeights;
  now: number;
  resolvedTheme: ResolvedTheme;
};

export function QuotaDrainPanel({
  provider,
  samples,
  accounts,
  now,
  resolvedTheme,
}: QuotaDrainPanelProps) {
  const { t, i18n } = useTranslation();
  const [hours, setHours] = useState<(typeof DRAIN_HOURS)[number]>('24');
  const fromMs = now - Number(hours) * HOUR_MS;
  const drain = useMemo(
    () => drainSeries(weeklyReadings(samples, provider, accounts, now), fromMs, now, STEP_MS),
    [samples, provider, accounts, now, fromMs]
  );

  const colorSet = TYPE_COLORS[provider];
  const color = (resolvedTheme === 'dark' && colorSet.dark ? colorSet.dark : colorSet.light).text;
  const locale = i18n.resolvedLanguage;
  const dayTime = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  const axis = new Intl.DateTimeFormat(
    locale,
    hours === '24' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }
  );
  const percent = (value: number) => `${Math.round(value * 10) / 10}`;
  const peak = Math.max(0, ...drain.map((p) => p.value ?? 0));

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h2>{t('quota_management.history_tab_drain')}</h2>
        <div className={styles.range}>
          <Select
            size="sm"
            value={hours}
            ariaLabel={t('quota_management.history_drain_range')}
            options={DRAIN_HOURS.map((value) => ({
              value,
              label: t(`quota_management.history_last_${value}`),
            }))}
            onChange={(value) => setHours(value === '168' ? '168' : '24')}
          />
        </div>
      </div>
      <QuotaHistoryChart
        label={t('quota_management.history_tab_drain')}
        history={drain}
        fromMs={fromMs}
        toMs={now}
        yMax={Math.max(5, Math.ceil(peak / 5) * 5)}
        color={color}
        formatY={(value) => percent(value)}
        formatX={(tMs) => axis.format(tMs)}
        formatHover={(point) =>
          t('quota_management.history_hover_drain', {
            time: dayTime.format(point.tMs),
            value: percent(point.value ?? 0),
          })
        }
      />
      <p className={styles.footnote}>
        {t('quota_management.history_peak', { value: percent(peak) })}
        {' · '}
        {t('quota_management.history_drain_note')}
      </p>
    </section>
  );
}
