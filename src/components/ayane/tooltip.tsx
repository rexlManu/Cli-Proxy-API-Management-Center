import * as React from 'react';
import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';
import { cn } from 'cn';

function TooltipProvider({
  delay = 300,
  closeDelay = 0,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      closeDelay={closeDelay}
      {...props}
    />
  );
}

/* Lets a tap open the tooltip: hover alone never reaches touch screens. */
type TapControl = { open: boolean; setOpen: (open: boolean) => void };
const TapContext = React.createContext<TapControl | null>(null);

/**
 * Opens on hover and focus, and on a tap on touch screens (a second tap or
 * a tap elsewhere closes it). A tap does not call `onOpenChange`; a
 * controlled tooltip (`open`) leaves taps to you.
 */
function Tooltip({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: TooltipPrimitive.Root.Props) {
  const [openState, setOpenState] = React.useState(defaultOpen);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;

  const tap = React.useMemo<TapControl>(
    () => ({
      open,
      setOpen: (next) => {
        if (!controlled) setOpenState(next);
      },
    }),
    [open, controlled]
  );

  return (
    <TapContext.Provider value={tap}>
      <TooltipPrimitive.Root
        data-slot="tooltip"
        open={open}
        onOpenChange={(next, details) => {
          if (!controlled) setOpenState(next);
          onOpenChange?.(next, details);
        }}
        {...props}
      />
    </TapContext.Provider>
  );
}

function TooltipTrigger({
  onPointerDown,
  onClick,
  closeOnClick = true,
  ...props
}: TooltipPrimitive.Trigger.Props) {
  const tap = React.useContext(TapContext);
  const openAtPress = React.useRef(false);
  // A touch press must not let Base UI close on the click that follows it.
  const [touch, setTouch] = React.useState(false);

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      closeOnClick={touch ? false : closeOnClick}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        const isTouch = event.pointerType === 'touch';
        setTouch(isTouch);
        if (isTouch) openAtPress.current = tap?.open ?? false;
      }}
      onClick={(event) => {
        onClick?.(event);
        if (touch) tap?.setOpen(!openAtPress.current);
      }}
      {...props}
    />
  );
}

/**
 * --solid-2, --r-sm, --shadow-2, 12px text, a 120ms fade. Moving to a
 * neighbour inside the provider's group swaps at once, without a fade.
 * Hints wrap at 240px; put a Kbd or KbdGroup last for the shortcut.
 */
function TooltipContent({
  className,
  side = 'top',
  sideOffset = 6,
  align = 'center',
  alignOffset = 0,
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<TooltipPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-50"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            'z-50 inline-flex w-fit max-w-60 items-center gap-1.5 ay-float px-2 py-1 text-xs/4.5 text-pretty text-fg-1 has-data-[slot=kbd]:pr-1',
            'transition-opacity duration-(--t-fast) ease-ui data-ending-style:opacity-0 data-instant:transition-none data-starting-style:opacity-0',
            className
          )}
          {...props}
        >
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
