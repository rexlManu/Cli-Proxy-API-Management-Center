import * as React from 'react';
import { Input as InputPrimitive } from '@base-ui/react/input';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

import { Button } from '@/components/ayane/button';

/**
 * One well around an input and its addons: the Input recipe (--well,
 * --line-2, --inset-shadow) moved to the group, so the border is shared.
 */
function InputGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      role="group"
      data-slot="input-group"
      className={cn(
        'group/input-group relative flex h-7.5 w-full min-w-0 items-center rounded-sm border border-line-2 bg-well text-sm shadow-inset',
        'transition-[border-color,background-color] duration-(--t-base) ease-ui',
        'hover:border-line-3',
        'has-[[data-slot=input-group-control]:focus-visible]:ay-field-focus',
        'has-[[data-slot=input-group-control][aria-invalid=true]]:border-negative',
        'has-[[data-slot=input-group-control]:disabled]:pointer-events-none has-[[data-slot=input-group-control]:disabled]:opacity-45',
        'pointer-coarse:h-10',
        className
      )}
      {...props}
    />
  );
}

const inputGroupAddonVariants = cva(
  [
    'flex h-full shrink-0 cursor-text items-center gap-1.5 text-sm text-fg-3 select-none',
    "[&>svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      align: {
        'inline-start': 'order-first pl-2.5 has-[>button]:pl-1',
        'inline-end': 'order-last pr-2.5 has-[>button]:pr-1',
      },
    },
    defaultVariants: {
      align: 'inline-start',
    },
  }
);

/** Icons, text or buttons at either end. A click on it focuses the input. */
function InputGroupAddon({
  className,
  align = 'inline-start',
  onClick,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(event) => {
        onClick?.(event);
        if ((event.target as HTMLElement).closest('button')) return;
        event.currentTarget.parentElement
          ?.querySelector<HTMLInputElement>('[data-slot=input-group-control]')
          ?.focus();
      }}
      {...props}
    />
  );
}

/** Plain text in an addon, such as a protocol or a unit. */
function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="input-group-text"
      className={cn(
        "flex items-center gap-1.5 text-sm whitespace-nowrap text-fg-3 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  );
}

/** The input itself: no border or well of its own; the group draws them. */
function InputGroupInput({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      data-slot="input-group-control"
      className={cn(
        'h-full w-full min-w-0 flex-1 rounded-sm bg-transparent px-2.5 text-sm text-fg-1 outline-none',
        'placeholder:text-fg-4',
        'group-has-[[data-slot=input-group-addon][data-align=inline-start]]/input-group:pl-1.5',
        'group-has-[[data-slot=input-group-addon][data-align=inline-end]]/input-group:pr-1.5',
        'pointer-coarse:text-lg',
        className
      )}
      {...props}
    />
  );
}

const inputGroupButtonSizes = {
  xs: 'h-5.5 gap-1 rounded-xs px-2 text-xs pointer-coarse:h-8 pointer-coarse:px-2.5',
  'icon-xs': "size-5.5 rounded-xs p-0 pointer-coarse:size-8 [&_svg:not([class*='size-'])]:size-3.5",
} as const;

/**
 * A small button inside an addon. Ghost by default. On touch it grows to
 * 32px and its hit area reaches 40px.
 */
function InputGroupButton({
  className,
  variant = 'ghost',
  size = 'xs',
  type = 'button',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'size'> & {
  size?: keyof typeof inputGroupButtonSizes;
}) {
  return (
    <Button
      data-slot="input-group-button"
      data-size={size}
      type={type}
      variant={variant}
      size={size === 'xs' ? 'sm' : 'icon-sm'}
      className={cn(
        inputGroupButtonSizes[size],
        "pointer-coarse:before:absolute pointer-coarse:before:-inset-1 pointer-coarse:before:content-['']",
        className
      )}
      {...props}
    />
  );
}

export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText };
