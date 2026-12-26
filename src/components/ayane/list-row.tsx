import * as React from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from 'cn';

import type { CategoryColor } from '@/components/ayane/tag';

/** Rows inside a sheet, separated by hairlines. */
function List({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="list"
      role="list"
      className={cn('flex flex-col divide-y divide-line', className)}
      {...props}
    />
  );
}

/**
 * A 44px row inside a sheet: portrait, name, value on the right.
 * `tint` adds a faint left-to-right wash of a category colour (≤ 0.06).
 * `current` marks the reader's own row, the one brand-marked row in a list.
 * `size="lg"`: two lines (a name over detail), at least 56px.
 * Render as a link with `render={<a />}`: the list item then wraps the
 * link, so it keeps its link role.
 */
function ListRow({
  tint,
  current = false,
  size = 'default',
  className,
  style,
  render,
  ...props
}: useRender.ComponentProps<'div'> & {
  tint?: CategoryColor;
  current?: boolean;
  size?: 'default' | 'lg';
}) {
  const row = useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        role: render ? undefined : 'listitem',
        'aria-current': current || undefined,
        className: cn(
          'ay-wash relative flex h-11 min-w-0 items-center gap-3 px-4 pointer-coarse:h-12',
          'data-[size=lg]:h-auto data-[size=lg]:min-h-14 data-[size=lg]:py-2 data-[size=lg]:pointer-coarse:h-auto',
          'data-current:bg-brand-a08 data-current:before:absolute data-current:before:inset-y-0 data-current:before:left-0 data-current:before:w-0.5 data-current:before:bg-brand-hi data-current:[&_[data-slot=list-row-position]]:text-brand-hi',
          tint !== undefined &&
            '[background:linear-gradient(90deg,color-mix(in_oklab,var(--row-tint)_6%,transparent),transparent_60%)]',
          className
        ),
        style: {
          ...(tint !== undefined
            ? ({ '--row-tint': `var(--cat-${tint})` } as React.CSSProperties)
            : null),
          ...style,
        },
      },
      props
    ),
    render,
    state: { slot: 'list-row', size, current },
  });

  return render ? <div role="listitem">{row}</div> : row;
}

/** Position in a ranked list: quiet, tabular, right-aligned. */
function ListRowPosition({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="list-row-position"
      className={cn('w-5 shrink-0 text-right text-xs text-fg-4 tabular-nums', className)}
      {...props}
    />
  );
}

/** 30px portrait. Shows the image, or the first letter of `name`. Decorative: show the name next to it. */
function Portrait({
  src,
  name,
  size = 30,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & {
  src?: string;
  name: string;
  size?: number;
}) {
  return (
    <span
      data-slot="portrait"
      aria-hidden
      className={cn(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-sm bg-surface-3 font-semibold text-fg-2 shadow-portrait',
        className
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.4),
        ...style,
      }}
      {...props}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

/** Name in --text-1 600, then an optional secondary detail in --text-3. */
function ListRowTitle({
  secondary,
  className,
  children,
  ...props
}: React.ComponentProps<'span'> & { secondary?: React.ReactNode }) {
  return (
    <span
      data-slot="list-row-title"
      className={cn('flex min-w-0 items-baseline gap-1.5', className)}
      {...props}
    >
      <span className="truncate font-semibold text-fg-1">{children}</span>
      {secondary ? <span className="shrink-0 truncate text-fg-3">{secondary}</span> : null}
    </span>
  );
}

/** Secondary details between the title and the value. Hidden on narrow screens. */
function ListRowMeta({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="list-row-meta"
      className={cn('hidden shrink-0 text-fg-3 sm:inline-flex sm:items-center', className)}
      {...props}
    />
  );
}

/** The value, right-aligned and tabular. */
function ListRowValue({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="list-row-value"
      className={cn('ml-auto shrink-0 text-right font-medium text-fg-1 tabular-nums', className)}
      {...props}
    />
  );
}

export { List, ListRow, ListRowMeta, ListRowPosition, ListRowTitle, ListRowValue, Portrait };
