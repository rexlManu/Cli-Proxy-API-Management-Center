import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/**
 * A row with a 3px edge in its tone. `warn` for the rare warning,
 * `negative` and `positive` only when it is bad or good for the reader.
 * An icon takes the first column, AlertAction the last, so a long title
 * wraps before it instead of running under it.
 */
const alertVariants = cva(
  [
    'group/alert relative grid w-full grid-cols-[1fr] items-start gap-x-2.5 gap-y-0.5 ay-row rounded-sm py-3 pr-4 pl-5 text-left text-sm',
    'before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:rounded-l-sm before:bg-(--alert-edge)',
    'has-data-[slot=alert-action]:grid-cols-[1fr_auto] has-data-[slot=alert-action]:pr-3 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:has-data-[slot=alert-action]:grid-cols-[auto_1fr_auto]',
    '*:[svg]:mt-px *:[svg]:size-4 *:[svg]:text-(--alert-edge) has-data-[slot=alert-description]:*:[svg]:row-span-2',
  ],
  {
    variants: {
      variant: {
        default: '[--alert-edge:var(--line-3)] *:[svg]:text-fg-3',
        brand: '[--alert-edge:var(--brand)]',
        warn: '[--alert-edge:var(--warn)]',
        negative: '[--alert-edge:var(--negative)]',
        positive: '[--alert-edge:var(--positive)]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('font-semibold text-fg-1 group-has-[>svg]/alert:col-start-2', className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'text-sm text-fg-3 group-has-[>svg]/alert:col-start-2 [&_a]:text-brand-hi [&_a]:underline-offset-3 [&_a]:hover:underline',
        className
      )}
      {...props}
    />
  );
}

/** Buttons at the end of the row (an action, a dismiss), centred on its height. */
function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        'col-start-[-2] row-start-1 flex items-center gap-1 self-center group-has-data-[slot=alert-description]/alert:row-end-3',
        className
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants };
