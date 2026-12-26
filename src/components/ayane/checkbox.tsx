import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { cn } from 'cn';
import { CheckIcon, MinusIcon } from 'lucide-react';

/**
 * A well that fills with the brand when checked. The fill drops the well's
 * top shadow so the mark sits visibly centred. The hit area grows on touch.
 */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer relative grid size-4 shrink-0 place-items-center rounded-xs border border-line-2 ay-well text-on-brand',
        'transition-[background-color,border-color] duration-(--t-fast) ease-ui',
        'after:absolute after:-inset-2 pointer-coarse:after:-inset-3',
        'data-indeterminate:border-brand data-indeterminate:bg-brand data-indeterminate:shadow-none data-checked:border-brand data-checked:bg-brand data-checked:shadow-none',
        'disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-negative',
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        keepMounted
        className="grid place-content-center data-unchecked:hidden [&>svg]:size-3 [&>svg]:stroke-3"
        render={(indicatorProps, state) => (
          <span {...indicatorProps}>{state.indeterminate ? <MinusIcon /> : <CheckIcon />}</span>
        )}
      />
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
