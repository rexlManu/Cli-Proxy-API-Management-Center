import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { Badge } from '@/components/ayane/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ayane/card';
import { List } from '@/components/ayane/list-row';
import { Skeleton } from '@/components/ayane/skeleton';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { externalProxiesApi } from '@/services/api';
import type { ExternalProxy, ExternalSeat } from '@/services/api/externalProxies';
import { getErrorMessage } from '@/utils/helpers';
import { SeatRow } from './SeatRow';

const REFRESH_MS = 5 * 60_000;

interface ProxyCardProps {
  proxy: ExternalProxy;
  /** Changes when the user asks for fresh data. */
  refreshToken: number;
  nowMs: number;
  /** Labels of the API keys that may use this proxy. */
  usedBy: string[];
  /** A change of a proxy is being saved. */
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One other server: what it offers, who may use it, and how much of each seat is used. */
export function ProxyCard({
  proxy,
  refreshToken,
  nowMs,
  usedBy,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: ProxyCardProps) {
  const { t } = useTranslation();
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
  const off = (seats ?? []).filter((seat) => seat.disabled);

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3">
        <CardTitle className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onEdit} className="truncate hover:text-brand-hi">
            {proxy.name}
          </button>
          {proxy.disabled ? <Badge>{t('external_proxies.off')}</Badge> : null}
        </CardTitle>
        <CardDescription className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
          <span className="font-mono">{new URL(proxy.base_url).host}</span>
          {seats && !proxy.disabled ? (
            <span>{t('external_proxies.seat_count', { value: active.length })}</span>
          ) : null}
          <span>{t('external_proxies.model_count', { value: proxy.models.length })}</span>
          {usedBy.length > 0 ? (
            <span className="wrap-anywhere">
              {t('external_proxies.used_by', { names: usedBy.join(', ') })}
            </span>
          ) : (
            <Link
              to="/api-keys"
              className="text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-1.5"
            >
              {t('external_proxies.unused')}
            </Link>
          )}
        </CardDescription>
        <CardAction>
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
              { label: t('common.delete'), onSelect: onDelete, danger: true, separated: true },
            ]}
          />
        </CardAction>
      </CardHeader>

      {proxy.disabled ? null : (
        <CardContent className="border-t border-line px-0">
          {error ? (
            <div className="p-4">
              <Alert variant="negative">
                <AlertTitle className="min-w-0 wrap-anywhere">
                  {t('external_proxies.seats_failed', { message: error })}
                </AlertTitle>
              </Alert>
            </div>
          ) : null}
          {!seats && !error ? <SeatsLoading /> : null}
          {seats?.length === 0 ? (
            <p className="p-4 text-fg-3">{t('external_proxies.no_seats')}</p>
          ) : null}
          {seats && seats.length > 0 ? (
            <List>
              {[...active, ...off].map((seat) => (
                <SeatRow key={seat.id} seat={seat} nowMs={nowMs} />
              ))}
            </List>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}

/** Reading the seats of another server takes a while, so it also says what it waits for. */
function SeatsLoading() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 p-4">
      <p role="status" className="text-xs text-fg-3">
        {t('external_proxies.loading')}
      </p>
      <Skeleton className="h-8" />
      <Skeleton className="h-8" />
      <Skeleton className="h-8" />
    </div>
  );
}
