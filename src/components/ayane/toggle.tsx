import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/**
 * A button that stays pressed: one on/off state, applied at once (bold, pin,
 * mute, "show archived"). Base UI sets `aria-pressed` and `data-pressed`.
 *
 * - `default`: quiet until pressed, then it takes the brand tint, like a
 *   checked checkbox.
 * - `raised`: a raised button that sinks into a well, in the brand colour,
 *   when pressed.
 * - `segmented`: inside a ToggleGroup, the pressed item is a raised key in
 *   an inset well.
 *
 * Icon-only toggles need an `aria-label`.
 */
const toggleVariants = cva(
  [
    'group/toggle inline-flex items-center justify-center gap-1.5 rounded-sm font-medium whitespace-nowrap text-fg-3 outline-none select-none',
    'transition-[color,background-color,box-shadow] duration-(--t-base) ease-ui',
    'hover:text-fg-1',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
    'disabled:pointer-events-none disabled:opacity-45 data-disabled:pointer-events-none data-disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default:
          'hover:bg-surface-2 data-pressed:bg-brand-a16 data-pressed:text-brand-hi data-pressed:hover:bg-brand-a28',
        raised:
          'ay-wash ay-raised text-fg-2 data-pressed:ay-inset data-pressed:bg-none data-pressed:text-brand-hi',
        segmented: 'rounded-xs data-pressed:ay-key data-pressed:text-fg-1',
      },
      size: {
        sm: "h-5.5 min-w-5.5 px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        default: "h-6.5 min-w-6.5 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-4",
        lg: "h-8 min-w-8 px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
      },
    },
    compoundVariants: [
      // Loose toggles match Button heights (26 / 30 / 36px); the padding
      // keeps an icon-only toggle square.
      {
        variant: ['default', 'raised'],
        size: 'sm',
        className: 'h-6.5 min-w-6.5 px-1.5',
      },
      {
        variant: ['default', 'raised'],
        size: 'default',
        className: 'h-7.5 min-w-7.5 px-1.75',
      },
      {
        variant: ['default', 'raised'],
        size: 'lg',
        className: 'h-9 min-w-9 px-2.5',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function Toggle({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      data-variant={variant}
      className={cn(
        toggleVariants({ variant, size }),
        'pointer-coarse:min-h-10 pointer-coarse:min-w-10',
        className
      )}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
