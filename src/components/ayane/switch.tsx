import { Switch as SwitchPrimitive } from '@base-ui/react/switch';
import { cn } from 'cn';

/**
 * .ay-switch: an inset well with a key. Violet when on.
 * Square-shouldered (--r-sm / --r-xs, concentric over the 2px gap), never a pill.
 * Edges are inset rings, not drop or top shadows, so the gap around the
 * key reads the same on all four sides in every theme.
 */
function Switch({
  className,
  size = 'default',
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: 'sm' | 'default';
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        'peer group/switch relative inline-flex shrink-0 items-center rounded-sm bg-inset p-0.5 shadow-edge',
        'transition-[background-color,box-shadow] duration-(--t-base) ease-ui',
        'after:absolute after:-inset-x-2 after:-inset-y-3',
        'data-[size=default]:h-4 data-[size=default]:w-7 data-[size=sm]:h-3.5 data-[size=sm]:w-6',
        'data-checked:bg-brand data-checked:shadow-none',
        'data-disabled:cursor-not-allowed data-disabled:opacity-45',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block rounded-xs bg-solid-2 bg-(image:--key)',
          'transition-[translate,background-color] duration-(--t-fast) ease-ui',
          'group-data-[size=default]/switch:size-3 group-data-[size=sm]/switch:size-2.5',
          'data-checked:translate-x-3 data-checked:bg-on-brand data-checked:bg-none group-data-[size=sm]/switch:data-checked:translate-x-2.5'
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
