import {
  Fragment,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { Button as AyaneButton } from '@/components/ayane/button';
import { Card, CardFooter } from '@/components/ayane/card';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { EmptyState } from '@/components/ayane/empty-state';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { hasOpenDialog } from '@/components/ui/openDialog';
import { IconChevronLeft, IconSearch, IconX } from '@/components/ui/icons';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useAuthStore, useConfigStore, useNotificationStore } from '@/stores';
import { logsApi, LogPreviewTooLargeError, type ErrorLogFile } from '@/services/api/logs';
import { copyToClipboard } from '@/utils/clipboard';
import { getErrorMessage } from '@/utils/helpers';
import { downloadBlob } from '@/utils/download';
import { MANAGEMENT_API_PREFIX } from '@/utils/constants';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ErrorLogList } from './components/ErrorLogList';
import { LogFiltersDialog } from './components/LogFiltersDialog';
import { LogRow } from './components/LogRow';
import { INITIAL_VISIBLE_LINES } from './model/logBuffer';
import { createLogParserCache, searchLogEntries, filterLogEntries } from './model/logSelectors';
import { formatLogFileMeta } from './model/logFiles';
import type { LogState } from './model/logTypes';
import { createLogRequestGuard } from './model/logRequests';
import { errorLogViewerReducer } from './model/errorLogViewer';
import { shouldExitLogFullscreen } from './model/logFullscreen';
import { useLogFilters } from './hooks/useLogFilters';
import { useLogStream } from './hooks/useLogStream';
import { isNearBottom, useLogScroller } from './hooks/useLogScroller';

const INITIAL_DISPLAY_LINES = INITIAL_VISIBLE_LINES;
const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;

type LogView = 'logs' | 'errors';

