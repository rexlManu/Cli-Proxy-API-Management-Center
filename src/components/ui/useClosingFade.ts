import { useState } from 'react';

/**
 * Lets a dialog fade out before its owner hears that the user closed it, because owners often
 * drop the content at once. Used by Modal and Sheet.
 */
export function useClosingFade(open: boolean, onClose: () => void) {
  const [dismissed, setDismissed] = useState(false);
  if (!open && dismissed) setDismissed(false);

  return {
    visible: open && !dismissed,
    dismiss: () => setDismissed(true),
    onOpenChangeComplete: (visible: boolean) => {
      if (visible || !dismissed) return;
      setDismissed(false);
      onClose();
    },
  };
}
