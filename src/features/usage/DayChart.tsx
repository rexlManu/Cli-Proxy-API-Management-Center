import { useState } from 'react';
import { cn } from 'cn';
import { formatCompactNumber } from '@/utils/format';

interface DayChartProps {
  /** One entry per day, oldest first. */
  days: { day: string; tokens: number }[];
  dayLabel: (day: string) => string;
  /** For a chart that is the main thing on its page. */
  tall?: boolean;
}

/** Tokens per day as bars. Pointing at or tapping a day shows its number. */
export function DayChart({ days, dayLabel, tall = false }: DayChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(1, ...days.map((day) => day.tokens));
  const shown = active === null ? undefined : days[active];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5 text-2xs text-fg-3 tabular-nums">
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <ol className={cn('flex border-y border-line', tall ? 'h-44' : 'h-24')}>
          {days.map(({ day, tokens }, index) => (
            <li
              key={day}
              onPointerEnter={() => setActive(index)}
              className="flex min-w-0 flex-1 items-end px-px hover:bg-surface-2"
            >
              <span className="sr-only">
                {dayLabel(day)}: {formatCompactNumber(tokens)}
              </span>
              <span
                className="w-full rounded-t-xs bg-brand"
                style={{ height: tokens ? `${Math.max(2, (tokens / peak) * 100)}%` : 0 }}
              />
            </li>
          ))}
        </ol>
        {shown && active !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full mb-1 flex -translate-x-1/2 gap-2 ay-float px-2 py-1 text-xs whitespace-nowrap"
            style={{
              left: `clamp(3.5rem, ${((active + 0.5) / days.length) * 100}%, calc(100% - 3.5rem))`,
            }}
          >
            <span className="text-fg-3">{dayLabel(shown.day)}</span>
            <span className="font-semibold text-fg-1">{formatCompactNumber(shown.tokens)}</span>
          </div>
        ) : null}
      </div>
      <div aria-hidden="true" className="flex flex-col justify-between">
        <span>{formatCompactNumber(peak)}</span>
        <span>0</span>
      </div>
      <div aria-hidden="true" className="flex justify-between">
        <span>{dayLabel(days[0].day)}</span>
        <span>{dayLabel(days[days.length - 1].day)}</span>
      </div>
    </div>
  );
}
