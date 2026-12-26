import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/**
 * .ay-badge. Colour carries meaning: brand = the product, positive/negative = good
 * or bad for the reader, warn = needs attention, gold = money and the top
 * result. Everything else is neutral.
 *
 * - `size="sm"`: a 16px count, e.g. unread items on an icon button.
 * - A `data-icon` child (`inline-start` / `inline-end`) trims the padding
 *   on its side; `<BadgeDot />` is a small dot in the badge's colour.
 * - `render={<a href="…" />}` makes it a link with a hover wash.
 */
const badgeVariants = cva(
  [
    'group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm font-medium whitespace-nowrap tabular-nums',
    'has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 [&>svg]:pointer-events-none',
    '[a&]:ay-wash [a&]:outline-offset-2 [a&]:transition-colors [a&]:duration-(--t-base) [a&]:focus-visible:outline-2 [a&]:focus-visible:outline-focus',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface-3 text-fg-2 [a&]:hover:text-fg-1',
        brand: 'bg-brand-a16 text-brand-hi',
        positive: 'bg-[rgb(var(--positive-rgb)/0.14)] text-positive',
        negative: 'bg-[rgb(var(--negative-rgb)/0.14)] text-negative',
        warn: 'bg-[rgb(var(--warn-rgb)/0.14)] text-warn',
        gold: 'bg-[rgb(var(--gold-rgb)/0.14)] text-gold',
        /** Solid brand, for counts that must be seen (unread, pending). */
        count: 'bg-brand text-on-brand',
      },
      size: {
        sm: 'h-4 min-w-4 px-1 text-2xs [&>svg]:size-2.5!',
        default: 'h-5 px-1.5 text-xs [&>svg]:size-3!',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function Badge({
  className,
  variant = 'default',
  size = 'default',
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ variant, size }), className),
      },
      props
    ),
    render,
    state: {
      slot: 'badge',
      variant,
      size,
    },
  });
}

/** A 6px dot in the badge's text colour, before the label. */
function BadgeDot() {
  return (
    <span aria-hidden data-slot="badge-dot" className="size-1.5 shrink-0 rounded-full bg-current" />
  );
}

export { Badge, BadgeDot, badgeVariants };
