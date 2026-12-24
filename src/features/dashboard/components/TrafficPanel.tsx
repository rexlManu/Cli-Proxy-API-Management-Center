import { useTranslation } from 'react-i18next';
import { formatCompactNumber, formatPercent } from '@/utils/format';
import type { ProviderTraffic, TrafficWindow } from '../types';
import { providerLabel, splitWindowMinutes, toneForSuccessRate } from '../utils';
import { ThroughputChart } from './ThroughputChart';
import styles from './TrafficPanel.module.scss';

/** 大数字：六位以内用千分位，再往上压缩，避免撑破排版 */
const formatHeadline = (value: number): string =>
  value < 100_000 ? value.toLocaleString() : formatCompactNumber(value);

interface TrafficPanelProps {
  traffic: TrafficWindow;
  providers: readonly ProviderTraffic[];
}

export function TrafficPanel({ traffic, providers }: TrafficPanelProps) {
  const { t } = useTranslation();

  if (traffic.buckets.length === 0) {
    return (
      <section className={styles.panel} aria-labelledby="dashboard-traffic">
        <h2 id="dashboard-traffic">{t('dashboard.traffic_unavailable')}</h2>
        <p className={styles.hint}>{t('dashboard.traffic_unavailable_hint')}</p>
      </section>
    );
  }

  const { hours, minutes } = splitWindowMinutes(traffic.windowMinutes);
  const window =
    hours === 0
      ? t('dashboard.window_m', { minutes })
      : minutes === 0
        ? t('dashboard.window_h', { hours })
        : t('dashboard.window_hm', { hours, minutes });

  return (
    <section className={styles.panel} aria-labelledby="dashboard-traffic">
      <h2 id="dashboard-traffic">{t('dashboard.requests_label', { window })}</h2>
      {traffic.successRate !== null && (
        <div className={styles.summary}>
          <p>
            <strong>{formatHeadline(traffic.total)}</strong> {t('dashboard.success_rate')}{' '}
            <b data-tone={toneForSuccessRate(traffic.successRate)}>
              {formatPercent(traffic.successRate)}
            </b>
          </p>
          {traffic.totalFailure > 0 && (
            <p className={styles.legend}>
              <span>
                <i aria-hidden="true" />
                {t('stats.success')} <b>{traffic.totalSuccess.toLocaleString()}</b>
              </span>
              <span>
                <i className={styles.failure} aria-hidden="true" />
                {t('stats.failure')} <b>{traffic.totalFailure.toLocaleString()}</b>
              </span>
            </p>
          )}
        </div>
      )}

      <ThroughputChart traffic={traffic} />

      {/* With one provider, the totals above already say it. */}
      {providers.length > 1 && (
        <ul className={styles.providers}>
          {providers.map((provider) => (
            <li key={provider.id}>
              {providerLabel(provider.id, t('dashboard.provider_unknown'))}{' '}
              <b>{provider.total.toLocaleString()}</b>
              {provider.failure > 0 && (
                <span>
                  <i className={styles.failure} aria-hidden="true" />
                  {t('stats.failure')} <b>{provider.failure.toLocaleString()}</b>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
