import * as React from 'react';
import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group';
import { type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

import { toggleVariants } from '@/components/ayane/toggle';

type ToggleGroupContextValue = VariantProps<typeof toggleVariants> & {
  orientation?: 'horizontal' | 'vertical';
};

const ToggleGroupContext = React.createContext<ToggleGroupContextValue>({
  size: 'default',
  variant: 'segmented',
  orientation: 'horizontal',
});

/**
 * .ay-seg by default: an inset well with a raised key on the pressed item.
 * Use `variant="default"` (or `"raised"`) for a loose row of toggles, e.g.
 * a toolbar. Without `multiple`, at most one item is pressed and pressing
 * it again clears it; use SegmentedControl when one must always be pressed.
 */
function ToggleGroup({
  className,
  variant = 'segmented',
  size = 'default',
  orientation = 'horizontal',
  children,
  ...props
}: ToggleGroupPrimitive.Props & ToggleGroupContextValue) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        'group/toggle-group flex w-fit items-center gap-0.5 data-vertical:flex-col data-vertical:items-stretch',
        variant === 'segmented' && 'rounded-sm ay-inset p-0.5',
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, orientation }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);
  const resolvedVariant = context.variant ?? variant;
  const resolvedSize = context.size ?? size;

  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-variant={resolvedVariant}
      data-size={resolvedSize}
      className={cn(
        'shrink-0 focus-visible:z-10',
        toggleVariants({ variant: resolvedVariant, size: resolvedSize }),
        'pointer-coarse:min-h-10',
        className
      )}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

/** `ariaLabel` names an icon-only segment. */
type SegmentOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  ariaLabel?: string;
};

/**
 * A single-choice segmented control: one key is always pressed.
 *
 *   <SegmentedControl options={ranges} value={range} onValueChange={setRange} aria-label="Range" />
 */
function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  size,
  ...props
}: Omit<
  ToggleGroupPrimitive.Props,
  'value' | 'defaultValue' | 'onValueChange' | 'multiple' | 'children'
> &
  Pick<ToggleGroupContextValue, 'size'> & {
    options: readonly SegmentOption<T>[];
    value: T;
    onValueChange: (value: T) => void;
  }) {
  return (
    <ToggleGroup
      size={size}
      value={[value]}
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next[0]);
        if (picked) onValueChange(picked.value);
      }}
      {...props}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value} aria-label={option.ariaLabel}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export { SegmentedControl, ToggleGroup, ToggleGroupItem, type SegmentOption };
