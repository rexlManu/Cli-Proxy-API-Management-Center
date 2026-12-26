import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { authFilesApi } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { EmptyState } from '@/components/ayane/empty-state';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { Skeleton } from '@/components/ayane/skeleton';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { PageHeader } from '@/components/ui/PageHeader';
import { IconRefreshCw, IconSearch, IconX } from '@/components/ui/icons';
import { StackedColumns } from '@/components/ui/StackedColumns';
import { readCardLayout, writeCardLayout, type CardLayout } from '@/components/ui/cardLayout';
import { ExternalAccounts } from '@/features/externalProxies/components/ExternalAccounts';
import { useExternalSources } from '@/features/externalProxies/useExternalSources';
import type { ExternalSeat } from '@/services/api/externalProxies';
import { ProviderTabs } from '@/features/authFiles/components/ProviderTabs';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useNow } from '@/hooks/useNow';
import { useAuthStore, useQuotaStore } from '@/stores';
import type { AuthFileItem } from '@/types';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import { QuotaCard } from './components/QuotaCard';
import { QuotaForecast } from './components/QuotaForecast';
import { QuotaList, QuotaProviderList } from './components/QuotaList';
import type { QuotaListLayout } from './components/listLayout';
import { QuotaRow } from './components/QuotaRow';
import { QuotaViewMenu } from './components/QuotaViewMenu';
import { maskQuotaEmail } from './ledger';
import {
  QUOTA_CARD_LAYOUT_KEY,
  QUOTA_COMPACT_COLUMNS,
  QUOTA_PAGE_SIZE,
  QUOTA_SEARCH_MIN_ACCOUNTS,
  QUOTA_CARD_COLUMNS,
  QUOTA_TAB_ORDER,
  type QuotaGrouping,
  type QuotaSortMode,
  type QuotaTabId,
} from './constants';
import {
  buildTabCounts,
  canRefreshQuotaAfterList,
  classifyQuotaFiles,
  filterEntriesByTab,
  filterEntriesBySearch,
  groupEntriesByProvider,
  paginate,
  sortQuotaEntries,
  type QuotaFileEntry,
  type QuotaStates,
} from './logic';
import { nextRecoveryMs } from './resetSchedule';
import { QUOTA_ADAPTERS, getQuotaSetter, type QuotaCardState } from './providers';
import {
  codexCreditOverageKey,
  countCodexCreditOverageKeys,
} from './providers/codex/creditOverage';
import type { QuotaProviderType } from './providers/types';
import { useLastReadings } from './hooks/useLastReadings';
import { useQuotaAutoLoad } from './hooks/useQuotaAutoLoad';
import { useQuotaActions } from './hooks/useQuotaActions';
import { useQuotaBatchLoader } from './hooks/useQuotaBatchLoader';
import { readQuotaUiState, writeQuotaUiState } from './uiState';

const SKELETON_COUNT = 3;
const NO_FILES: AuthFileItem[] = [];

export function QuotaPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const connectionStatus = useAuthStore((state) => state.connectionStatus);

  const [view, setView] = useLocalStorage<'ledger' | 'cards'>('quotaPage.view', 'ledger');
  const [grouping, setGrouping] = useLocalStorage<QuotaGrouping>('quotaPage.grouping', 'provider');
  const grouped = view === 'ledger' && grouping === 'provider';
  const [showEmails, setShowEmails] = useLocalStorage('quotaPage.showEmails', true);
  const displayNameFor = useCallback(
    (name: string) => (showEmails ? name : maskQuotaEmail(name)),
    [showEmails]
  );
  const [loadedFiles, setFiles] = useState<AuthFileItem[]>(NO_FILES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storedTab, setTab] = useState<QuotaTabId>(() => readQuotaUiState()?.tab ?? 'all');
  const [sortMode, setSortMode] = useState<QuotaSortMode>(
    () => readQuotaUiState()?.sortMode ?? 'default'
  );
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState<CardLayout>(() => readCardLayout(QUOTA_CARD_LAYOUT_KEY));
  // Compact cards the user opened to full size; not persisted.
  const [expandedCards, setExpandedCards] = useState<ReadonlySet<string>>(() => new Set());
  const searchInputRef = useRef<HTMLInputElement>(null);

  const disableControls = connectionStatus !== 'connected';

  const sessionGeneration = useQuotaStore((state) => state.cacheGeneration);
  const [filesGeneration, setFilesGeneration] = useState<number | null>(null);
  const listRequestRef = useRef(0);
  const loadFiles = useCallback(async () => {
    const requestId = ++listRequestRef.current;
    if (connectionStatus !== 'connected') {
      setFiles(NO_FILES);
      setFilesGeneration(null);
      setLoading(false);
      return;
    }
    const isCurrent = () =>
      requestId === listRequestRef.current &&
      sessionGeneration === useQuotaStore.getState().cacheGeneration;
    setLoading(true);
    setError('');
    try {
      const data = await authFilesApi.list();
      if (!isCurrent()) return;
      setFiles(data?.files || []);
      setFilesGeneration(sessionGeneration);
    } catch (err: unknown) {
      if (!isCurrent()) return;
      const message = err instanceof Error ? err.message : t('notification.refresh_failed');
      setError(message);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [connectionStatus, sessionGeneration, t]);

  useEffect(() => {
    void loadFiles();
    return () => {
      listRequestRef.current += 1;
    };
  }, [loadFiles]);

  const antigravityQuota = useQuotaStore((state) => state.antigravityQuota);
  const claudeQuota = useQuotaStore((state) => state.claudeQuota);
  const codexQuota = useQuotaStore((state) => state.codexQuota);
  const devinQuota = useQuotaStore((state) => state.devinQuota);
  const kimiQuota = useQuotaStore((state) => state.kimiQuota);
  const copilotQuota = useQuotaStore((state) => state.copilotQuota);
  const googleUltraQuota = useQuotaStore((state) => state.googleUltraQuota);
  const metaQuota = useQuotaStore((state) => state.metaQuota);
  const pluginQuota = useQuotaStore((state) => state.pluginQuota);
  const xaiQuota = useQuotaStore((state) => state.xaiQuota);

  const quotaByType = useMemo<QuotaStates>(
    () =>
      ({
        antigravity: antigravityQuota,
        claude: claudeQuota,
        codex: codexQuota,
        devin: devinQuota,
        kimi: kimiQuota,
        copilot: copilotQuota,
        'google-ultra': googleUltraQuota,
        meta: metaQuota,
        plugin: pluginQuota,
        xai: xaiQuota,
      }) as unknown as QuotaStates,
    [
      antigravityQuota,
      claudeQuota,
      codexQuota,
      devinQuota,
      kimiQuota,
      copilotQuota,
      googleUltraQuota,
      metaQuota,
      pluginQuota,
      xaiQuota,
    ]
  );

  const getQuota = useCallback(
    (entry: QuotaFileEntry): QuotaCardState | undefined =>
      quotaByType[entry.type][getQuotaCacheKey(entry.file)],
    [quotaByType]
  );
  const readings = useLastReadings(quotaByType);
  const getReading = useCallback(
    (entry: QuotaFileEntry): QuotaCardState | undefined =>
      readings[entry.type][getQuotaCacheKey(entry.file)],
    [readings]
  );
  // Only sorted views need the shared minute clock.
  const tick = useNow(sortMode !== 'default');
  const sortNow = sortMode === 'default' ? 0 : tick;

  // A refresh keeps the accounts on screen. Another connection starts with an empty list.
  const listReady = filesGeneration === sessionGeneration;
  const files = listReady ? loadedFiles : NO_FILES;
  const entries = useMemo(() => classifyQuotaFiles(files), [files]);
  const tabCounts = useMemo(() => buildTabCounts(entries), [entries]);
  const usedProviders = QUOTA_TAB_ORDER.filter((type) => tabCounts[type] > 0);
  // The tab of a provider whose last account is gone falls back to all accounts.
  const tab = storedTab === 'all' || tabCounts[storedTab] > 0 ? storedTab : 'all';
  // Account-level settings span every page and tab, so count over all entries.
  const codexCreditOverageCounts = useMemo(
    () =>
      countCodexCreditOverageKeys(
        entries.filter((entry) => entry.type === 'codex').map((entry) => entry.file)
      ),
    [entries]
  );
  const filteredEntries = useMemo(
    () => filterEntriesBySearch(filterEntriesByTab(entries, tab), search),
    [entries, tab, search]
  );
  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const resolveNextRecovery = useCallback(
    (entry: QuotaFileEntry) => nextRecoveryMs(entry.type, getReading(entry), sortNow),
    [getReading, sortNow]
  );
  // Sort before pagination so reset order applies to the whole list.
  const sortedEntries = useMemo(() => {
    const sorted = sortQuotaEntries(filteredEntries, sortMode, resolveNextRecovery);
    return grouped ? groupEntriesByProvider(sorted) : sorted;
  }, [filteredEntries, grouped, sortMode, resolveNextRecovery]);

  const { pageItems, currentPage, totalPages } = useMemo(
    () => paginate(sortedEntries, page, QUOTA_PAGE_SIZE),
    [sortedEntries, page]
  );

  const handleTabChange = useCallback((next: string) => {
    setTab(next as QuotaTabId);
    setPage(1);
    writeQuotaUiState({ tab: next as QuotaTabId });
  }, []);

  const handleSortModeChange = useCallback((next: QuotaSortMode) => {
    setSortMode(next);
    setPage(1);
    writeQuotaUiState({ sortMode: next });
  }, []);

  const handleLayoutChange = useCallback((next: CardLayout) => {
    setLayout(next);
    writeCardLayout(QUOTA_CARD_LAYOUT_KEY, next);
  }, []);

  const toggleExpandedCard = useCallback((key: string) => {
    setExpandedCards((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  const failedCount = entries.filter((entry) => getQuota(entry)?.status === 'error').length;

  useEffect(() => {
    if (loading || error || filesGeneration !== sessionGeneration) return;
    const survivorsByType = new Map<QuotaProviderType, Set<string>>(
      QUOTA_TAB_ORDER.map((type) => [type, new Set<string>()])
    );
    entries.forEach((entry) => survivorsByType.get(entry.type)?.add(getQuotaCacheKey(entry.file)));

    QUOTA_TAB_ORDER.forEach((type) => {
      const survivors = survivorsByType.get(type) ?? new Set<string>();
      const setQuota = getQuotaSetter(QUOTA_ADAPTERS[type]);
      setQuota((prev) => {
        const staleKeys = Object.keys(prev).filter((name) => !survivors.has(name));
        if (staleKeys.length === 0) return prev;
        const next = { ...prev };
        staleKeys.forEach((name) => delete next[name]);
        return next;
      });
    });
  }, [entries, error, filesGeneration, loading, sessionGeneration]);

  const now = useNow();
  const { sources, reload: reloadSources } = useExternalSources();
  const inTab = (seat: ExternalSeat) => tab === 'all' || seat.provider === tab;

  const { batchLoading, loadQuota } = useQuotaBatchLoader();
  const { resettingQuotaName, refreshQuota, resetQuota } = useQuotaActions(disableControls);

  const pendingRefreshRef = useRef<number | null>(null);
  const prevLoadingRef = useRef(loading);
  // Reload files first, then refresh quotas on this page after the list completes.
  const handleRefreshPage = useCallback(() => {
    if (disableControls) return;
    pendingRefreshRef.current = sessionGeneration;
    void loadFiles();
    void reloadSources();
  }, [disableControls, loadFiles, reloadSources, sessionGeneration]);

  useHeaderRefresh(handleRefreshPage);

  useEffect(() => {
    const wasLoading = prevLoadingRef.current;
    prevLoadingRef.current = loading;

    const requestedSession = pendingRefreshRef.current;
    if (requestedSession === null) return;
    if (requestedSession !== sessionGeneration) {
      pendingRefreshRef.current = null;
      return;
    }
    if (loading || !wasLoading) return;

    pendingRefreshRef.current = null;
    if (
      canRefreshQuotaAfterList(
        requestedSession,
        sessionGeneration,
        filesGeneration,
        Boolean(error),
        disableControls
      )
    ) {
      void loadQuota(pageItems);
    }
  }, [disableControls, error, filesGeneration, loading, loadQuota, pageItems, sessionGeneration]);

  useQuotaAutoLoad(
    pageItems,
    getQuota,
    disableControls ||
      loading ||
      batchLoading ||
      Boolean(error) ||
      filesGeneration !== sessionGeneration,
    loadQuota
  );

  const canUseActions = !disableControls && listReady;

  // Kept until the next result, so the page does not jump while a refresh runs.
  const [reportedFailures, setReportedFailures] = useState(0);
  if (!batchLoading && reportedFailures !== failedCount) setReportedFailures(failedCount);
  const refreshing = loading || batchLoading;
  const initialLoading = !listReady && !disableControls && !error;
  const searching = search.trim() !== '';
  const showSearch = entries.length >= QUOTA_SEARCH_MIN_ACCOUNTS || search !== '';
  const cardKey = (entry: QuotaFileEntry) => `${entry.type}:${getQuotaCacheKey(entry.file)}`;

  const accountProps = (entry: QuotaFileEntry) => ({
    entry,
    showEmails,
    quota: getQuota(entry),
    shown: getReading(entry),
    canRefresh: canUseActions && !entry.file.disabled,
    resetting: resettingQuotaName === getQuotaCacheKey(entry.file),
    creditOverageSharedCount:
      entry.type === 'codex'
        ? codexCreditOverageCounts.get(codexCreditOverageKey(entry.file) ?? '')
        : undefined,
    onRefresh: () => void refreshQuota(entry.file, QUOTA_ADAPTERS[entry.type]),
    onReset: () => resetQuota(entry.file, QUOTA_ADAPTERS[entry.type]),
  });
  const renderRow = (entry: QuotaFileEntry, rowLayout: QuotaListLayout) => (
    <QuotaRow key={cardKey(entry)} layout={rowLayout} {...accountProps(entry)} />
  );

  return (
    <div className="flex flex-col gap-panels">
      <PageHeader
        title={t('quota_management.title')}
        meta={
          // Always in the page, so a screen reader announces the change.
          <p role="status">
            {reportedFailures > 0 ? (
              <span className="text-negative">
                {t('quota_management.meta_failed', {
                  failed: reportedFailures,
                  total: entries.length,
                })}
              </span>
            ) : null}
            {batchLoading ? (
              <span className="sr-only">{t('quota_management.meta_checking')}</span>
            ) : null}
          </p>
        }
        actions={
          <>
            {entries.length > 0 ? (
              <>
                <SegmentedControl
                  aria-label={t('quota_management.view_label')}
                  value={view}
                  onValueChange={setView}
                  options={(['ledger', 'cards'] as const).map((value) => ({
                    value,
                    label: t(`quota_management.view_${value}`),
                  }))}
                />
                <QuotaViewMenu
                  layout={view === 'cards' ? layout : null}
                  onLayoutChange={handleLayoutChange}
                  grouping={view === 'ledger' && usedProviders.length > 1 ? grouping : null}
                  onGroupingChange={setGrouping}
                  sortMode={sortMode}
                  onSortModeChange={handleSortModeChange}
                  showEmails={showEmails}
                  onShowEmailsChange={setShowEmails}
                />
              </>
            ) : null}
            <Button
              onClick={handleRefreshPage}
              disabled={disableControls || refreshing}
              aria-busy={refreshing}
            >
              <IconRefreshCw
                aria-hidden="true"
                className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined}
              />
              {/* Only the accounts on this page are checked again. */}
              {t(totalPages > 1 ? 'quota_management.refresh_page_quotas' : 'common.refresh')}
            </Button>
          </>
        }
      />

      {usedProviders.length > 1 || showSearch ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {usedProviders.length > 1 ? (
            <div className="min-w-0 flex-1 max-md:basis-full">
              <ProviderTabs
                types={['all', ...usedProviders]}
                counts={tabCounts}
                active={tab}
                onChange={handleTabChange}
              />
            </div>
          ) : null}
          {showSearch ? (
            <InputGroup className="md:w-60">
              <InputGroupAddon>
                <IconSearch size={16} aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                ref={searchInputRef}
                type="search"
                className="[&::-webkit-search-cancel-button]:appearance-none"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder={t('quota_management.search_label')}
                aria-label={t('quota_management.search_label')}
              />
              {search ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t('quota_management.search_clear')}
                    title={t('quota_management.search_clear')}
                    onClick={() => {
                      handleSearchChange('');
                      searchInputRef.current?.focus();
                    }}
                  >
                    <IconX aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <LoadError message={error} onRetry={handleRefreshPage} disabled={refreshing} />
      ) : null}

      {initialLoading ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-panels">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <Skeleton key={index} className="h-36 rounded-md" />
          ))}
        </div>
      ) : filteredEntries.length === 0 ? (
        error ? null : (
          <EmptyState
            title={t(
              searching ? 'quota_management.search_empty_title' : 'quota_management.empty_title'
            )}
            description={t(
              searching ? 'quota_management.search_empty_desc' : 'quota_management.empty_desc'
            )}
            action={
              searching ? (
                <Button variant="secondary" onClick={() => handleSearchChange('')}>
                  {t('quota_management.search_clear')}
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate('/oauth')}>
                  {t('quota_management.empty_action')}
                </Button>
              )
            }
          />
        )
      ) : view === 'cards' ? (
        // One container for every card layout, so switching layouts never remounts the cards.
        <StackedColumns
          stacked={layout !== 'even'}
          {...(layout === 'compact' ? QUOTA_COMPACT_COLUMNS : QUOTA_CARD_COLUMNS)}
          items={pageItems.map((entry) => {
            const key = cardKey(entry);
            return {
              key,
              node: (
                <QuotaCard
                  {...accountProps(entry)}
                  glance={layout === 'compact' ? !expandedCards.has(key) : undefined}
                  onToggleGlance={() => toggleExpandedCard(key)}
                />
              ),
              settled: getQuota(entry)?.status !== 'loading',
            };
          })}
        />
      ) : grouped ? (
        usedProviders
          .filter((provider) => pageItems.some(({ type }) => type === provider))
          .map((provider) => (
            <QuotaProviderList
              key={provider}
              provider={provider}
              entries={pageItems.filter(({ type }) => type === provider)}
              allEntries={filteredEntries}
              quotaFor={getReading}
              renderRow={renderRow}
            />
          ))
      ) : (
        <QuotaList entries={pageItems} renderRow={renderRow} />
      )}

      {totalPages > 1 ? (
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
          >
            {t('auth_files.pagination_prev')}
          </Button>
          <span className="text-fg-3 tabular-nums">
            {t('auth_files.pagination_info', {
              current: currentPage,
              total: totalPages,
              count: filteredEntries.length,
            })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
          >
            {t('auth_files.pagination_next')}
          </Button>
        </nav>
      ) : null}

      {searching ? null : (
        <ExternalAccounts
          sources={sources}
          nowMs={now}
          filter={inTab}
          displayName={displayNameFor}
        />
      )}

      {filteredEntries.length > 0 ? (
        <QuotaForecast
          key={sessionGeneration}
          entries={filteredEntries}
          pageEntries={pageItems}
          quotaFor={getReading}
          displayNameFor={displayNameFor}
          grouped={grouped}
          external={searching ? null : sources}
          tab={tab}
        />
      ) : null}
    </div>
  );
}
