import * as React from 'react';
import { Input as InputPrimitive } from '@base-ui/react/input';
import { cn } from 'cn';

/**
 * An inset well with a --line-2 border; focus is the shared ay-field-focus.
 * 16px text on touch so iOS doesn't zoom.
 */
const inputClassName = [
  'w-full min-w-0 rounded-sm border border-line-2 bg-well px-2.5 text-sm text-fg-1 shadow-inset outline-none',
  'transition-[border-color,background-color] duration-(--t-base) ease-ui',
  'placeholder:text-fg-4',
  'hover:border-line-3',
  'focus-visible:ay-field-focus',
  'disabled:pointer-events-none disabled:opacity-45',
  'aria-invalid:border-negative',
  'pointer-coarse:text-lg',
];

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        inputClassName,
        'h-7.5 py-1 pointer-coarse:h-10',
        'file:mr-2 file:inline-flex file:h-5 file:border-0 file:bg-transparent file:text-xs file:font-medium file:text-fg-1',
        className
      )}
      {...props}
    />
  );
}

export { Input, inputClassName };
