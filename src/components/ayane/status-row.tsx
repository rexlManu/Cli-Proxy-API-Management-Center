import * as React from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from 'cn';

export type StatusTone = 'positive' | 'negative' | 'warn' | 'brand' | 'neutral';

/** A stack of status rows: each its own card, 4px apart, no shared panel. */
function StatusFeed({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="status-feed" className={cn('flex flex-col gap-1', className)} {...props} />
  );
}

/**
 * One event as its own card: a 3px edge and a tint fading from the left in
 * its tone. Deploys, payments, checks, jobs: anything with an outcome.
 * Never place it inside a rounded panel; the edge would bend around the
 * panel's corners. Render as a link with `render={<a />}`.
 */
function StatusRow({
  tone = 'neutral',
  size = 'default',
  className,
  render,
  ...props
}: useRender.ComponentProps<'div'> & {
  tone?: StatusTone;
  /** `sm`: a 44px row for previews and dense side panels. */
  size?: 'default' | 'sm';
}) {
  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        className: cn(
          'group/status ay-wash relative flex min-h-16 items-center gap-4 rounded-sm py-3 pr-4 pl-5 shadow-row',
          '[background:linear-gradient(90deg,var(--tint),transparent_45%),var(--surface-1)]',
          'before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:rounded-l-sm before:bg-(--edge-color)',
          '[--edge-color:var(--line-3)] [--tint:transparent]',
          'data-[tone=positive]:[--edge-color:var(--positive)] data-[tone=positive]:[--tint:rgb(var(--positive-rgb)/0.13)]',
          'data-[tone=negative]:[--edge-color:var(--negative)] data-[tone=negative]:[--tint:rgb(var(--negative-rgb)/0.13)]',
          'data-[tone=warn]:[--edge-color:var(--warn)] data-[tone=warn]:[--tint:rgb(var(--warn-rgb)/0.1)]',
          'data-[tone=brand]:[--edge-color:var(--brand)] data-[tone=brand]:[--tint:var(--brand-a08)]',
          'max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-2',
          'data-[size=sm]:min-h-11 data-[size=sm]:gap-3 data-[size=sm]:py-2',
          className
        ),
      },
      props
    ),
    render,
    state: { slot: 'status-row', tone, size },
  });
}

/** The status word in its tone, with a line of meta under it. */
function StatusRowLabel({
  label,
  meta,
  className,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & {
  label: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div
      data-slot="status-row-label"
      className={cn('flex w-24 shrink-0 flex-col gap-0.5', className)}
      {...props}
    >
      <span className="text-sm font-semibold text-fg-2 group-data-[tone=brand]/status:text-brand-hi group-data-[tone=negative]/status:text-negative group-data-[tone=positive]/status:text-positive group-data-[tone=warn]/status:text-warn">
        {label}
      </span>
      {meta ? <span className="text-2xs text-fg-3 tabular-nums">{meta}</span> : null}
    </div>
  );
}

function StatusRowBody({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="status-row-body"
      className={cn('flex min-w-0 flex-1 items-center gap-3', className)}
      {...props}
    />
  );
}

/** Figures on the right: label above a tabular value. */
function StatusRowStat({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & { label: React.ReactNode }) {
  return (
    <div
      data-slot="status-row-stat"
      className={cn('flex flex-col items-end gap-0.5 text-right', className)}
      {...props}
    >
      <span className="text-2xs text-fg-3">{label}</span>
      <span className="text-sm font-semibold text-fg-1 tabular-nums">{children}</span>
    </div>
  );
}

function StatusRowAside({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="status-row-aside"
      className={cn(
        'ml-auto flex shrink-0 items-center gap-5 max-sm:ml-0 max-sm:basis-full max-sm:justify-between max-sm:border-t max-sm:border-line max-sm:pt-2',
        className
      )}
      {...props}
    />
  );
}

export { StatusFeed, StatusRow, StatusRowAside, StatusRowBody, StatusRowLabel, StatusRowStat };
