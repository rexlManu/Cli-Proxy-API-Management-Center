import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ayane/alert-dialog';
import { Button } from '@/components/ui/Button';
import { useNotificationStore } from '@/stores';

/** Shows what `showConfirmation` of the notification store asks. Mounted once, in App. */
export function ConfirmationModal() {
  const { t } = useTranslation();
  const { isOpen, isLoading, options } = useNotificationStore((state) => state.confirmation);
  const hideConfirmation = useNotificationStore((state) => state.hideConfirmation);
  const setConfirmationLoading = useNotificationStore((state) => state.setConfirmationLoading);
  // The store drops the options at once; the last ones stay on screen for the fade.
  const [shown, setShown] = useState(options);
  if (options && options !== shown) setShown(options);

  const handleConfirm = async () => {
    try {
      setConfirmationLoading(true);
      await options?.onConfirm();
      hideConfirmation();
    } catch (error) {
      console.error('Confirmation action failed:', error);
      // The caller reports its own errors; the question stays open.
    } finally {
      setConfirmationLoading(false);
    }
  };

  const handleCancel = () => {
    if (isLoading) return;
    options?.onCancel?.();
    hideConfirmation();
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => !next && handleCancel()}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <AlertDialogHeader>
          {shown?.title ? <AlertDialogTitle>{shown.title}</AlertDialogTitle> : null}
          <AlertDialogDescription render={<div />} className="wrap-anywhere whitespace-pre-line">
            {shown?.message}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="ghost" onClick={handleCancel} disabled={!isOpen || isLoading}>
            {shown?.cancelText || t('common.cancel')}
          </Button>
          <Button
            variant={shown?.variant ?? 'primary'}
            onClick={handleConfirm}
            disabled={!isOpen}
            loading={isLoading}
          >
            {shown?.confirmText || t('common.confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
