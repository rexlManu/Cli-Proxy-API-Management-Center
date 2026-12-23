import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { getTypeLabel } from '@/features/authFiles/constants';
import { externalProxiesApi } from '@/services/api';
import type { ExternalProxy, ExternalSeat } from '@/services/api/externalProxies';
import { getErrorMessage } from '@/utils/helpers';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import styles from '../ExternalProxiesPage.module.scss';

const REFRESH_MS = 5 * 60_000;

interface ProxyCardProps {
  proxy: ExternalProxy;
  /** Changes when the user asks for fresh data. */
  refreshToken: number;
  nowMs: number;
  /** Labels of the API keys that may use this proxy. */
  usedBy: string[];
  onEdit: () => void;
  onDelete: () => void;
}

export function ProxyCard({
  proxy,
  refreshToken,
  nowMs,
  usedBy,
  onEdit,
  onDelete,
}: ProxyCardProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const [seats, setSeats] = useState<ExternalSeat[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(
    async (isCurrent: () => boolean) => {
      try {
        const next = await externalProxiesApi.seats(proxy.id);
        if (!isCurrent()) return;
        setSeats(next);
        setError('');
      } catch (cause: unknown) {
        if (isCurrent()) setError(getErrorMessage(cause));
      }
    },
    [proxy.id]
  );

  useEffect(() => {
    if (proxy.disabled) return;
    let current = true;
    void load(() => current);
    const timer = setInterval(() => void load(() => current), REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [load, proxy.disabled, proxy.base_url, refreshToken]);

  const active = (seats ?? []).filter((seat) => !seat.disabled);
  const facts = [
    new URL(proxy.base_url).host,
    proxy.disabled ? t('external_proxies.off') : '',
    seats ? t('external_proxies.seat_count', { value: active.length }) : '',
    t('external_proxies.model_count', { value: proxy.models.length }),
  ].filter(Boolean);

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.cardHead}>
        <div className={styles.cardTitle}>
          <h2 id={titleId}>{proxy.name}</h2>
          <p>
            {facts.map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
          </p>
          <p className={usedBy.length === 0 ? styles.unused : undefined}>
            {usedBy.length === 0
              ? t('external_proxies.unused')
              : t('external_proxies.used_by', { names: usedBy.join(', ') })}
          </p>
        </div>
        <div className={styles.cardActions}>
          <Button variant="ghost" size="sm" onClick={onDelete}>
            {t('common.delete')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onEdit}>
            {t('common.edit')}
          </Button>
        </div>
      </header>

      {error && (
        <p className={styles.cardError} role="alert">
          {t('external_proxies.seats_failed', { message: error })}
        </p>
      )}
      {!proxy.disabled && !seats && !error && (
        <p className={styles.quiet}>{t('external_proxies.loading')}</p>
      )}
      {!proxy.disabled && seats?.length === 0 && (
        <p className={styles.quiet}>{t('external_proxies.no_seats')}</p>
      )}
      {!proxy.disabled && seats && seats.length > 0 && (
        <ul className={styles.seats}>
          {[...active, ...seats.filter((seat) => seat.disabled)].map((seat) => (
            <li key={seat.id} className={seat.disabled ? styles.seatOff : undefined}>
              <span className={styles.seatName}>
                <span>{seat.name}</span>
                <small>
                  {[
                    getTypeLabel(t, seat.provider),
                    seat.plan,
                    seat.disabled ? t('external_proxies.off') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
              {(['5h', 'weekly'] as const).map((window) => {
                const quota = seat.quota.find((entry) => entry.window === window);
                if (!quota) return <span key={window} className={styles.noQuota} />;
                return (
                  <span key={window} className={styles.quota}>
                    <span>
                      {t(`client_keys.window_${window}`)} <strong>{Math.round(quota.used)}%</strong>
                    </span>
                    <span
                      className={
                        quota.used >= 90 ? `${styles.meter} ${styles.meterHigh}` : styles.meter
                      }
                      aria-hidden="true"
                    >
                      <i style={{ width: `${Math.min(100, quota.used)}%` }} />
                    </span>
                    <small>
                      {t('client_keys.resets', {
                        time: formatRelativeInstant(quota.reset_at * 1000, nowMs, i18n.language),
                      })}
                    </small>
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
