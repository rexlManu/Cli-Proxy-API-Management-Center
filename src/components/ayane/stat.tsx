import * as React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from 'cn';

/**
 * Stat / figure: a label (fg-3) above the figure (.ay-fig), a unit after
 * it, then a description row with the change and what it is measured
 * against. A sparkline may sit beside or under it.
 *
 *   <Stat>
 *     <StatLabel>Trial conversion</StatLabel>
 *     <StatValue>3.8<StatUnit>%</StatUnit></StatValue>
 *     <StatDescription>
 *       <StatDelta value={0.4} suffix=" pp" /> vs last month
 *     </StatDescription>
 *   </Stat>
 *
 * `size`: `sm` is the compact stat (20px figure) for KPI cards and side
 * panels, `lg` the hero figure (48px). Put several in a `StatGroup`.
 */
function Stat({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<'div'> & { size?: 'sm' | 'default' | 'lg' }) {
  return (
    <div
      data-slot="stat"
      data-size={size}
      className={cn(
        'group/stat flex min-w-0 flex-col gap-1.5 data-[size=lg]:gap-2 data-[size=sm]:gap-1',
        className
      )}
      {...props}
    />
  );
}

/**
 * A row of stats split by hairlines. Wraps on narrow screens; each line
 * starts flush, without a divider.
 */
function StatGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="stat-group"
      className={cn(
        // The group sits 20px left so each line's first divider falls outside
        // and is clipped; its content lands flush with the parent's.
        '-ml-5 flex flex-wrap gap-y-5 overflow-x-clip *:-ml-px *:min-w-0 *:flex-1 *:basis-36 *:border-l *:border-line *:pr-3 *:pl-5',
        className
      )}
      {...props}
    />
  );
}

function StatLabel({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="stat-label"
      className={cn('truncate text-xs font-medium text-fg-3', className)}
      {...props}
    />
  );
}

const figureSize = {
  sm: 'text-xl',
  default: 'text-3xl',
  lg: 'text-5xl',
} as const;

/** The figure. Takes its size from the Stat; `size` overrides it. */
function StatValue({
  className,
  size,
  ...props
}: React.ComponentProps<'div'> & { size?: keyof typeof figureSize }) {
  return (
    <div
      data-slot="stat-value"
      className={cn(
        'flex items-baseline ay-fig',
        size
          ? figureSize[size]
          : 'text-3xl group-data-[size=lg]/stat:text-5xl group-data-[size=sm]/stat:text-xl',
        className
      )}
      {...props}
    />
  );
}

function StatUnit({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="stat-unit"
      // leading-none: a unit never makes the figure's line taller.
      className={cn('ay-unit leading-none', className)}
      {...props}
    />
  );
}

/** The line under the figure: the change, then quiet context ("vs last month"). */
function StatDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="stat-description"
      className={cn(
        'flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs text-fg-4',
        className
      )}
      {...props}
    />
  );
}

const deltaFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

/**
 * A change, good or bad *for the reader*. The arrow follows the sign; the
 * colour follows the meaning: positive unless `invert` (errors, response
 * time, churn: less is better). Zero is neutral. Text and arrow only, no fill.
 */
function StatDelta({
  className,
  value,
  invert = false,
  format = (v) => deltaFormat.format(v).replace('-', '−'),
  suffix,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & {
  value: number;
  invert?: boolean;
  format?: (value: number) => string;
  suffix?: React.ReactNode;
}) {
  const good = invert ? value < 0 : value > 0;
  const tone = value === 0 ? 'neutral' : good ? 'positive' : 'negative';
  const Arrow = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;

  return (
    <span
      data-slot="stat-delta"
      data-tone={tone}
      className={cn(
        'inline-flex items-baseline gap-0.5 text-xs font-medium whitespace-nowrap tabular-nums data-[tone=negative]:text-negative data-[tone=neutral]:text-fg-3 data-[tone=positive]:text-positive',
        className
      )}
      {...props}
    >
      <Arrow aria-hidden strokeWidth={2.25} className="size-[1.1em] shrink-0 self-center" />
      {format(value)}
      {suffix}
    </span>
  );
}

export { Stat, StatGroup, StatLabel, StatValue, StatUnit, StatDescription, StatDelta };
