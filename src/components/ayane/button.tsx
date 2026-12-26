import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/**
 * .ay-btn: lit from above with a contact shadow.
 * `primary` is the violet gradient: one per view, for the main action.
 * Hover is a wash (ay-wash), never movement.
 */
const buttonVariants = cva(
  [
    'group/button ay-wash inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm font-medium whitespace-nowrap select-none',
    'transition-[color,background-color,opacity] duration-(--t-base) ease-ui',
    'disabled:pointer-events-none disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default: 'ay-raised text-fg-1',
        primary: 'ay-raised-primary',
        ghost:
          'bg-transparent text-fg-2 after:bg-surface-2 hover:text-fg-1 aria-expanded:text-fg-1',
        danger: 'ay-raised text-negative',
        link: 'h-auto! px-0! text-brand-hi underline-offset-4 after:hidden hover:underline',
      },
      size: {
        sm: "h-6.5 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        default:
          "h-7.5 px-3 text-sm has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-9 px-4 text-base has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&_svg:not([class*='size-'])]:size-4",
        'icon-sm': "size-6.5 [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-7.5 [&_svg:not([class*='size-'])]:size-4",
        'icon-lg': "size-9 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    compoundVariants: [
      // Touch: controls are at least 40px tall; mouse sizes stay as above.
      {
        size: ['sm', 'default', 'lg'],
        className: 'pointer-coarse:h-10 pointer-coarse:px-4',
      },
      {
        size: ['icon-sm', 'icon', 'icon-lg'],
        className: 'pointer-coarse:size-10',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
