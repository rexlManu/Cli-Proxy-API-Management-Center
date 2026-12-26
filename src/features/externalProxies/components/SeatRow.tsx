import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { getTypeLabel } from '@/features/authFiles/constants';
import { QuotaLimitRow } from '@/features/quota/components/QuotaLimitRow';
import { percentLeft } from '@/features/quota/view';
import type { UsageTotals } from '@/features/usage/model';
import type { ExternalSeat } from '@/services/api/externalProxies';
import { formatCompactNumber } from '@/utils/format';
import { buildResetDisplay } from '@/utils/quota';

const WINDOWS = ['5h', 'weekly'] as const;

interface SeatRowProps {
  seat: ExternalSeat;
  name: string;
  /** Our own use of the seat. Undefined when its server does not record it. */
  usage?: UsageTotals;
  nowMs: number;
}

/** One account of another server: what is left of its limits, and how much of it we used. */
export function SeatRow({ seat, name, usage, nowMs }: SeatRowProps) {
  const { t, i18n } = useTranslation();
  return (
    <div
      role="listitem"
      data-off={seat.disabled || undefined}
      className="grid grid-cols-2 items-center gap-x-6 gap-y-3 px-4 py-3 data-off:opacity-60 @3xl:grid-cols-[minmax(0,15rem)_repeat(2,minmax(0,1fr))_7rem]"
    >
      <div className="flex min-w-0 items-center gap-2.5 @max-3xl:col-span-2">
        <ProviderLogo provider={seat.provider} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-semibold text-fg-1" title={name}>
            {name}
          </span>
          <span className="truncate text-xs text-fg-3">
            {[getTypeLabel(t, seat.provider), seat.plan].filter(Boolean).join(' · ')}
          </span>
        </div>
        {seat.disabled ? <Badge>{t('external_proxies.off')}</Badge> : null}
      </div>
      {WINDOWS.map((window) => {
        const quota = seat.quota.find((entry) => entry.window === window);
        // Keeps the columns in line where a provider has no such limit.
        if (!quota) return <span key={window} className="@max-3xl:hidden" />;
        return (
          <QuotaLimitRow
            key={window}
            limit={{
              id: window,
              label: t(`client_keys.window_${window}`),
              percent: percentLeft(quota.used),
              reset: buildResetDisplay(null, quota.reset_at * 1000, nowMs, i18n.language),
            }}
          />
        );
      })}
      {usage ? (
        <div className="flex flex-col text-xs text-fg-3 tabular-nums @max-3xl:col-span-2 @3xl:text-right">
          <span>
            <span className="text-sm font-semibold text-fg-1">
              {formatCompactNumber(usage.tokens)}
            </span>{' '}
            {t('client_keys.tokens')}
          </span>
          <span>{t('usage.request_count', { value: formatCompactNumber(usage.requests) })}</span>
        </div>
      ) : null}
    </div>
  );
}
