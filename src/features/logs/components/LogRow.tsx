import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { IconCopy } from '@/components/ui/icons';
import type { LogEntry } from '../model/logSelectors';
import styles from '../LogsPage.module.scss';

const LEVEL_CLASS: Partial<Record<NonNullable<LogEntry['level']>, string>> = {
  warn: styles.levelWarn,
  error: styles.levelError,
  fatal: styles.levelError,
};

export interface LogRowProps {
  line: LogEntry;
  /** Phones: a tap opens the whole line with its actions, instead of hover and tiny targets. */
  compact: boolean;
  onCopyLine: (raw: string) => void;
  onOpenRequestLog: (requestId: string) => void;
}

/** One line: when, how bad, what happened; where it came from last. */
export const LogRow = memo(function LogRow({
  line,
  compact,
  onCopyLine,
  onOpenRequestLog,
}: LogRowProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  const requestLabel = line.requestId ? t('logs.view_request', { id: line.requestId }) : '';

  const cells = (
    <>
      <span className={styles.time}>{line.timestamp?.slice(11) ?? ''}</span>
      <span className={`${styles.level} ${(line.level && LEVEL_CLASS[line.level]) ?? ''}`}>
        {line.level ?? ''}
      </span>
      <span className={styles.what}>
        {typeof line.statusCode === 'number' ? (
          <span className={styles.code}>{line.statusCode}</span>
        ) : null}
        {line.method ? <span className={styles.method}>{line.method}</span> : null}
        {line.path ? <span className={styles.path}>{line.path}</span> : null}
        {line.message ? <span className={styles.message}>{line.message}</span> : null}
        {line.latency ? <span className={styles.latency}>{line.latency}</span> : null}
        {line.ip ? <span className={styles.origin}>{line.ip}</span> : null}
        {line.source ? <span className={styles.origin}>{line.source}</span> : null}
        {!line.requestId ? null : compact ? (
          <span className={styles.origin}>{line.requestId}</span>
        ) : (
          <button
            type="button"
            className={styles.requestId}
            title={requestLabel}
            aria-label={requestLabel}
            onClick={() => onOpenRequestLog(line.requestId!)}
          >
            {line.requestId}
          </button>
        )}
      </span>
    </>
  );

  if (compact) {
    return (
      <div data-log-id={line.id} className={opened ? styles.opened : undefined}>
        <button
          type="button"
          className={styles.logRow}
          aria-expanded={opened}
          onClick={() => setOpened(!opened)}
        >
          {cells}
        </button>
        {opened ? (
          <div className={styles.rowActions}>
            <Button variant="secondary" onClick={() => onCopyLine(line.raw)}>
              {t('logs.copy_line')}
            </Button>
            {line.requestId ? (
              <Button variant="secondary" onClick={() => onOpenRequestLog(line.requestId!)}>
                {t('logs.open_request')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-log-id={line.id}
      className={styles.logRow}
      onDoubleClick={() => onCopyLine(line.raw)}
      title={t('logs.double_click_copy_hint')}
    >
      {cells}
      <button
        type="button"
        className={styles.copy}
        title={t('logs.copy_line')}
        aria-label={t('logs.copy_line')}
        onClick={() => onCopyLine(line.raw)}
      >
        <IconCopy size={14} />
      </button>
    </div>
  );
});
