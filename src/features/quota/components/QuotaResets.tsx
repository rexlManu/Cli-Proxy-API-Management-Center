/** Manual resets of an account: a count with the next expiry, or every reset with its own. */

import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { resolveTimeZoneLabel } from '@/utils/time/timezone';
import type { QuotaResetItem } from '../view';
import { QuotaResetTime } from './QuotaLimitRow';

interface QuotaResetCountProps {
  label: string;
  count: number;
  /** When the next one expires, such as "in 3 days". */
  expires?: string | null;
  headed?: boolean;
}

export function QuotaResetCount({ label, count, expires, headed = false }: QuotaResetCountProps) {
  const { t } = useTranslation();
  return (
    <div data-slot="quota-reset-count" className="flex min-w-0 flex-col gap-0.5">
      <p className="flex items-baseline gap-3 text-sm">
        <span
          className={cn(
            'min-w-0 truncate text-xs font-medium text-fg-2',
            headed && '@4xl/quota:sr-only'
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            'ml-auto tabular-nums',
            headed && '@4xl/quota:ml-0',
            count > 0 ? 'font-semibold text-fg-1' : 'text-fg-3'
          )}
        >
          {count}
        </span>
      </p>
      {expires ? (
        <p className="truncate text-xs text-fg-3 tabular-nums">
          {t('quota_management.expires', { time: expires })}
        </p>
      ) : null}
    </div>
  );
}

export function QuotaResetList({
  title,
  items,
}: {
  title: (params: { timezone: string }) => string;
  items: readonly QuotaResetItem[];
}) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <div data-slot="quota-reset-list" className="flex flex-col gap-1 text-xs tabular-nums">
      <p className="font-medium text-fg-2">{title({ timezone: resolveTimeZoneLabel() })}</p>
      {items.map((item) => (
        <p
          key={item.id}
          // An unused reset is lost when it expires, so its last hour is a warning.
          data-soon={item.soon || undefined}
          className="flex flex-wrap justify-between gap-x-3 text-fg-3 data-soon:text-warn"
          title={item.soon ? t('quota_management.soonest_row_hint') : undefined}
        >
          <span className="min-w-0 wrap-anywhere">{item.label}</span>
          <span className="ml-auto whitespace-nowrap">
            {item.expires ? (
              <QuotaResetTime time={item.expires} soon={item.soon} />
            ) : (
              t('claude_reset.expiry_unknown')
            )}
          </span>
        </p>
      ))}
    </div>
  );
}
