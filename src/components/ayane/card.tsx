import * as React from 'react';
import { cn } from 'cn';

/**
 * The sheet (.ay-panel). Panels, cards, tables, lists.
 *
 * - `lit`: the featured sheet of a page catches the brand light from its
 *   top-right corner. One or two per page, not every panel.
 * - `size="sm"`: dense, 7/8 of the padding (14px by default).
 * - Padding and the header gap come from the theme (`--pad-card`, `--gap-card`).
 * - Don't nest cards. Inside a sheet use rows, wells or hairlines.
 */
function Card({
  className,
  size = 'default',
  lit = false,
  ...props
}: React.ComponentProps<'section'> & {
  size?: 'default' | 'sm';
  lit?: boolean;
}) {
  return (
    <section
      data-slot="card"
      data-size={size}
      data-lit={lit || undefined}
      className={cn(
        'group/card flex flex-col gap-(--card-gap) ay-panel py-(--card-pad) text-sm text-fg-2 [--card-gap:calc(var(--spacing)*var(--gap-card,3))] [--card-pad:calc(var(--spacing)*var(--pad-card,4))] data-[size=sm]:[--card-pad:calc(var(--spacing)*var(--pad-card,4)*0.875)]',
        lit && 'lit-sheet',
        'has-data-[slot=card-footer]:pb-0',
        className
      )}
      {...props}
    />
  );
}

/** .ay-panel-head: a short title with meta on the right. */
function CardHeader({ className, ...props }: React.ComponentProps<'header'>) {
  return (
    <header
      data-slot="card-header"
      className={cn(
        'grid auto-rows-min items-baseline gap-x-3 gap-y-0.5 px-(--card-pad) has-data-[slot=card-action]:grid-cols-[1fr_auto]',
        className
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="card-title"
      className={cn('text-base font-semibold tracking-tight text-fg-1', className)}
      {...props}
    />
  );
}

/** Meta or a one-line description, in --text-3. */
function CardDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p data-slot="card-description" className={cn('text-xs text-fg-3', className)} {...props} />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        'col-start-2 row-span-2 row-start-1 flex items-center gap-2 self-center justify-self-end',
        className
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-(--card-pad)', className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<'footer'>) {
  return (
    <footer
      data-slot="card-footer"
      className={cn('flex items-center gap-2 border-t border-line px-(--card-pad) py-3', className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent };
