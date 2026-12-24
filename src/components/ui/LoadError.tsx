import { useTranslation } from 'react-i18next';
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
    <div className="error-box load-error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} disabled={disabled}>
          {t('common.try_again')}
        </Button>
      )}
    </div>
  );
}
