import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import type { ErrorLogFile } from '@/services/api/logs';
import { formatLogFileMeta } from '../model/logFiles';
import styles from '../LogsPage.module.scss';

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
    return (
      <div className={`error-box ${styles.alert}`} role="alert">
        <span>{error}</span>
        <Button variant="secondary" size="sm" onClick={onReload} disabled={disabled}>
          {t('common.refresh')}
        </Button>
      </div>
    );
  }
  if (loading && files.length === 0) {
    return (
      <div className={styles.fileList} role="status" aria-label={t('common.loading')}>
        {[0, 1, 2].map((index) => (
          <div key={index} className={styles.fileRow}>
            <Skeleton width="42%" height={14} />
          </div>
        ))}
      </div>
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
    <ul className={styles.fileList}>
      {files.map((file) => (
        <li key={file.name} className={styles.fileRow}>
          <div className={styles.fileCopy}>
            <span className={styles.fileName}>{file.name}</span>
            <span className={styles.fileMeta}>{formatLogFileMeta(file)}</span>
          </div>
          <Button variant="ghost" disabled={disabled} onClick={() => onDownload(file.name)}>
            {t('logs.error_logs_download')}
          </Button>
          <Button variant="secondary" disabled={disabled} onClick={() => onOpen(file)}>
            {t('logs.error_logs_open')}
          </Button>
        </li>
      ))}
    </ul>
  );
}
