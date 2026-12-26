/** One limit, the same for every provider: its name, what is left, a bar and the reset time. */

import { cn } from 'cn';
import { useTranslation } from 'react-i18next';
import type { ResetDisplay } from '@/utils/quota';
import { isNearlyUsedUp, type QuotaLimit } from '../view';
import { QuotaMeter } from './QuotaMeter';

/** Never rounds a small rest to "0%". */
const formatLeft = (percent: number | null): string => {
  if (percent === null) return '–';
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`;
};

/** "in 2 hours · 12/24, 19:30": the wait first, then the time. */
export function QuotaResetTime({ time, soon = false }: { time: ResetDisplay; soon?: boolean }) {
  return (
    <>
      {time.relative ? (
        <>
          <span
            data-soon={soon || undefined}
            className="text-fg-2 data-soon:font-semibold data-soon:text-fg-1"
          >
            {time.relative}
          </span>
          {' · '}
        </>
      ) : null}
      {time.absolute}
    </>
  );
}

interface QuotaLimitRowProps {
  limit: QuotaLimit;
  /** Replaces the name of the limit, where its group has no heading of its own. */
  label?: string;
  /** Leaves out reset times and amounts. */
  glance?: boolean;
  /** Below a column heading: on wide lists the name goes and the bar takes its place. */
  headed?: boolean;
}

export function QuotaLimitRow({
  limit,
  label = limit.label,
  glance = false,
  headed = false,
}: QuotaLimitRowProps) {
  const { t } = useTranslation();
  const { percent, value, meter = true, reset, resetNote, soon, amount } = limit;
  const shownValue = value ?? (percent === null && !meter ? null : formatLeft(percent));
  return (
    <div
      data-slot="quota-limit"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-3 gap-y-1.5"
      title={soon ? t('quota_management.soonest_row_hint') : undefined}
    >
      <span
        className={cn(
          'flex min-w-0 items-baseline gap-2 text-xs font-medium text-fg-2',
          headed && '@4xl/quota:hidden'
        )}
      >
        <span className="truncate" title={limit.hint ?? label}>
          {label}
        </span>
        {limit.state ? <span className="shrink-0 text-fg-1">{limit.state}</span> : null}
      </span>
      {shownValue === null ? null : (
        <span
          data-slot="quota-value"
          data-low={isNearlyUsedUp(percent) || undefined}
          className={cn(
            'text-right text-sm font-semibold text-fg-1 tabular-nums data-low:text-negative',
            headed && meter && '@4xl/quota:order-1 @4xl/quota:min-w-9'
          )}
        >
          {shownValue}
        </span>
      )}
      {meter ? (
        <QuotaMeter
          percent={percent}
          label={label}
          className={cn('col-span-2', headed && '@4xl/quota:col-span-1')}
        />
      ) : null}
      {!glance && (reset || resetNote) ? (
        <p
          data-slot="quota-reset"
          className="order-2 col-span-2 truncate text-xs text-fg-3 tabular-nums"
          title={reset?.absolute}
        >
          {reset ? <QuotaResetTime time={reset} soon={soon} /> : resetNote}
        </p>
      ) : null}
      {!glance && amount ? (
        <p
          data-slot="quota-amount"
          className="order-2 col-span-2 text-xs wrap-anywhere text-fg-3 tabular-nums"
        >
          {amount}
        </p>
      ) : null}
    </div>
  );
}
