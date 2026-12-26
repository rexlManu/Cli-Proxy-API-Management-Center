import { useLayoutEffect, useRef, type PropsWithChildren, type ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import { CloseLabel } from '@/components/ayane/dialog';
import {
  Sheet as AyaneSheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ayane/sheet';
import { useClosingFade } from '../useClosingFade';

export type SheetSize = 'md' | 'lg' | 'xl';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  size?: SheetSize;
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  /** Blocks every way to close it, for example while a request runs. */
  closeDisabled?: boolean;
  className?: string;
  ariaLabel?: string;
  /** Reset body scroll and focus when navigating within an open sheet. */
  viewKey?: string;
  /**
   * Called when the user closes the sheet (Escape, the scrim, the close button). Return false,
   * or a Promise of false, to keep it open.
   */
  confirmClose?: () => boolean | Promise<boolean>;
}

const SIZES: Record<SheetSize, string> = {
  md: 'data-[side=right]:w-[min(560px,100vw)]',
  lg: 'data-[side=right]:w-[min(720px,100vw)]',
  xl: 'data-[side=right]:w-[min(960px,100vw)]',
};

/** A panel docked to the right edge, for the details or the editor of one item. */
export function Sheet({
  open,
  onClose,
  size = 'md',
  eyebrow,
  title,
  description,
  footer,
  closeDisabled = false,
  className,
  ariaLabel,
  viewKey,
  confirmClose,
  children,
}: PropsWithChildren<SheetProps>) {
  const fade = useClosingFade(open, onClose);
  const popupRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const shownView = useRef(viewKey);

  useLayoutEffect(() => {
    if (shownView.current === viewKey) return;
    shownView.current = viewKey;
    if (!open) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    popupRef.current?.focus({ preventScroll: true });
  }, [open, viewKey]);

  const requestClose = async () => {
    try {
      if ((await confirmClose?.()) === false) return;
    } catch {
      return;
    }
    fade.dismiss();
  };

  return (
    <AyaneSheet
      open={fade.visible}
      onOpenChange={(next) => {
        if (!next && !closeDisabled) void requestClose();
      }}
      onOpenChangeComplete={fade.onOpenChangeComplete}
    >
      <SheetContent
        ref={popupRef}
        showCloseButton={false}
        aria-label={title ? undefined : ariaLabel}
        className={cn(SIZES[size], className)}
      >
        {/* First in the DOM, so opening a sheet never lands on a risky choice. */}
        <SheetClose
          disabled={closeDisabled}
          render={<Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" />}
        >
          <XIcon />
          <CloseLabel />
        </SheetClose>
        {eyebrow || title || description ? (
          <SheetHeader>
            {eyebrow ? <div className="text-xs text-fg-3">{eyebrow}</div> : null}
            {title ? <SheetTitle>{title}</SheetTitle> : null}
            {description ? <SheetDescription>{description}</SheetDescription> : null}
          </SheetHeader>
        ) : null}
        <SheetBody ref={bodyRef} className="overscroll-contain pb-5">
          {children}
        </SheetBody>
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </AyaneSheet>
  );
}
