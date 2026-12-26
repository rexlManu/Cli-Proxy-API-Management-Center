import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox';
import { cn } from 'cn';
import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const Combobox = ComboboxPrimitive.Root;

const ComboboxValue = ComboboxPrimitive.Value;

/** The Input recipe on the group: --well, --line-2, --inset-shadow, one shared border. */
const comboboxWellClassName = [
  'group/combobox relative flex w-full min-w-0 rounded-sm border border-line-2 bg-well text-sm shadow-inset',
  'transition-[border-color,background-color] duration-(--t-base) ease-ui',
  'hover:border-line-3',
  'has-[input:focus-visible]:ay-field-focus',
  'data-invalid:border-negative has-[input[aria-invalid=true]]:border-negative',
  'data-disabled:pointer-events-none data-disabled:opacity-45',
];

const iconButtonClassName = [
  'flex size-6 shrink-0 items-center justify-center rounded-xs bg-transparent text-fg-3',
  'transition-[color,background-color] duration-(--t-base) ease-ui',
  'hover:bg-surface-2 hover:text-fg-1',
  'pointer-coarse:size-8',
  "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
];

function ComboboxTrigger({ className, children, ...props }: ComboboxPrimitive.Trigger.Props) {
  const { t } = useTranslation();
  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      aria-label={t('common.expand')}
      className={cn(iconButtonClassName, className)}
      {...props}
    >
      {children ?? <ChevronDownIcon />}
    </ComboboxPrimitive.Trigger>
  );
}

/** An input in a well, with the list trigger. */
function ComboboxInput({
  className,
  children,
  showTrigger = true,
  ...props
}: ComboboxPrimitive.Input.Props & {
  showTrigger?: boolean;
}) {
  return (
    <ComboboxPrimitive.InputGroup
      data-slot="combobox-input-group"
      className={cn(comboboxWellClassName, 'h-7.5 items-center pointer-coarse:h-10', className)}
    >
      {children}
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        className="h-full w-full min-w-0 flex-1 bg-transparent px-2.5 text-sm text-fg-1 outline-none placeholder:text-fg-4 pointer-coarse:text-lg"
        {...props}
      />
      {showTrigger && (
        <div className="flex shrink-0 items-center gap-0.5 pr-1">
          <ComboboxTrigger />
        </div>
      )}
    </ComboboxPrimitive.InputGroup>
  );
}

/** Floating: opaque --solid-2, --shadow-2, a 120 ms fade. At least as wide as the input. */
function ComboboxContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'start',
  alignOffset = 0,
  ...props
}: ComboboxPrimitive.Popup.Props &
  Pick<ComboboxPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        className="isolate z-50 outline-none"
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            'z-50 flex max-h-[min(var(--available-height),20rem)] w-(--anchor-width) max-w-(--available-width) min-w-44 flex-col overflow-hidden ay-float text-sm text-fg-1 outline-none',
            'transition-opacity duration-(--t-fast) ease-ui data-ending-style:opacity-0 data-starting-style:opacity-0',
            className
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn(
        'min-h-0 flex-1 scroll-py-1 overflow-y-auto overscroll-contain p-1 outline-none data-empty:p-0',
        className
      )}
      {...props}
    />
  );
}

function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        'relative flex min-h-7 w-full cursor-default items-center gap-2 rounded-xs py-1 pr-7 pl-2 text-sm text-fg-2 outline-hidden select-none',
        'data-highlighted:bg-surface-2 data-highlighted:text-fg-1 data-selected:text-fg-1',
        'data-disabled:pointer-events-none data-disabled:opacity-45',
        'pointer-coarse:min-h-10',
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:text-fg-3 data-highlighted:[&_svg]:text-fg-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator
        render={
          <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center" />
        }
      >
        <CheckIcon className="size-3.5! text-brand-hi!" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
  return (
    <ComboboxPrimitive.Group
      data-slot="combobox-group"
      className={cn('scroll-my-1', className)}
      {...props}
    />
  );
}

function ComboboxLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props) {
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-label"
      className={cn('px-2 pt-1.5 pb-1 text-xs font-medium text-fg-3', className)}
      {...props}
    />
  );
}

const ComboboxCollection = ComboboxPrimitive.Collection;

/** Says nothing matched. Keep it mounted: it announces itself to screen readers. */
function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn('px-3 text-center text-sm text-fg-3 not-empty:py-6', className)}
      {...props}
    />
  );
}

function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props) {
  return (
    <ComboboxPrimitive.Separator
      data-slot="combobox-separator"
      className={cn('-mx-1 my-1 h-px bg-line', className)}
      {...props}
    />
  );
}

/* Multiple ------------------------------------------------------------- */

/** The well for `multiple`: chips and the input wrap inside it. */
function ComboboxChips({ className, ...props }: ComboboxPrimitive.Chips.Props) {
  return (
    <ComboboxPrimitive.InputGroup
      data-slot="combobox-chips-group"
      className={cn(
        comboboxWellClassName,
        'min-h-7.5 cursor-text items-center px-1 py-0.75 pointer-coarse:min-h-10',
        className
      )}
    >
      <ComboboxPrimitive.Chips
        data-slot="combobox-chips"
        className="flex w-full flex-wrap items-center gap-1"
        {...props}
      />
    </ComboboxPrimitive.InputGroup>
  );
}

/** A raised key with the item's name and a remove button. */
function ComboboxChip({
  className,
  children,
  removeLabel,
  ...props
}: ComboboxPrimitive.Chip.Props & { removeLabel: string }) {
  return (
    <ComboboxPrimitive.Chip
      data-slot="combobox-chip"
      className={cn(
        'flex h-5.5 cursor-default items-center gap-1 rounded-xs ay-key pr-0.5 pl-1.5 text-xs font-medium text-fg-1 outline-none',
        'focus-within:bg-surface-3 data-highlighted:bg-surface-3',
        'pointer-coarse:h-7',
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ChipRemove
        data-slot="combobox-chip-remove"
        aria-label={removeLabel}
        className="flex size-4 items-center justify-center rounded-xs text-fg-3 transition-colors duration-(--t-base) ease-ui hover:bg-surface-2 hover:text-fg-1 pointer-coarse:size-6"
      >
        <XIcon className="size-3" />
      </ComboboxPrimitive.ChipRemove>
    </ComboboxPrimitive.Chip>
  );
}

function ComboboxChipsInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
  return (
    <ComboboxPrimitive.Input
      data-slot="combobox-chips-input"
      className={cn(
        'h-5.5 min-w-16 flex-1 bg-transparent px-1 text-sm text-fg-1 outline-none placeholder:text-fg-4 pointer-coarse:h-8 pointer-coarse:text-lg',
        className
      )}
      {...props}
    />
  );
}

export {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
};
