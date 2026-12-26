import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { QuotaBar } from '@/components/ui/QuotaBar';
import { getTypeLabel } from '@/features/authFiles/constants';
import type { ExternalSeat } from '@/services/api/externalProxies';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';

const WINDOWS = ['weekly', '5h'] as const;

/** One account of another server with its weekly and 5-hour limits. */
export function SeatRow({ seat, nowMs }: { seat: ExternalSeat; nowMs: number }) {
  const { t, i18n } = useTranslation();
  return (
    <div
      role="listitem"
      className="grid grid-cols-2 items-center gap-x-6 gap-y-2.5 px-4 py-2.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]"
    >
      <div className="flex min-w-0 items-center gap-2.5 max-md:col-span-2">
        <ProviderLogo provider={seat.provider} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-semibold text-fg-1" title={seat.name}>
            {seat.name}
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
        if (!quota) return <span key={window} className="max-md:hidden" />;
        return (
          <QuotaBar
            key={window}
            label={t(`client_keys.window_${window}`)}
            used={quota.used}
            detail={t('client_keys.resets', {
              time: formatRelativeInstant(quota.reset_at * 1000, nowMs, i18n.language),
            })}
          />
        );
      })}
    </div>
  );
}
