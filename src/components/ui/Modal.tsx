import { useLayoutEffect, useRef, type PropsWithChildren, type ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ayane/button';
import {
  CloseLabel,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ayane/dialog';
import { useClosingFade } from './useClosingFade';

interface ModalProps {
  open: boolean;
  title?: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  /** Widest it may get; it always leaves a margin on narrow screens. */
  width?: number | string;
  className?: string;
  /** Blocks every way to close it, for example while a request runs. */
  closeDisabled?: boolean;
  /** Names the step on screen. A new one scrolls to the top and moves the focus there. */
  viewKey?: string;
  /** Asked before the user closes it. Return false, or a Promise of false, to keep it open. */
  confirmClose?: () => boolean | Promise<boolean>;
}

/**
 * A dialog controlled by `open`. Escape and the close button close it; a click beside it does
 * not, because dialogs hold unsaved input. Focus starts on the close button, or on a field with
 * `autoFocus`, and returns to where it was.
 */
export function Modal({
  open,
  title,
  description,
  onClose,
  footer,
  width = 520,
  className,
  closeDisabled = false,
  viewKey,
  confirmClose,
  children,
}: PropsWithChildren<ModalProps>) {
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
    <Dialog
      open={fade.visible}
      onOpenChange={(next) => {
        if (!next && !closeDisabled) void requestClose();
      }}
      onOpenChangeComplete={fade.onOpenChangeComplete}
      disablePointerDismissal
    >
      <DialogContent
        ref={popupRef}
        showCloseButton={false}
        className={className}
        style={{
          maxWidth: `min(${typeof width === 'number' ? `${width}px` : width}, 100% - 2rem)`,
        }}
      >
        {/* First in the DOM, so opening a dialog never lands on a risky choice. */}
        <DialogClose
          disabled={closeDisabled}
          render={<Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" />}
        >
          <XIcon />
          <CloseLabel />
        </DialogClose>
        <DialogHeader>
          <DialogTitle render={<div />}>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogBody ref={bodyRef}>{children}</DialogBody>
        {footer ? (
          <div className="-mx-5 border-t border-line px-5 pt-3">
            <DialogFooter>{footer}</DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
