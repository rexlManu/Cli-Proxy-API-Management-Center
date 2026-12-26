import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ui/Button';
import { IconCopy } from '@/components/ui/icons';
import type { LogEntry } from '../model/logSelectors';

// Class strings are built once, not per row: a log holds thousands of them.
// `group-data-wrap/log` is set on the scroll container while lines wrap.
const ROW =
  'group/row grid grid-cols-[8ch_5ch_minmax(0,1fr)_--spacing(7)] gap-x-4 py-0.5 pr-2 pl-4 whitespace-nowrap text-fg-1 group-data-wrap/log:whitespace-normal pointer-fine:hover:bg-surface-2';
const COMPACT_ROW =
  'grid min-h-11 w-full grid-cols-[8ch_minmax(0,1fr)] content-center gap-x-3 px-3 py-1 text-left whitespace-nowrap text-fg-1';
const WHAT = 'flex min-w-0 gap-x-3 group-data-wrap/log:flex-wrap';
const GROWING = 'group-data-wrap/log:min-w-0 group-data-wrap/log:wrap-anywhere';
const QUIET = 'text-fg-3';

/** Only warnings and failures are coloured. */
const LEVEL_CLASS: Partial<Record<NonNullable<LogEntry['level']>, string>> = {
  warn: 'text-warn',
  error: 'text-negative',
  fatal: 'text-negative',
};

const statusClass = (status: number) =>
  status >= 500
    ? 'font-semibold text-negative'
    : status >= 400
      ? 'font-semibold text-warn'
      : 'font-semibold';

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
      <span className={QUIET}>{line.timestamp?.slice(11) ?? ''}</span>
      <span className={(line.level && LEVEL_CLASS[line.level]) ?? QUIET}>{line.level ?? ''}</span>
      <span
        className={
          !compact
            ? WHAT
            : opened
              ? 'col-span-2 flex min-w-0 flex-wrap gap-x-3 wrap-anywhere'
              : 'col-span-2 flex min-w-0 gap-x-3 overflow-hidden'
        }
      >
        {typeof line.statusCode === 'number' ? (
          <span className={statusClass(line.statusCode)}>{line.statusCode}</span>
        ) : null}
        {/* Fits the usual methods, so the paths start in one column. */}
        {line.method ? <span className="min-w-[4ch]">{line.method}</span> : null}
        {line.path ? <span className={GROWING}>{line.path}</span> : null}
        {line.message ? <span className={GROWING}>{line.message}</span> : null}
        {line.latency ? <span className="min-w-[5ch] text-fg-3">{line.latency}</span> : null}
        {line.ip ? <span className={QUIET}>{line.ip}</span> : null}
        {line.source ? <span className={QUIET}>{line.source}</span> : null}
        {!line.requestId ? null : compact ? (
          <span className={QUIET}>{line.requestId}</span>
        ) : (
          <button
            type="button"
            className="text-brand-hi underline-offset-4 hover:underline"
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
      <div data-log-id={line.id} className={opened ? 'bg-surface-2' : undefined}>
        <button
          type="button"
          className={opened ? cn(COMPACT_ROW, 'whitespace-normal') : COMPACT_ROW}
          aria-expanded={opened}
          onClick={() => setOpened(!opened)}
        >
          {cells}
        </button>
        {opened ? (
          <div className="flex flex-wrap gap-2 px-3 pt-1 pb-3 font-sans">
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
      className={ROW}
      onDoubleClick={() => onCopyLine(line.raw)}
      title={t('logs.double_click_copy_hint')}
    >
      {cells}
      <button
        type="button"
        className="sticky right-2 grid h-5 w-7 place-items-center rounded-xs bg-solid-2 text-fg-2 hover:text-fg-1 pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100"
        title={t('logs.copy_line')}
        aria-label={t('logs.copy_line')}
        onClick={() => onCopyLine(line.raw)}
      >
        <IconCopy size={14} />
      </button>
    </div>
  );
});
