/**
 * Bar that shows how much of a limit is left. The fill is scaled, not resized, so a refresh
 * moves it from the previous value to the new one without layout work. An unknown value
 * draws the empty track only.
 */

import type { QuotaClassMap } from '../types';

/** Below these a limit counts as low, then as nearly used up. Only those get a status colour. */
const LOW_PERCENT = 30;
const CRITICAL_PERCENT = 10;

export interface QuotaMeterProps {
  percent: number | null;
  classes: QuotaClassMap;
  label: string;
}

export function QuotaMeter({ percent, classes, label }: QuotaMeterProps) {
  if (percent === null) return <div className={classes.quotaBar} />;

  const left = Math.min(100, Math.max(0, percent));
  const fillClass =
    left >= LOW_PERCENT
      ? classes.quotaBarFillHigh
      : left >= CRITICAL_PERCENT
        ? classes.quotaBarFillMedium
        : classes.quotaBarFillLow;

  return (
    <div
      className={classes.quotaBar}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Number(left.toFixed(1))}
    >
      <div
        className={`${classes.quotaBarFill} ${fillClass}`}
        style={{
          transform: `scaleX(${Number((left / 100).toFixed(4))})`,
          transformOrigin: 'left center',
        }}
      />
    </div>
  );
}
