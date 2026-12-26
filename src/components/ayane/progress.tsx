import { Progress as ProgressPrimitive } from '@base-ui/react/progress';
import { cn } from 'cn';

import { categoryColor, type CategoryColor } from '@/components/ayane/tag';

type ProgressTone = 'brand' | 'positive' | 'negative' | 'gold' | 'neutral';

/** One part of a stacked bar: its share of the track (0–100) and a category colour. */
type ProgressSegment = { label: string; value: number; color: CategoryColor };

/**
 * An inset track and a filled bar. Brand for progress through a task;
 * `tone` gives a measured value its meaning (gold for a goal within
 * reach, positive or negative for ahead or behind). `value={null}` is an
 * unknown wait: a short bar slides across the track.
 * `segments` stacks several parts in one track (storage by kind, seats by
 * team); pass their total as `value` so screen readers hear it.
 */
function Progress({
  className,
  children,
  value,
  tone = 'brand',
  segments,
  ...props
}: ProgressPrimitive.Root.Props & {
  tone?: ProgressTone;
  segments?: ProgressSegment[];
}) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      data-tone={tone}
      className={cn('group/progress flex flex-wrap items-baseline gap-x-3 gap-y-1.5', className)}
      {...props}
    >
      {children}
      <ProgressTrack className={cn(segments && 'gap-px')}>
        {segments ? (
          segments.map((segment) => (
            <div
              key={segment.label}
              data-slot="progress-segment"
              className="h-full first:rounded-l-xs last:rounded-r-xs"
              style={{
                width: `${segment.value}%`,
                background: categoryColor(segment.color),
              }}
            />
          ))
        ) : (
          <ProgressIndicator />
        )}
      </ProgressTrack>
    </ProgressPrimitive.Root>
  );
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      className={cn(
        'relative flex h-1.5 w-full items-center overflow-hidden rounded-xs ay-inset',
        className
      )}
      data-slot="progress-track"
      {...props}
    />
  );
}

function ProgressIndicator({ className, ...props }: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn(
        'h-full rounded-xs bg-brand transition-[width] duration-(--t-slow) ease-ui',
        'data-indeterminate:w-1/3 data-indeterminate:ay-indeterminate',
        'group-data-[tone=gold]/progress:bg-gold group-data-[tone=negative]/progress:bg-negative group-data-[tone=neutral]/progress:bg-fg-3 group-data-[tone=positive]/progress:bg-positive',
        className
      )}
      {...props}
    />
  );
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn('text-xs font-medium text-fg-2', className)}
      data-slot="progress-label"
      {...props}
    />
  );
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn('ml-auto text-xs text-fg-3 tabular-nums', className)}
      data-slot="progress-value"
      {...props}
    />
  );
}

export { Progress, ProgressTrack, ProgressIndicator, ProgressLabel, ProgressValue };
