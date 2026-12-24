import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { authFilesApi } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconRefreshCw, IconSearch, IconSlidersHorizontal, IconX } from '@/components/ui/icons';
import { StackedColumns } from '@/components/ui/StackedColumns';
import {
  CARD_LAYOUTS,
  readCardLayout,
  writeCardLayout,
  type CardLayout,
} from '@/components/ui/cardLayout';
import { ProviderTabs } from '@/features/authFiles/components/ProviderTabs';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useNow } from '@/hooks/useNow';
import { useAuthStore, useQuotaStore, useThemeStore } from '@/stores';
import type { AuthFileItem, ResolvedTheme } from '@/types';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import { QuotaCard } from './components/QuotaCard';
import { QuotaForecast } from './components/QuotaForecast';
import { QuotaGroupHeading } from './components/QuotaGroupHeading';
import { QuotaMenu, type QuotaMenuGroup } from './components/QuotaMenu';
import { maskQuotaEmail } from './ledger';
import {
  QUOTA_CARD_LAYOUT_KEY,
  QUOTA_COMPACT_COLUMNS,
  QUOTA_GROUPINGS,
  QUOTA_PAGE_SIZE,
  QUOTA_SEARCH_MIN_ACCOUNTS,
  QUOTA_STACKED_COLUMNS,
  QUOTA_SORT_MODES,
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
import { useRowTravel } from './hooks/useRowTravel';
import { readQuotaUiState, writeQuotaUiState } from './uiState';
import styles from './QuotaPage.module.scss';

const SKELETON_ROW_COUNT = 5;
const NO_FILES: AuthFileItem[] = [];

export function QuotaPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const resolvedTheme: ResolvedTheme = useThemeStore((state) => state.resolvedTheme);

  const [view, setView] = useLocalStorage<'ledger' | 'cards'>('quotaPage.view', 'ledger');
  const [grouping, setGrouping] = useLocalStorage<QuotaGrouping>('quotaPage.grouping', 'provider');
  const grouped = view === 'ledger' && grouping === 'provider';
  const [showEmails, setShowEmails] = useLocalStorage('quotaPage.showEmails', false);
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

  const handleSortModeChange = useCallback((next: string) => {
    setSortMode(next as QuotaSortMode);
    setPage(1);
    writeQuotaUiState({ sortMode: next as QuotaSortMode });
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

  const { batchLoading, loadQuota } = useQuotaBatchLoader();
  const { resettingQuotaName, refreshQuota, resetQuota } = useQuotaActions(disableControls);

  const pendingRefreshRef = useRef<number | null>(null);
  const prevLoadingRef = useRef(loading);
  // Reload files first, then refresh quotas on this page after the list completes.
  const handleRefreshPage = useCallback(() => {
    if (disableControls) return;
    pendingRefreshRef.current = sessionGeneration;
    void loadFiles();
  }, [disableControls, loadFiles, sessionGeneration]);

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
  const listRef = useRowTravel<HTMLDivElement>(pageItems.map(cardKey).join('\n') + grouped);

  const viewMenu: QuotaMenuGroup[] = [
    {
      id: 'view',
      items: (['ledger', 'cards'] as const).map((value) => ({
        id: value,
        role: 'menuitemradio',
        label: t(`quota_management.view_${value}`),
        checked: view === value,
        onSelect: () => setView(value),
      })),
    },
    ...(view === 'cards'
      ? [
          {
            id: 'layout',
            label: t('card_layout.label'),
            items: CARD_LAYOUTS.map((value) => ({
              id: value,
              role: 'menuitemradio' as const,
              label: t(`card_layout.${value}`),
              checked: layout === value,
              onSelect: () => handleLayoutChange(value),
            })),
          },
        ]
      : usedProviders.length > 1
        ? [
            {
              id: 'group',
              label: t('quota_management.group_label'),
              items: QUOTA_GROUPINGS.map((value) => ({
                id: value,
                role: 'menuitemradio' as const,
                label: t(`quota_management.group_${value}`),
                checked: grouping === value,
                onSelect: () => setGrouping(value),
              })),
            },
          ]
        : []),
    {
      id: 'sort',
      label: t('quota_management.sort_label'),
      items: QUOTA_SORT_MODES.map((value) => ({
        id: value,
        role: 'menuitemradio',
        label: t(`quota_management.sort_${value}`),
        checked: sortMode === value,
        onSelect: () => handleSortModeChange(value),
      })),
    },
    {
      id: 'emails',
      items: [
        {
          id: 'emails',
          role: 'menuitemcheckbox',
          label: t('quota_management.show_emails'),
          checked: showEmails,
          onSelect: () => setShowEmails((current) => !current),
        },
      ],
    },
  ];

  const renderCard = (entry: QuotaFileEntry) => {
    const key = cardKey(entry);
    return (
      <QuotaCard
        key={key}
        entry={entry}
        layout={view}
        showEmails={showEmails}
        showProvider={!grouped}
        quota={getQuota(entry)}
        shown={getReading(entry)}
        resolvedTheme={resolvedTheme}
        canRefresh={canUseActions && !entry.file.disabled}
        resetting={resettingQuotaName === getQuotaCacheKey(entry.file)}
        creditOverageSharedCount={
          entry.type === 'codex'
            ? codexCreditOverageCounts.get(codexCreditOverageKey(entry.file) ?? '')
            : undefined
        }
        glance={view === 'cards' && layout === 'compact' ? !expandedCards.has(key) : undefined}
        onToggleGlance={() => toggleExpandedCard(key)}
        onRefresh={() => void refreshQuota(entry.file, QUOTA_ADAPTERS[entry.type])}
        onReset={() => resetQuota(entry.file, QUOTA_ADAPTERS[entry.type])}
      />
    );
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{t('quota_management.title')}</h1>
          {/* Always in the page, so a screen reader announces the change. */}
          <p
            className={styles.meta}
            role="status"
            data-failures={reportedFailures > 0 ? '' : undefined}
          >
            {reportedFailures > 0 &&
              t('quota_management.meta_failed', {
                failed: reportedFailures,
                total: entries.length,
              })}
            {batchLoading && (
              <span className={styles.srOnly}>{t('quota_management.meta_checking')}</span>
            )}
          </p>
        </div>
        <div className={styles.actions}>
          {entries.length > 0 && (
            <QuotaMenu
              label={t('quota_management.view_label')}
              className="btn btn-secondary"
              groups={viewMenu}
            >
              <span>
                <IconSlidersHorizontal size={16} aria-hidden="true" />
                {t('quota_management.view_label')}
              </span>
            </QuotaMenu>
          )}
          <Button
            onClick={handleRefreshPage}
            disabled={disableControls || refreshing}
            aria-busy={refreshing}
          >
            <IconRefreshCw
              size={16}
              aria-hidden="true"
              className={refreshing ? styles.spinning : undefined}
            />
            {/* Only the accounts on this page are checked again. */}
            {t(totalPages > 1 ? 'quota_management.refresh_page_quotas' : 'common.refresh')}
          </Button>
        </div>
      </header>

      {(usedProviders.length > 1 || showSearch) && (
        <div className={styles.toolbar}>
          {usedProviders.length > 1 && (
            <div className={styles.tabs}>
              <ProviderTabs
                types={['all', ...usedProviders]}
                counts={tabCounts}
                active={tab}
                resolvedTheme={resolvedTheme}
                onChange={handleTabChange}
              />
            </div>
          )}
          {showSearch && (
            <div className={styles.search}>
              <IconSearch size={16} className={styles.searchIcon} aria-hidden="true" />
              <input
                ref={searchInputRef}
                className={styles.searchInput}
                type="search"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder={t('quota_management.search_label')}
                aria-label={t('quota_management.search_label')}
              />
              {search && (
                <button
                  type="button"
                  className={styles.clearSearch}
                  aria-label={t('quota_management.search_clear')}
                  title={t('quota_management.search_clear')}
                  onClick={() => {
                    handleSearchChange('');
                    searchInputRef.current?.focus();
                  }}
                >
                  <IconX size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <Button variant="secondary" size="sm" onClick={handleRefreshPage} disabled={refreshing}>
            {t('quota_management.try_again')}
          </Button>
        </div>
      )}

      {initialLoading ? (
        <div role="status" aria-label={t('common.loading')}>
          {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
            <div key={index} className={styles.waitingRow} />
          ))}
        </div>
      ) : filteredEntries.length === 0 ? (
        !error && (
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
      ) : view === 'ledger' ? (
        <div className={styles.list} ref={listRef}>
          {pageItems.map((entry, index) => {
            const startsGroup =
              grouped && (index === 0 || pageItems[index - 1].type !== entry.type);
            return (
              <div
                key={cardKey(entry)}
                className={styles.item}
                data-travel-key={cardKey(entry)}
                data-starts-group={startsGroup ? '' : undefined}
              >
                {startsGroup && (
                  <QuotaGroupHeading
                    provider={entry.type}
                    entries={filteredEntries}
                    quotaFor={getReading}
                    resolvedTheme={resolvedTheme}
                  />
                )}
                {renderCard(entry)}
              </div>
            );
          })}
        </div>
      ) : (
        // One container for every card layout, so switching layouts never remounts the cards.
        <StackedColumns
          stacked={layout !== 'even'}
          className={layout === 'even' ? styles.grid : undefined}
          {...(layout === 'compact' ? QUOTA_COMPACT_COLUMNS : QUOTA_STACKED_COLUMNS)}
          items={pageItems.map((entry) => ({
            key: cardKey(entry),
            node: renderCard(entry),
            settled: getQuota(entry)?.status !== 'loading',
          }))}
        />
      )}

      {totalPages > 1 && (
        <nav className={styles.pagination}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
          >
            {t('auth_files.pagination_prev')}
          </Button>
          <span className={styles.pageInfo}>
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
      )}

      {filteredEntries.length > 0 && (
        <QuotaForecast
          key={sessionGeneration}
          entries={filteredEntries}
          pageEntries={pageItems}
          quotaFor={getReading}
          displayNameFor={displayNameFor}
          grouped={grouped}
          resolvedTheme={resolvedTheme}
        />
      )}
    </div>
  );
}
