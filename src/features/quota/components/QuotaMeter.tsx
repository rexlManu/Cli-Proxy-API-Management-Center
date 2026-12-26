import { cn } from 'cn';
import { isNearlyUsedUp } from '../view';

interface QuotaMeterProps {
  /** What is left. An unknown value draws the empty track only. */
  percent: number | null;
  label: string;
  className?: string;
}

/** How much of a limit is left: a flat fill on an inset track. */
export function QuotaMeter({ percent, label, className }: QuotaMeterProps) {
  const track = cn('h-1.5 min-w-0 overflow-hidden rounded-xs ay-inset', className);
  if (percent === null) return <div className={track} />;

  const left = Math.min(100, Math.max(0, percent));
  return (
    <div
      className={track}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Number(left.toFixed(1))}
    >
      <div
        data-low={isNearlyUsedUp(left) || undefined}
        className="h-full rounded-xs bg-fg-3 transition-[width] duration-(--t-slow) ease-ui data-low:bg-negative"
        style={{ width: `${Number(left.toFixed(2))}%` }}
      />
    </div>
  );
}
