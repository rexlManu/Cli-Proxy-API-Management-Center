import { useTranslation } from 'react-i18next';
import { Alert, AlertAction, AlertTitle } from '@/components/ayane/alert';
import { Button } from './Button';

interface LoadErrorProps {
  message: string;
  /** Leave out when trying again cannot help. */
  onRetry?: () => void;
  disabled?: boolean;
}

/** What every page shows when its data did not load. */
export function LoadError({ message, onRetry, disabled }: LoadErrorProps) {
  const { t } = useTranslation();
  return (
    <Alert variant="negative">
      <AlertTitle className="min-w-0 wrap-anywhere">{message}</AlertTitle>
      {onRetry ? (
        <AlertAction>
          <Button variant="secondary" size="sm" onClick={onRetry} disabled={disabled}>
            {t('common.try_again')}
          </Button>
        </AlertAction>
      ) : null}
    </Alert>
  );
}
