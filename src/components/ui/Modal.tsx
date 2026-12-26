import type { PropsWithChildren, ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ayane/button';
import {
  CloseLabel,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ayane/dialog';
import { useClosingFade } from './useClosingFade';

interface ModalProps {
  open: boolean;
  title?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  /** Widest it may get; it always leaves a margin on narrow screens. */
  width?: number | string;
  className?: string;
  /** Blocks every way to close it, for example while a request runs. */
  closeDisabled?: boolean;
}

/**
 * A dialog controlled by `open`. Escape and the close button close it; a click beside it does
 * not, because dialogs hold unsaved input. Focus starts on the close button, or on a field with
 * `autoFocus`, and returns to where it was.
 */
export function Modal({
  open,
  title,
  onClose,
  footer,
  width = 520,
  className,
  closeDisabled = false,
  children,
}: PropsWithChildren<ModalProps>) {
  const fade = useClosingFade(open, onClose);

  return (
    <Dialog
      open={fade.visible}
      onOpenChange={(next) => {
        if (!next && !closeDisabled) fade.dismiss();
      }}
      onOpenChangeComplete={fade.onOpenChangeComplete}
      disablePointerDismissal
    >
      <DialogContent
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
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}
