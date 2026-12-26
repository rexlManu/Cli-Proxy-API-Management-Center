import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { List } from '@/components/ayane/list-row';
import { Skeleton } from '@/components/ayane/skeleton';
import { groupUsage } from '@/features/usage/model';
import type { ExternalSeat } from '@/services/api/externalProxies';
import type { ExternalSource } from '../useExternalSources';
import { SeatRow } from './SeatRow';

const NOTHING_USED = { requests: 0, failed: 0, input: 0, cached: 0, output: 0, tokens: 0 };
const showAll = () => true;
const sameName = (name: string) => name;

interface SeatListProps {
  source: ExternalSource;
  nowMs: number;
  /** Leaves out seats the page does not want. */
  filter?: (seat: ExternalSeat) => boolean;
  displayName?: (name: string) => string;
}

/** The accounts of one external proxy, those in use first. */
export function SeatList({
  source: { seats, usage, error },
  nowMs,
  filter = showAll,
  displayName = sameName,
}: SeatListProps) {
  const { t } = useTranslation();
  const usageBySeat = useMemo(
    () => usage && new Map(groupUsage(usage, (row) => row.auth).map((group) => [group.id, group])),
    [usage]
  );
  const shown = seats?.filter(filter).sort((a, b) => Number(a.disabled) - Number(b.disabled));

  return (
    <div className="@container">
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
      {shown && shown.length > 0 ? (
        <List>
          {shown.map((seat) => (
            <SeatRow
              key={seat.id}
              seat={seat}
              name={displayName(seat.name)}
              usage={usageBySeat ? (usageBySeat.get(seat.account) ?? NOTHING_USED) : undefined}
              nowMs={nowMs}
            />
          ))}
        </List>
      ) : null}
    </div>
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
