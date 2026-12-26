import * as React from 'react';
import { Autocomplete as AutocompletePrimitive } from '@base-ui/react/autocomplete';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn } from 'cn';
import { SearchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { DialogOverlay, DialogPortal } from '@/components/ayane/dialog';

/**
 * A filterable list of actions. Pass `items` (flat, or groups of
 * `{ value, items }`) and render them in CommandList. The list is always
 * open and the first match is always highlighted, so Enter runs it.
 */
function Command({
  className,
  children,
  open = true,
  inline = true,
  autoHighlight = 'always',
  keepHighlight = true,
  ...props
}: React.ComponentProps<typeof AutocompletePrimitive.Root> & {
  className?: string;
}) {
  return (
    <AutocompletePrimitive.Root
      open={open}
      inline={inline}
      autoHighlight={autoHighlight}
      keepHighlight={keepHighlight}
      {...props}
    >
      <div
        data-slot="command"
        className={cn('flex w-full min-w-0 flex-col overflow-hidden text-sm text-fg-1', className)}
      >
        {children}
      </div>
    </AutocompletePrimitive.Root>
  );
}

/** The search field: an icon and a borderless input over a hairline. */
function CommandInput({ className, ...props }: AutocompletePrimitive.Input.Props) {
  return (
    <AutocompletePrimitive.InputGroup
      data-slot="command-input-group"
      className="flex h-11 shrink-0 cursor-text items-center gap-2 border-b border-line px-3 pointer-coarse:h-12"
    >
      <SearchIcon aria-hidden className="size-4 shrink-0 text-fg-3" />
      <AutocompletePrimitive.Input
        data-slot="command-input"
        className={cn(
          'h-full w-full min-w-0 bg-transparent text-base text-fg-1 outline-none placeholder:text-fg-4 pointer-coarse:text-lg',
          className
        )}
        {...props}
      />
    </AutocompletePrimitive.InputGroup>
  );
}

function CommandList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      data-slot="command-list"
      className={cn(
        'max-h-[min(60dvh,22rem)] scroll-py-1 overflow-y-auto overscroll-contain p-1 outline-none data-empty:p-0',
        className
      )}
      {...props}
    />
  );
}

/** Says nothing matched. Keep it mounted: it announces itself to screen readers. */
function CommandEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      data-slot="command-empty"
      className={cn('px-3 text-center text-sm text-fg-3 not-empty:py-8', className)}
      {...props}
    />
  );
}

function CommandGroup({ className, ...props }: AutocompletePrimitive.Group.Props) {
  return (
    <AutocompletePrimitive.Group
      data-slot="command-group"
      className={cn('scroll-my-1 not-last:mb-1', className)}
      {...props}
    />
  );
}

function CommandGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      data-slot="command-group-label"
      className={cn('px-2 pt-1.5 pb-1 text-xs font-medium text-fg-3', className)}
      {...props}
    />
  );
}

const CommandCollection = AutocompletePrimitive.Collection;

/** `onClick` runs on a click and on Enter while the item is highlighted. */
function CommandItem({ className, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="command-item"
      className={cn(
        'relative flex min-h-8 cursor-default items-center gap-2 rounded-xs px-2 py-1 text-sm text-fg-2 outline-hidden select-none',
        'data-highlighted:bg-surface-2 data-highlighted:text-fg-1',
        'data-disabled:pointer-events-none data-disabled:opacity-45',
        'pointer-coarse:min-h-10',
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:text-fg-3 data-highlighted:[&_svg]:text-fg-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  );
}

/** Keys at the end of an item. Put Kbd inside. */
function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn('ml-auto flex items-center gap-1 pl-3', className)}
      {...props}
    />
  );
}

function CommandSeparator({ className, ...props }: AutocompletePrimitive.Separator.Props) {
  return (
    <AutocompletePrimitive.Separator
      data-slot="command-separator"
      className={cn('-mx-1 my-1 h-px bg-line', className)}
      {...props}
    />
  );
}

/** Hints under the list, such as the keys to run or close. */
function CommandFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="command-footer"
      className={cn(
        'flex shrink-0 items-center gap-4 border-t border-line px-3 py-2 text-xs text-fg-3 [&>span]:flex [&>span]:items-center [&>span]:gap-1.5',
        className
      )}
      {...props}
    />
  );
}

/**
 * Command in a dialog near the top of the screen. Opaque --solid-1,
 * --shadow-3, over the scrim. Fades, never zooms.
 */
function CommandDialog({
  title,
  description,
  className,
  children,
  ...props
}: Omit<DialogPrimitive.Root.Props, 'children'> & {
  children?: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <DialogPrimitive.Root data-slot="command-dialog" {...props}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Popup
          data-slot="command-dialog-content"
          className={cn(
            'fixed top-[12dvh] left-1/2 z-50 flex w-full max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col overflow-hidden ay-window outline-none sm:max-w-lg',
            'transition-opacity duration-(--t-fast) ease-ui data-ending-style:opacity-0 data-starting-style:opacity-0',
            className
          )}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          ) : null}
          {children}
          <DialogPrimitive.Close className="sr-only">{t('common.close')}</DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}

export {
  Command,
  CommandCollection,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
