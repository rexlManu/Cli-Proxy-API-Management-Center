import * as React from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { PanelLeftIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';

import { Button } from '@/components/ayane/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ayane/tooltip';

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

type SidebarContextValue = {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  toggle: () => void;
};

const SidebarContext = React.createContext<SidebarContextValue | null>(null);

/** The collapse state of the nearest `SidebarProvider`. */
function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used inside a <SidebarProvider>.');
  }
  return context;
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [role=combobox]') !== null)
  );
}

/**
 * Holds the collapse state for a sidebar and the page beside it, so a
 * trigger anywhere in the frame can fold the sidebar to icons. Controlled
 * (`collapsed`) or not (`defaultCollapsed`). `shortcut` is a single key
 * that toggles it while focus is not in a field ("[" is the convention).
 * Lays out its children in a row; give it a height.
 */
function SidebarProvider({
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  shortcut,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  shortcut?: string;
}) {
  const [collapsedState, setCollapsedState] = React.useState(defaultCollapsed);
  const collapsed = collapsedProp ?? collapsedState;

  const setCollapsed = React.useCallback(
    (next: boolean) => {
      if (collapsedProp === undefined) setCollapsedState(next);
      onCollapsedChange?.(next);
    },
    [collapsedProp, onCollapsedChange]
  );

  const context = React.useMemo<SidebarContextValue>(
    () => ({
      collapsed,
      setCollapsed,
      toggle: () => setCollapsed(!collapsed),
    }),
    [collapsed, setCollapsed]
  );

  React.useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== shortcut) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.defaultPrevented || isTyping(event.target)) return;
      event.preventDefault();
      context.toggle();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcut, context]);

  return (
    <SidebarContext.Provider value={context}>
      <div
        data-slot="sidebar-provider"
        data-collapsed={collapsed || undefined}
        className={cn('flex min-h-0 w-full', className)}
        {...props}
      />
    </SidebarContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Frame                                                               */
/* ------------------------------------------------------------------ */

/**
 * The navigation column. 240px, or 56px of icons when its provider is
 * collapsed (labels stay for screen readers; set `tooltip` on buttons).
 *
 * - `chrome`: layer 0, ink-0 and unlit (DESIGN.md §2). The active item
 *   carries a brand edge. Pair with `<SidebarInset variant="edge">`.
 * - `ground`: no fill of its own, for a sidebar that shares the frame's
 *   ink with an inset page (`<SidebarInset variant="inset">`).
 * - `floating`: a sheet with a gap around it, over the page ground.
 */
function Sidebar({
  variant = 'chrome',
  className,
  ...props
}: React.ComponentProps<'aside'> & {
  variant?: 'chrome' | 'ground' | 'floating';
}) {
  const context = React.useContext(SidebarContext);
  const collapsed = context?.collapsed ?? false;

  return (
    <aside
      data-slot="sidebar"
      data-variant={variant}
      data-collapsed={collapsed || undefined}
      className={cn(
        'group/sidebar flex h-full w-60 shrink-0 flex-col overflow-hidden',
        'transition-[width] duration-(--t-base) ease-ui motion-reduce:transition-none',
        'data-collapsed:w-14',
        'data-[variant=chrome]:ay-chrome',
        'data-[variant=floating]:m-2 data-[variant=floating]:h-auto data-[variant=floating]:ay-panel',
        className
      )}
      {...props}
    />
  );
}

/**
 * The page beside the sidebar.
 *
 * - `edge`: the page ground starts at one lit hairline (`--edge`).
 * - `inset`: a contained ground (ink, the one light) with large corners,
 *   inset from the frame. Panels sit on it as they would on the page.
 */
function SidebarInset({
  variant = 'edge',
  className,
  ...props
}: React.ComponentProps<'div'> & { variant?: 'edge' | 'inset' }) {
  return (
    <div
      data-slot="sidebar-inset"
      data-variant={variant}
      className={cn(
        'flex min-w-0 flex-1 flex-col',
        'data-[variant=edge]:ay-edge-l',
        'data-[variant=inset]:ay-ground data-[variant=inset]:my-2 data-[variant=inset]:mr-2 data-[variant=inset]:overflow-hidden data-[variant=inset]:rounded-lg data-[variant=inset]:shadow-edge',
        className
      )}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn(
        'flex shrink-0 flex-col gap-2 p-3 group-data-collapsed/sidebar:items-center group-data-collapsed/sidebar:px-2',
        className
      )}
      {...props}
    />
  );
}

