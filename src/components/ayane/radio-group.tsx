import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';
import { cn } from 'cn';

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn('grid w-full gap-2.5', className)}
      {...props}
    />
  );
}

/** A round well; the checked one fills flat with the brand, so the dot sits visibly centred. */
function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        'peer relative grid size-4 shrink-0 place-items-center rounded-full border border-line-2 ay-well',
        'transition-[background-color,border-color] duration-(--t-fast) ease-ui',
        'after:absolute after:-inset-2 pointer-coarse:after:-inset-3',
        'data-checked:border-brand data-checked:bg-brand data-checked:shadow-none',
        'disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-negative',
        className
      )}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="size-1.5 rounded-full bg-on-brand"
      />
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, RadioGroupItem };
