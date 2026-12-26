import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Progress, ProgressLabel } from '@/components/ayane/progress';

/** Used share, in percent, from which a limit needs attention. */
const HIGH_USAGE = 90;

interface QuotaBarProps {
  label: string;
  /** Used share in percent. `null` while it is unknown: an empty track and a dash. */
  used: number | null;
  /** Quiet text after the label, such as when the limit resets. Below the track if narrow. */
  detail?: ReactNode;
  className?: string;
}

/**
 * How much of a limit is used: a label, the percentage and an inset track. It stays neutral
 * and turns negative from 90%, so the only colour is the limit that needs attention.
 */
export function QuotaBar({ label, used, detail, className }: QuotaBarProps) {
  const isHigh = used !== null && used >= HIGH_USAGE;
  return (
    <Progress
      value={used === null ? 0 : Math.min(100, Math.max(0, used))}
      tone={isHigh ? 'negative' : 'neutral'}
      getAriaValueText={() => (used === null ? '–' : `${Math.round(used)}%`)}
      className={cn('@container/quota min-w-0', className)}
    >
      <ProgressLabel>{label}</ProgressLabel>
      {detail ? (
        <span className="min-w-0 truncate text-xs text-fg-3 @max-3xs/quota:order-1 @max-3xs/quota:w-full">
          {detail}
        </span>
      ) : null}
      <span
        data-high={isHigh || undefined}
        className="ml-auto text-xs font-medium text-fg-1 tabular-nums data-high:text-negative"
      >
        {used === null ? '–' : `${Math.round(used)}%`}
      </span>
    </Progress>
  );
}