/** The scrolling middle: groups of menus, 20px apart. */
function SidebarContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto px-3 py-2 group-data-collapsed/sidebar:px-2',
        className
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn(
        'flex shrink-0 flex-col gap-2 p-3 group-data-collapsed/sidebar:items-center group-data-collapsed/sidebar:px-2',
        className
      )}
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-separator"
      role="separator"
      className={cn('mx-3 h-px shrink-0 bg-line', className)}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Groups                                                              */
/* ------------------------------------------------------------------ */

function SidebarGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group"
      className={cn('flex min-w-0 flex-col gap-0.5', className)}
      {...props}
    />
  );
}

/**
 * A quiet 11px label over a group. Collapsed, it becomes a hairline (the
 * text stays for screen readers). Render it as a `CollapsibleTrigger` to
 * fold the group.
 */
function SidebarGroupLabel({ className, render, ref, ...props }: useRender.ComponentProps<'div'>) {
  return useRender({
    defaultTagName: 'div',
    ref,
    props: mergeProps<'div'>(
      {
        className: cn(
          'group/label flex h-6 w-full min-w-0 shrink-0 items-center gap-1.5 rounded-xs px-2 text-left text-2xs font-medium text-fg-4',
          '[&_svg]:size-3 [&_svg]:shrink-0',
          '[button&]:transition-colors [button&]:duration-(--t-base) [button&]:hover:text-fg-2 [button&]:pointer-coarse:h-10',
          'group-data-collapsed/sidebar:mx-2 group-data-collapsed/sidebar:my-1.5 group-data-collapsed/sidebar:h-px group-data-collapsed/sidebar:w-auto group-data-collapsed/sidebar:overflow-hidden group-data-collapsed/sidebar:bg-line group-data-collapsed/sidebar:p-0 group-data-collapsed/sidebar:text-transparent group-data-collapsed/sidebar:[&>*]:hidden',
          className
        ),
      },
      props
    ),
    render,
    state: { slot: 'sidebar-group-label' },
  });
}

