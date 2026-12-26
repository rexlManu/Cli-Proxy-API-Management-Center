import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import rows from '@/components/providers/RowList.module.scss';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { getTypeLabel } from '@/features/authFiles/constants';
import { externalProxiesApi } from '@/services/api';
import type { ExternalProxy, ExternalSeat } from '@/services/api/externalProxies';
import { getErrorMessage } from '@/utils/helpers';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import styles from '../ExternalProxiesPage.module.scss';

const REFRESH_MS = 5 * 60_000;

interface ProxyRowProps {
  proxy: ExternalProxy;
  /** Changes when the user asks for fresh data. */
  refreshToken: number;
  nowMs: number;
  /** Labels of the API keys that may use this proxy. */
  usedBy: string[];
  /** A change of this proxy is being saved. */
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ProxyRow({
  proxy,
  refreshToken,
  nowMs,
  usedBy,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: ProxyRowProps) {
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
  const problem = proxy.disabled ? '' : error;

  return (
    <li
      data-row={proxy.id}
      className={proxy.disabled ? `${rows.row} ${rows.off}` : rows.row}
      aria-labelledby={titleId}
    >
      <div className={styles.proxyGrid}>
        <div className={styles.name}>
          <h2 className={rows.name}>
            <button id={titleId} type="button" onClick={onEdit}>
              {proxy.name}
            </button>
          </h2>
          <span className={`${rows.fact} ${rows.mono}`}>{new URL(proxy.base_url).host}</span>
        </div>
        <div className={`${rows.fact} ${styles.counts}`}>
          {seats && !proxy.disabled && (
            <span>{t('external_proxies.seat_count', { value: active.length })}</span>
          )}
          <span>{t('external_proxies.model_count', { value: proxy.models.length })}</span>
        </div>
        <div className={`${rows.fact} ${styles.usedBy}`}>
          {usedBy.length > 0 ? (
            t('external_proxies.used_by', { names: usedBy.join(', ') })
          ) : (
            <Link to="/api-keys">{t('external_proxies.unused')}</Link>
          )}
        </div>
        <div className={`${rows.actions} ${styles.actions}`}>
          <ToggleSwitch
            checked={!proxy.disabled}
            disabled={busy}
            ariaLabel={t('row_list.enable', { name: proxy.name })}
            onChange={onToggle}
          />
          <ActionMenu
            label={t('row_list.actions', { name: proxy.name })}
            items={[
              { label: t('common.edit'), onSelect: onEdit },
              { label: t('common.delete'), onSelect: onDelete, danger: true },
            ]}
          />
        </div>
      </div>

      {problem && (
        <p className={`${styles.note} ${rows.failed}`} role="alert">
          {t('external_proxies.seats_failed', { message: problem })}
        </p>
      )}
      {!proxy.disabled && !seats && !error && (
        <p className={styles.note}>{t('external_proxies.loading')}</p>
      )}
      {!proxy.disabled && seats?.length === 0 && (
        <p className={styles.note}>{t('external_proxies.no_seats')}</p>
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
              {(['weekly', '5h'] as const).map((window) => {
                const quota = seat.quota.find((entry) => entry.window === window);
                if (!quota) return <span key={window} className={styles.noQuota} />;
                return (
                  <span key={window} className={styles.quota}>
                    <span>
                      {t(`client_keys.window_${window}`)} <strong>{Math.round(quota.used)}%</strong>
                      <small>
                        {t('client_keys.resets', {
                          time: formatRelativeInstant(quota.reset_at * 1000, nowMs, i18n.language),
                        })}
                      </small>
                    </span>
                    <span
                      className={
                        quota.used >= 90 ? `${styles.meter} ${styles.meterHigh}` : styles.meter
                      }
                      aria-hidden="true"
                    >
                      <i style={{ transform: `scaleX(${Math.min(1, quota.used / 100)})` }} />
                    </span>
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
