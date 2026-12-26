import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ayane/card';
import { Stat, StatGroup, StatLabel, StatValue } from '@/components/ayane/stat';
import { formatCompactNumber, formatPercent } from '@/utils/format';
import type { ProviderTraffic, TrafficWindow } from '../types';
import { formatWindowMinutes, providerLabel, toneForSuccessRate } from '../utils';
import { ThroughputChart } from './ThroughputChart';

/** 大数字：六位以内用千分位，再往上压缩，避免撑破排版 */
const formatHeadline = (value: number): string =>
  value < 100_000 ? value.toLocaleString() : formatCompactNumber(value);

const RATE_TONES = { good: '', idle: '', warning: 'text-warn', critical: 'text-negative' };

interface TrafficPanelProps {
  traffic: TrafficWindow;
  providers: readonly ProviderTraffic[];
}

export function TrafficPanel({ traffic, providers }: TrafficPanelProps) {
  const { t } = useTranslation();

  if (traffic.buckets.length === 0) {
    return (
      <Card aria-labelledby="dashboard-traffic">
        <CardHeader>
          <CardTitle id="dashboard-traffic">{t('dashboard.traffic_unavailable')}</CardTitle>
          <CardDescription>{t('dashboard.traffic_unavailable_hint')}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const window = formatWindowMinutes(t, traffic.windowMinutes);

  return (
    <Card lit aria-labelledby="dashboard-traffic" className="gap-2">
      <CardHeader>
        <CardTitle id="dashboard-traffic">{t('dashboard.requests_label', { window })}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {traffic.successRate !== null && (
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <StatGroup className="min-w-0 flex-1 *:flex-none">
              <Stat>
                <StatValue>{formatHeadline(traffic.total)}</StatValue>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t('dashboard.success_rate')}</StatLabel>
                <StatValue className={cn(RATE_TONES[toneForSuccessRate(traffic.successRate)])}>
                  {formatPercent(traffic.successRate)}
                </StatValue>
              </Stat>
            </StatGroup>
            {traffic.totalFailure > 0 && (
              <p className="flex gap-4 text-xs text-fg-3 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <i className="size-2 rounded-xs bg-brand" aria-hidden="true" />
                  {t('stats.success')} <b>{traffic.totalSuccess.toLocaleString()}</b>
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="size-2 rounded-xs bg-negative" aria-hidden="true" />
                  {t('stats.failure')} <b>{traffic.totalFailure.toLocaleString()}</b>
                </span>
              </p>
            )}
          </div>
        )}

        <ThroughputChart traffic={traffic} />

        {/* With one provider, the totals above already say it. */}
        {providers.length > 1 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-fg-3 tabular-nums">
            {providers.map((provider) => (
              <li key={provider.id} className="flex items-center gap-1.5">
                {providerLabel(provider.id, t('dashboard.provider_unknown'))}{' '}
                <b className="text-fg-1">{provider.total.toLocaleString()}</b>
                {provider.failure > 0 && (
                  <span className="text-negative">
                    {t('stats.failure')} <b>{provider.failure.toLocaleString()}</b>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
