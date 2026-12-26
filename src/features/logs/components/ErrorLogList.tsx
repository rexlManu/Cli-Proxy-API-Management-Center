import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List, ListRow } from '@/components/ayane/list-row';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { Skeleton } from '@/components/ui/Skeleton';
import type { ErrorLogFile } from '@/services/api/logs';
import { formatLogFileMeta } from '../model/logFiles';

export interface ErrorLogListProps {
  files: readonly ErrorLogFile[];
  loading: boolean;
  error: string;
  /** With request logging on, the server keeps no separate error files. */
  requestLogEnabled: boolean;
  disabled: boolean;
  onOpen: (file: ErrorLogFile) => void;
  onDownload: (name: string) => void;
  onReload: () => void;
}

export function ErrorLogList({
  files,
  loading,
  error,
  requestLogEnabled,
  disabled,
  onOpen,
  onDownload,
  onReload,
}: ErrorLogListProps) {
  const { t } = useTranslation();

  if (error) {
    return <LoadError message={error} onRetry={onReload} disabled={disabled} />;
  }
  if (loading && files.length === 0) {
    return (
      <Card role="status" aria-label={t('common.loading')}>
        {[0, 1, 2].map((index) => (
          <div key={index} className="px-4">
            <Skeleton width="42%" height={14} />
          </div>
        ))}
      </Card>
    );
  }
  if (files.length === 0) {
    return (
      <EmptyState
        title={t('logs.error_logs_empty')}
        description={t(
          requestLogEnabled ? 'logs.error_logs_request_log_enabled' : 'logs.error_logs_description'
        )}
      />
    );
  }
  return (
    <Card className="py-0">
      <List>
        {files.map((file) => (
          <ListRow key={file.name} size="lg" className="flex-wrap gap-y-2">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-md:basis-full">
              <span className="font-mono text-sm wrap-anywhere text-fg-1">{file.name}</span>
              <span className="text-xs text-fg-3 tabular-nums">{formatLogFileMeta(file)}</span>
            </div>
            <Button variant="ghost" disabled={disabled} onClick={() => onDownload(file.name)}>
              {t('logs.error_logs_download')}
            </Button>
            <Button variant="secondary" disabled={disabled} onClick={() => onOpen(file)}>
              {t('logs.error_logs_open')}
            </Button>
          </ListRow>
        ))}
      </List>
    </Card>
  );
}