/** A small icon button on a group label's right: add, filter, manage. */
function SidebarGroupAction({ className, ...props }: React.ComponentProps<'button'>) {
  return (
    <button
      data-slot="sidebar-group-action"
      type="button"
      className={cn(
        'ay-wash -my-1 ml-auto grid size-5 shrink-0 place-items-center rounded-xs text-fg-3 transition-colors duration-(--t-base) hover:text-fg-1 pointer-coarse:size-9 [&_svg]:size-3.5',
        'group-data-collapsed/sidebar:hidden',
        className
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Menus                                                               */
/* ------------------------------------------------------------------ */

function SidebarMenu({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn('flex min-w-0 flex-col gap-0.5', className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn('group/menu-item relative min-w-0', className)}
      {...props}
    />
  );
}

/**
 * One place in the sidebar: an icon, the label in a `<span>`, and an
 * optional `SidebarMenuBadge`. Render a link with `render={<a href />}`.
 *
 * `isActive` marks the current place: a step-up fill, the label in
 * `--text-1` and the icon in the brand; in a chrome sidebar, also a 2px
 * brand edge where the column starts. `size="lg"` is a 48px two-line row
 * for a workspace or a person. Collapsed, only the first child (the icon
 * or portrait) shows; `tooltip` names the place on hover, focus and tap.
 */
function SidebarMenuButton({
  isActive = false,
  size = 'default',
  tooltip,
  className,
  render,
  ref,
  ...props
}: useRender.ComponentProps<'button'> & {
  isActive?: boolean;
  size?: 'default' | 'sm' | 'lg';
  tooltip?: React.ReactNode;
}) {
  const context = React.useContext(SidebarContext);
  const collapsed = context?.collapsed ?? false;

  const button = useRender({
    defaultTagName: 'button',
    ref,
    props: mergeProps<'button'>(
      {
        type: render ? undefined : 'button',
        'aria-current': isActive ? 'page' : undefined,
        className: cn(
          'group/menu-button relative flex h-8 w-full min-w-0 items-center gap-2.5 rounded-sm px-2 text-left text-sm text-fg-2 select-none',
          'transition-colors duration-(--t-base) ease-ui hover:bg-surface-2 hover:text-fg-1 data-popup-open:bg-surface-2 data-popup-open:text-fg-1',
          'pointer-coarse:h-10',
          '[&>span]:min-w-0 [&>span]:truncate',
          'group-has-data-[slot=sidebar-menu-action]/menu-item:pr-8',
          "[&>svg]:shrink-0 [&>svg]:text-fg-3 [&>svg]:transition-colors [&>svg]:duration-(--t-base) [&>svg:not([class*='size-'])]:size-4",
          'data-[size=sm]:h-7 data-[size=sm]:pointer-coarse:h-10',
          'data-[size=lg]:h-12 data-[size=lg]:gap-2.5 data-[size=lg]:px-1.5 data-[size=lg]:pointer-coarse:h-12',
          'data-active:bg-surface-2 data-active:font-medium data-active:text-fg-1 data-active:[&>svg]:text-brand-hi',
          'group-data-[variant=chrome]/sidebar:data-active:before:absolute group-data-[variant=chrome]/sidebar:data-active:before:inset-y-1.5 group-data-[variant=chrome]/sidebar:data-active:before:-left-3 group-data-[variant=chrome]/sidebar:data-active:before:w-0.5 group-data-[variant=chrome]/sidebar:data-active:before:rounded-r-xs group-data-[variant=chrome]/sidebar:data-active:before:bg-brand-hi',
          'group-data-collapsed/sidebar:size-10 group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0 group-data-collapsed/sidebar:[&>:not(:first-child)]:sr-only',
          'group-data-[variant=chrome]/sidebar:group-data-collapsed/sidebar:data-active:before:-left-2',
          className
        ),
      },
      props
    ),
    render,
    state: { slot: 'sidebar-menu-button', size, active: isActive },
  });

  if (!tooltip) return button;
  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger render={button} />
      <TooltipContent side="right" sideOffset={10}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

/** A count on the right of a menu button: quiet and tabular. */
function SidebarMenuBadge({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="sidebar-menu-badge"
      className={cn('ml-auto shrink-0 text-xs font-normal text-fg-4 tabular-nums', className)}
      {...props}
    />
  );
}

/**
 * An icon button over the right end of a menu item (more, add, pin). It
 * shows on hover and focus, and always on touch; the button beside it
 * keeps its right end clear.
 */
function SidebarMenuAction({ className, ...props }: React.ComponentProps<'button'>) {
  return (
    <button
      data-slot="sidebar-menu-action"
      type="button"
      className={cn(
        'ay-wash absolute top-1 right-1 grid size-6 place-items-center rounded-xs text-fg-3 opacity-0 transition-opacity duration-(--t-base) hover:text-fg-1 [&_svg]:size-3.5',
        'group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 data-popup-open:opacity-100',
        'pointer-coarse:top-0 pointer-coarse:right-0 pointer-coarse:size-10 pointer-coarse:opacity-100',
        'group-data-collapsed/sidebar:hidden',
        className
      )}
      {...props}
    />
  );
}

/** Pages under a menu item, hung on a hairline. Hidden when collapsed. */
function SidebarMenuSub({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      className={cn(
        'ml-4 flex min-w-0 flex-col gap-0.5 border-l border-line py-0.5 pl-2',
        'group-data-collapsed/sidebar:hidden',
        className
      )}
      {...props}
    />
  );
}

/**
 * A page in a sub menu: no icon, quieter. The current one takes the
 * label in `--text-1` and a brand segment on the hairline.
 */
function SidebarMenuSubButton({
  isActive = false,
  className,
  render,
  ref,
  ...props
}: useRender.ComponentProps<'a'> & { isActive?: boolean }) {
  return useRender({
    defaultTagName: 'a',
    ref,
    props: mergeProps<'a'>(
      {
        'aria-current': isActive ? 'page' : undefined,
        className: cn(
          'relative flex h-7 w-full min-w-0 items-center gap-2 rounded-sm px-2 text-left text-sm text-fg-3 select-none',
          'transition-colors duration-(--t-base) ease-ui hover:bg-surface-2 hover:text-fg-1',
          'pointer-coarse:h-10 [&>span]:min-w-0 [&>span]:truncate',
          'data-active:text-fg-1 data-active:before:absolute data-active:before:inset-y-1 data-active:before:-left-2.25 data-active:before:w-px data-active:before:bg-brand-hi',
          className
        ),
      },
      props
    ),
    render,
    state: { slot: 'sidebar-menu-sub-button', active: isActive },
  });
}

/* ------------------------------------------------------------------ */
/* Trigger                                                             */
/* ------------------------------------------------------------------ */

/** Folds the sidebar to icons and back. Needs a `SidebarProvider`. */
function SidebarTrigger({ onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { collapsed, toggle } = useSidebar();
  const { t } = useTranslation();
  return (
    <Button
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      aria-label={t(collapsed ? 'sidebar.toggle_expand' : 'sidebar.toggle_collapse')}
      aria-expanded={!collapsed}
      onClick={(event) => {
        onClick?.(event);
        toggle();
      }}
      {...props}
    >
      <PanelLeftIcon />
    </Button>
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
};
