import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/**
 * The list and its tabs style themselves from their own `data-orientation`,
 * so tabs nested in tabs of the other orientation keep their own look.
 */
function Tabs({ className, orientation = 'horizontal', ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation={orientation}
      className={cn('group/tabs flex gap-3 data-horizontal:flex-col', className)}
      {...props}
    />
  );
}

/**
 * .ay-tabs: a straight brand underline on the active tab (default).
 * `segmented`: the .ay-seg well, for switching views of the same data.
 */
const tabsListVariants = cva(
  'group/tabs-list relative inline-flex w-fit items-center data-vertical:h-fit data-vertical:flex-col data-vertical:items-stretch',
  {
    variants: {
      variant: {
        line: 'gap-4 data-horizontal:w-full data-horizontal:shadow-hairline data-vertical:gap-0.5',
        segmented: 'gap-0.5 rounded-sm ay-inset p-0.5',
      },
    },
    defaultVariants: {
      variant: 'line',
    },
  }
);

function TabsList({
  className,
  variant = 'line',
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        'relative inline-flex items-center justify-center gap-1.5 text-sm font-medium whitespace-nowrap text-fg-3 outline-none select-none',
        'transition-[color,background-color] duration-(--t-base) ease-ui',
        'hover:text-fg-1 data-active:text-fg-1',
        'disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // line
        'group-data-[variant=line]/tabs-list:h-9 group-data-[variant=line]/tabs-list:rounded-xs',
        'after:absolute after:bg-brand-hi after:opacity-0 after:transition-opacity after:duration-(--t-base)',
        'data-horizontal:after:inset-x-0 data-horizontal:after:bottom-0 data-horizontal:after:h-0.5',
        'data-vertical:group-data-[variant=line]/tabs-list:justify-start data-vertical:group-data-[variant=line]/tabs-list:pl-3 data-vertical:after:inset-y-1 data-vertical:after:left-0 data-vertical:after:w-0.5',
        'group-data-[variant=line]/tabs-list:data-active:after:opacity-100',
        // segmented
        'group-data-[variant=segmented]/tabs-list:h-6.5 group-data-[variant=segmented]/tabs-list:rounded-xs group-data-[variant=segmented]/tabs-list:px-2.5',
        'group-data-[variant=segmented]/tabs-list:data-active:ay-key',
        'pointer-coarse:min-h-10',
        className
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn('flex-1 text-sm outline-none', className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