/** Local calendar day in the log's own format. */
const today = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export function LogsPage() {
  const { t } = useTranslation();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const showNotification = useNotificationStore((state) => state.showNotification);
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const apiBase = useAuthStore((state) => state.apiBase);
  const managementKey = useAuthStore((state) => state.managementKey);
  const config = useConfigStore((state) => state.config);
  const requestLogEnabled = config?.requestLog ?? false;

  const [view, setView] = useState<LogView>('logs');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [hideManagementLogs, setHideManagementLogs] = useLocalStorage(
    'logsPage.hideManagementLogs',
    true
  );
  const [showRawLogs, setShowRawLogs] = useLocalStorage('logsPage.showRawLogs', false);
  const [wrapLogs, setWrapLogs] = useLocalStorage('logsPage.wrapLogs', false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [errorLogs, setErrorLogs] = useState<ErrorLogFile[]>([]);
  const [loadingErrors, setLoadingErrors] = useState(false);
  const [errorLogsError, setErrorLogsError] = useState('');
  const [errorLogViewer, dispatchErrorLogViewer] = useReducer(errorLogViewerReducer, {
    status: 'closed',
  });
  const selectedErrorLog = errorLogViewer.status === 'closed' ? null : errorLogViewer.item;
  const [viewerRequestId, setViewerRequestId] = useState<string | null>(null);
  const [requestLogDownloading, setRequestLogDownloading] = useState(false);
  const [fullscreenLogs, setFullscreenLogs] = useState(false);

  const viewerController = useRef<AbortController | null>(null);
  const [requests] = useState(() => ({
    session: createLogRequestGuard(),
    errors: createLogRequestGuard(),
  }));

  const {
    logBuffer,
    visibleCount,
    setVisibleCount,
    lastUpdated,
    catchingUp,
    wasReset,
    loading,
    clearingLogs,
    error,
    autoRefresh,
    setAutoRefresh,
    cpaNeedsFileLogging,
    showFileLoggingRequired,
    loadLogs,
    clearLogs,
  } = useLogStream({
    active: view === 'logs',
    isFollowing: () => isNearBottom(logViewerRef.current),
    onFollow: () => requestScrollToBottom(),
  });

  const disableControls = connectionStatus !== 'connected';
  const refreshDisabled = disableControls || loading || clearingLogs || cpaNeedsFileLogging;
  const autoRefreshDisabled = disableControls || showFileLoggingRequired;
  const clearDisabled = disableControls || clearingLogs || showFileLoggingRequired;

  const downloadLogs = () => {
    const text = logBuffer.buffer.join('\n');
    downloadBlob({ filename: 'logs.txt', blob: new Blob([text], { type: 'text/plain' }) });
    showNotification(t('logs.download_success'), 'success');
  };

  const loadErrorLogs = async () => {
    if (useAuthStore.getState().connectionStatus !== 'connected') {
      setLoadingErrors(false);
      return;
    }
    const request = requests.errors.invalidate();
    setLoadingErrors(true);
    setErrorLogsError('');
    try {
      const res = await logsApi.fetchErrorLogs();
      if (!requests.errors.isCurrent(request)) return;
      // API 返回 { files: [...] }
      setErrorLogs(Array.isArray(res.files) ? res.files : []);
    } catch (err: unknown) {
      if (!requests.errors.isCurrent(request)) return;
      console.error('Failed to load error logs:', err);
      setErrorLogs([]);
      const message = getErrorMessage(err);
      setErrorLogsError(
        message ? `${t('logs.error_logs_load_error')}: ${message}` : t('logs.error_logs_load_error')
      );
    } finally {
      if (requests.errors.isCurrent(request)) setLoadingErrors(false);
    }
  };

  useHeaderRefresh(() => (view === 'errors' ? loadErrorLogs() : loadLogs(false)));

  const downloadErrorLog = async (name: string) => {
    const session = requests.session.capture();
    try {
      const response = await logsApi.downloadErrorLog(name);
      if (!requests.session.isCurrent(session)) return;
      downloadBlob({ filename: name, blob: new Blob([response.data], { type: 'text/plain' }) });
      showNotification(t('logs.error_log_download_success'), 'success');
    } catch (err: unknown) {
      if (!requests.session.isCurrent(session)) return;
      const message = getErrorMessage(err);
      showNotification(
        `${t('notification.download_failed')}${message ? `: ${message}` : ''}`,
        'error'
      );
    }
  };

  const openErrorLog = useCallback(
    async (item: ErrorLogFile, byRequestId?: string) => {
      setViewerRequestId(byRequestId ?? null);
      viewerController.current?.abort();
      const controller = new AbortController();
      viewerController.current = controller;
      dispatchErrorLogViewer({ type: 'open', item });

      try {
        const text = await logsApi.previewLog(item, byRequestId, controller.signal);
        if (controller.signal.aborted) return;
        dispatchErrorLogViewer({ type: 'ready', text });
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const message =
          byRequestId &&
          typeof err === 'object' &&
          err !== null &&
          'status' in err &&
          err.status === 404
            ? `${t('logs.request_log_missing')} ${getErrorMessage(err)}`
            : err instanceof LogPreviewTooLargeError
              ? t('logs.preview_too_large')
              : getErrorMessage(err);
        dispatchErrorLogViewer({
          type: 'error',
          message: message
            ? `${t('logs.error_log_open_failed')}: ${message}`
            : t('logs.error_log_open_failed'),
        });
      }
    },
    [t]
  );

  const closeErrorLogViewer = () => {
    viewerController.current?.abort();
    dispatchErrorLogViewer({ type: 'close' });
  };

  const copySelectedErrorLog = async () => {
    if (errorLogViewer.status !== 'ready' || !errorLogViewer.text) return;
    const session = requests.session.capture();
    const ok = await copyToClipboard(errorLogViewer.text);
    if (!requests.session.isCurrent(session)) return;
    showNotification(
      ok ? t('logs.error_log_copy_success') : t('logs.copy_failed'),
      ok ? 'success' : 'error'
    );
  };

  useEffect(() => {
    const resetErrors = () => {
      requests.errors.invalidate();
      setErrorLogs([]);
      setLoadingErrors(false);
      setErrorLogsError('');
    };
    const invalidateSession = () => {
      requests.session.invalidate();
      requests.errors.invalidate();
      viewerController.current?.abort();
    };

    // Store subscriptions invalidate synchronously, before a response can beat effect cleanup.
    const unsubscribeAuth = useAuthStore.subscribe((next, previous) => {
      if (
        next.apiBase === previous.apiBase &&
        next.managementKey === previous.managementKey &&
        next.connectionStatus === previous.connectionStatus &&
        next.isAuthenticated === previous.isAuthenticated
      )
        return;
      invalidateSession();
      resetErrors();
      dispatchErrorLogViewer({ type: 'close' });
      setViewerRequestId(null);
      setRequestLogDownloading(false);
    });
    const unsubscribeConfig = useConfigStore.subscribe((next, previous) => {
      if (next.config?.requestLog !== previous.config?.requestLog) resetErrors();
    });
    return () => {
      unsubscribeAuth();
      unsubscribeConfig();
      invalidateSession();
    };
  }, [requests]);

  useEffect(() => {
    if (view !== 'errors') return;
    if (connectionStatus !== 'connected') return;
    void loadErrorLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, connectionStatus, apiBase, managementKey, requestLogEnabled]);

  const [parseEntries] = useState(createLogParserCache);
  const entries = useMemo(() => parseEntries(logBuffer), [logBuffer, parseEntries]);
  const [levelFilter, setLevelFilter] = useState('');
  const trimmedSearchQuery = deferredSearchQuery.trim();
  const isSearching = trimmedSearchQuery.length > 0;
  const parsedSearchLines = useMemo(
    () => searchLogEntries(entries, trimmedSearchQuery, hideManagementLogs),
    [entries, trimmedSearchQuery, hideManagementLogs]
  );

  const filters = useLogFilters({ parsedLines: parsedSearchLines });

  const filteredParsedLines = useMemo(
    () =>
      filterLogEntries(parsedSearchLines, {
        methods: filters.methodFilterSet,
        statuses: filters.statusFilterSet,
        paths: filters.pathFilterSet,
        level: levelFilter,
      }),
    [
      parsedSearchLines,
      filters.methodFilterSet,
      filters.statusFilterSet,
      filters.pathFilterSet,
      levelFilter,
    ]
  );
  const filteredLines = useMemo(
    () => filteredParsedLines.map((line) => line.raw),
    [filteredParsedLines]
  );
  const logState = useMemo<LogState>(
    () => ({
      buffer: filteredLines,
      visibleFrom: Math.max(0, filteredLines.length - visibleCount),
    }),
    [filteredLines, visibleCount]
  );
  const setLogState: Dispatch<SetStateAction<LogState>> = (update) => {
    const next = typeof update === 'function' ? update(logState) : update;
    setVisibleCount(next.buffer.length - next.visibleFrom);
  };
  useEffect(() => {
    setVisibleCount(INITIAL_DISPLAY_LINES);
  }, [
    setVisibleCount,
    trimmedSearchQuery,
    hideManagementLogs,
    levelFilter,
    filters.methodFilterSet,
    filters.statusFilterSet,
    filters.pathFilterSet,
  ]);
  const parsedVisibleLines = filteredParsedLines.slice(logState.visibleFrom);

  const {
    canLoadMore,
    handleLogScroll,
    logViewerRef,
    requestScrollToBottom,
    isFollowing,
    resumeFollowing,
    pendingLines,
    historyEvicted,
  } = useLogScroller({
    logState,
    setLogState,
    bufferStart: logBuffer.bufferStart,
    loading,
    isSearching,
    filteredLineCount: filteredLines.length,
    hasStructuredFilters: filters.hasStructuredFilters,
    showRawLogs,
    wrapLogs,
    fullscreen: fullscreenLogs,
  });

  const copyLogLine = useCallback(
    async (raw: string) => {
      const ok = await copyToClipboard(raw);
      if (ok) {
        showNotification(t('logs.copy_success'), 'success');
      } else {
        showNotification(t('logs.copy_failed'), 'error');
      }
    },
    [showNotification, t]
  );

  const handleCopyLogLine = useCallback(
    (raw: string) => {
      void copyLogLine(raw);
    },
    [copyLogLine]
  );
  const handleOpenRequestLog = useCallback(
    (requestId: string) => {
      void openErrorLog({ name: `request-${requestId}.log` }, requestId);
    },
    [openErrorLog]
  );
  const downloadRequestLog = async (id: string) => {
    const session = requests.session.capture();
    setRequestLogDownloading(true);
    try {
      const response = await logsApi.downloadRequestLogById(id);
      if (!requests.session.isCurrent(session)) return;
      downloadBlob({
        filename: `request-${id}.log`,
        blob: new Blob([response.data], { type: 'text/plain' }),
      });
      showNotification(t('logs.request_log_download_success'), 'success');
    } catch (err: unknown) {
      if (!requests.session.isCurrent(session)) return;
      const message = getErrorMessage(err);
      showNotification(
        `${t('notification.download_failed')}${message ? `: ${message}` : ''}`,
        'error'
      );
    } finally {
      if (requests.session.isCurrent(session)) setRequestLogDownloading(false);
    }
  };

  useEffect(() => {
    if (!fullscreenLogs) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (!shouldExitLogFullscreen(event, hasOpenDialog())) return;
      setFullscreenLogs(false);
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [fullscreenLogs]);

  const showErrors = () => {
    setFullscreenLogs(false);
    setView('errors');
  };

  const activeFilters = [
    ...filters.methodFilters,
    ...filters.statusFilters.map((group) => t(`logs.filter_status_${group}`)),
    ...filters.pathFilters,
  ];
  const isLive = autoRefresh && !disableControls;
  const statusText = [
    t(
      isLive
        ? catchingUp
          ? 'logs.read_status_catching_up'
          : 'logs.read_status_live'
        : 'logs.read_status_paused'
    ),
    t('logs.buffer_scope', { count: logBuffer.buffer.length, matched: filteredLines.length }),
    ...(lastUpdated
      ? [
          t('logs.last_updated', {
            time: new Date(lastUpdated).toLocaleTimeString(undefined, { hourCycle: 'h23' }),
          }),
        ]
      : []),
  ].join(' · ');

  const renderLines = () => {
    if (loading && logBuffer.buffer.length === 0) {
      return (
        <div
          className="flex flex-1 flex-col gap-3 p-4"
          role="status"
          aria-label={t('logs.loading')}
        >
          {[62, 48, 70, 54, 66, 44].map((width) => (
            <Skeleton key={width} width={`${width}%`} height={12} />
          ))}
        </div>
      );
    }
    if (showFileLoggingRequired) {
      return (
        <EmptyState
          bare
          className="m-auto"
          title={t('logs.file_logging_required_title')}
          description={t(
            cpaNeedsFileLogging
              ? 'logs.cpa_file_logging_required_desc'
              : 'logs.file_logging_required_desc'
          )}
          action={
            <AyaneButton
              variant="primary"
              nativeButton={false}
              render={<a href="#/config?field=loggingToFile" />}
            >
              {t('logs.open_logging_setting')}
            </AyaneButton>
          }
        />
      );
    }
    if (logBuffer.buffer.length === 0) {
      return (
        <EmptyState
          bare
          className="m-auto"
          title={t('logs.empty_title')}
          description={t('logs.empty_desc')}
        />
      );
    }
    if (filteredLines.length === 0) {
      return (
        <EmptyState
          bare
          className="m-auto"
          title={t('logs.search_empty_title')}
          description={t('logs.search_empty_desc')}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearchQuery('');
                setLevelFilter('');
                filters.clearStructuredFilters();
              }}
            >
              {t('logs.clear_filters')}
            </Button>
          }
        />
      );
    }
    return (
      <div
        ref={logViewerRef}
        className="group/log min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain font-mono text-xs leading-5 tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        // useLogScroller keeps the reading position itself; the browser must not correct it twice.
        style={{ overflowAnchor: 'none', scrollbarGutter: 'stable' }}
        data-wrap={wrapLogs || undefined}
        onScroll={handleLogScroll}
        tabIndex={0}
        role="region"
        aria-label={t('logs.log_content')}
        aria-busy={loading}
      >
        {canLoadMore ? (
          <div className="px-2 pt-1 font-sans">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setVisibleCount((count) => Math.min(filteredLines.length, count + 200))
              }
            >
              {t('logs.filter_load_more')}
            </Button>
          </div>
        ) : null}
        {showRawLogs ? (
          <pre
            className="px-4 py-2 whitespace-pre text-fg-1 group-data-wrap/log:wrap-anywhere group-data-wrap/log:whitespace-pre-wrap"
            spellCheck={false}
          >
            {parsedVisibleLines.map((line) => (
              <span key={line.id} data-log-id={line.id} className="block">
                {line.raw || '\u00a0'}
              </span>
            ))}
          </pre>
        ) : (
          <div className="w-max min-w-full py-2 group-data-wrap/log:w-auto max-md:w-auto">
            {parsedVisibleLines.map((line, index) => {
              const day = line.timestamp?.slice(0, 10);
              const previousDay = parsedVisibleLines[index - 1]?.timestamp?.slice(0, 10);
              return (
                <Fragment key={line.id}>
                  {day && day !== previousDay && (index > 0 || day !== today()) ? (
                    <div className="px-4 pt-3 pb-1 font-semibold text-fg-3 max-md:px-3">{day}</div>
                  ) : null}
                  <LogRow
                    line={line}
                    compact={isMobile}
                    onCopyLine={handleCopyLogLine}
                    onOpenRequestLog={handleOpenRequestLog}
                  />
                </Fragment>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {view === 'errors' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-panels">
          <PageHeader
            title={t('logs.error_logs_modal_title')}
            actions={
              <Button variant="secondary" onClick={() => setView('logs')}>
                <IconChevronLeft size={16} />
                {t('common.back')}
              </Button>
            }
          />
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
            <ErrorLogList
              files={errorLogs}
              loading={loadingErrors}
              error={errorLogsError}
              requestLogEnabled={requestLogEnabled}
              disabled={disableControls}
              onOpen={(file) => void openErrorLog(file)}
              onDownload={(name) => void downloadErrorLog(name)}
              onReload={() => void loadErrorLogs()}
            />
          </div>
        </div>
      ) : (
        <div
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col gap-3 max-md:gap-2',
            fullscreenLogs && 'fixed inset-0 z-40 bg-solid-1 px-4 pt-safe pb-safe max-md:px-2'
          )}
        >
          <PageHeader
            title={t('logs.title')}
            actions={
              <>
                {/* Wide enough for both labels, so the toolbar does not shift. */}
                <Button
                  variant="secondary"
                  className="min-w-24"
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  disabled={autoRefreshDisabled}
                >
                  {t(autoRefresh ? 'logs.pause' : 'logs.go_live')}
                </Button>
                <ActionMenu
                  label={t('logs.more_actions')}
                  items={[
                    {
                      label: t('logs.refresh_button'),
                      onSelect: () => void loadLogs(false),
                      disabled: refreshDisabled,
                    },
                    { label: t('logs.filter_panel_title'), onSelect: () => setFiltersOpen(true) },
                    { label: t('logs.error_logs_modal_title'), onSelect: showErrors },
                    'separator',
                    {
                      label: t('logs.wrap_lines'),
                      checked: wrapLogs,
                      onSelect: () => setWrapLogs(!wrapLogs),
                    },
                    {
                      label: t('logs.show_raw_logs'),
                      checked: showRawLogs,
                      onSelect: () => setShowRawLogs(!showRawLogs),
                    },
                    {
                      label: t('logs.hide_management_logs', { prefix: MANAGEMENT_API_PREFIX }),
                      checked: hideManagementLogs,
                      onSelect: () => setHideManagementLogs(!hideManagementLogs),
                    },
                    'separator',
                    {
                      label: t(
                        fullscreenLogs ? 'logs.exit_fullscreen_button' : 'logs.fullscreen_button'
                      ),
                      onSelect: () => setFullscreenLogs(!fullscreenLogs),
                    },
                    {
                      label: t('logs.download_cached'),
                      onSelect: downloadLogs,
                      disabled: logBuffer.buffer.length === 0,
                    },
                    {
                      label: t('logs.clear_button'),
                      onSelect: () => void clearLogs(),
                      disabled: clearDisabled,
                      danger: true,
                    },
                  ]}
                />
              </>
            }
          />

          <div role="search" className="flex items-center gap-2">
            <InputGroup className="min-w-0 flex-1 md:max-w-[480px]">
              <InputGroupAddon>
                <IconSearch size={14} />
              </InputGroupAddon>
              <InputGroupInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('logs.search_placeholder')}
                aria-label={t('logs.search_placeholder')}
              />
              {searchQuery ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setSearchQuery('')}
                    title={t('logs.clear_search')}
                    aria-label={t('logs.clear_search')}
                  >
                    <IconX size={14} />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
            <Select
              className="w-32 shrink-0"
              fullWidth={false}
              dropdownMinWidth={120}
              value={levelFilter}
              onChange={setLevelFilter}
              ariaLabel={t('logs.level_filter')}
              options={[
                { value: '', label: t('logs.all_levels') },
                ...LEVELS.map((level) => ({ value: level, label: level })),
              ]}
            />
          </div>

          {activeFilters.length > 0 ? (
            <div className="flex items-center gap-2 text-sm text-fg-2">
              <p className="min-w-0 wrap-anywhere">{activeFilters.join(', ')}</p>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={filters.clearStructuredFilters}
              >
                {t('logs.clear_filters')}
              </Button>
            </div>
          ) : null}
          {error ? (
            <LoadError
              message={error}
              onRetry={() => void loadLogs(false)}
              disabled={refreshDisabled}
            />
          ) : null}

          <Card className="min-h-0 flex-1 gap-0 overflow-hidden py-0">
            {/* Everything that appears while reading floats over the log, so its height never changes. */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {renderLines()}
              {wasReset || historyEvicted ? (
                <p
                  className="absolute top-3 right-5 z-2 max-w-[min(420px,calc(100%-40px))] ay-float px-3 py-2 text-sm text-fg-1"
                  role="status"
                >
                  {t(historyEvicted ? 'logs.history_evicted' : 'logs.cursor_reset_notice')}
                </p>
              ) : null}
              {!isFollowing && filteredLines.length > 0 ? (
                <div className="absolute bottom-4 left-1/2 z-2 -translate-x-1/2 ay-float whitespace-nowrap">
                  <Button variant="ghost" onClick={resumeFollowing}>
                    {pendingLines > 0
                      ? t('logs.resume_following', { count: pendingLines })
                      : t('logs.back_to_latest')}
                  </Button>
                </div>
              ) : null}
            </div>
            <CardFooter className="py-2 text-xs text-fg-3 tabular-nums">
              <p role="status">{statusText}</p>
            </CardFooter>
          </Card>
        </div>
      )}

      <LogFiltersDialog
        open={filtersOpen}
        filters={filters}
        onClose={() => setFiltersOpen(false)}
      />

      <Modal
        open={errorLogViewer.status !== 'closed'}
        onClose={closeErrorLogViewer}
        title={selectedErrorLog?.name ?? t('logs.error_log_view_title')}
        width={960}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => void copySelectedErrorLog()}
              disabled={errorLogViewer.status !== 'ready' || !errorLogViewer.text}
            >
              {t('common.copy')}
            </Button>
            <Button
              onClick={() => {
                if (viewerRequestId) void downloadRequestLog(viewerRequestId);
                else if (selectedErrorLog) void downloadErrorLog(selectedErrorLog.name);
              }}
              loading={requestLogDownloading}
              disabled={errorLogViewer.status === 'closed' || errorLogViewer.status === 'loading'}
            >
              {t('logs.error_logs_download')}
            </Button>
          </>
        }
      >
        <div className="flex min-h-0 flex-col gap-3">
          {selectedErrorLog && formatLogFileMeta(selectedErrorLog) ? (
            <p className="text-xs text-fg-3 tabular-nums">{formatLogFileMeta(selectedErrorLog)}</p>
          ) : null}
          {errorLogViewer.status === 'error' ? (
            <Alert variant="negative">
              <AlertTitle className="min-w-0 wrap-anywhere">{errorLogViewer.message}</AlertTitle>
            </Alert>
          ) : null}
          {errorLogViewer.status === 'loading' ? (
            <p className="text-sm text-fg-3" role="status">
              {t('common.loading')}
            </p>
          ) : null}
          {errorLogViewer.status === 'ready' ? (
            errorLogViewer.text ? (
              <pre
                className="max-h-[58dvh] overflow-auto rounded-sm ay-well p-3 font-mono text-xs leading-5 whitespace-pre text-fg-1 tabular-nums"
                spellCheck={false}
                tabIndex={0}
              >
                {errorLogViewer.text}
              </pre>
            ) : (
              <p className="text-sm text-fg-3">{t('logs.error_log_empty_content')}</p>
            )
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
