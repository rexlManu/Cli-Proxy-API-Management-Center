import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useInterval } from '@/hooks/useInterval';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { Card } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List } from '@/components/ayane/list-row';
import { Skeleton } from '@/components/ayane/skeleton';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { ExternalAccounts } from '@/features/externalProxies/components/ExternalAccounts';
import { useExternalSources } from '@/features/externalProxies/useExternalSources';
import { useNow } from '@/hooks/useNow';
import { PageHeader } from '@/components/ui/PageHeader';
import { copyToClipboard } from '@/utils/clipboard';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import {
  getTypeLabel,
  isProblemAuthFile,
  isRuntimeOnlyAuthFile,
  normalizeProviderKey,
} from '@/features/authFiles/constants';
import { apiClient } from '@/services/api/client';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { AuthFileDetailsDialog } from '@/features/authFiles/components/AuthFileDetailsDialog';
import { AuthFileModelsModal } from '@/features/authFiles/components/AuthFileModelsModal';
import { AuthFileOverview } from '@/features/authFiles/components/AuthFileOverview';
import { AuthFileRefreshResults } from '@/features/authFiles/components/AuthFileRefreshResults';
import { AuthFileRow } from '@/features/authFiles/components/AuthFileRow';
import { AuthFilesToolbar } from '@/features/authFiles/components/AuthFilesToolbar';
import { BatchActionBar } from '@/features/authFiles/components/BatchActionBar';
import { CredentialRecoveryDialog } from '@/features/authFiles/components/CredentialRecoveryDialog';
import { ModelRulesEntry } from '@/features/authFiles/components/ModelRulesEntry';
import { invalidateAuthFileDerivedCaches } from '@/features/authFiles/cacheInvalidation';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { getAuthFileListResults, needsAuthFileFilters } from '@/features/authFiles/logic';
import { getAuthFileRefreshKey } from '@/features/authFiles/manualRefresh';
import { useAuthFilesData } from '@/features/authFiles/hooks/useAuthFilesData';
import { useAuthFilesModels } from '@/features/authFiles/hooks/useAuthFilesModels';
import { useAuthFilesOauth } from '@/features/authFiles/hooks/useAuthFilesOauth';
import { useAuthFilesPrefixProxyEditor } from '@/features/authFiles/hooks/useAuthFilesPrefixProxyEditor';
import { useModelCatalogSync } from '@/features/authFiles/hooks/useModelCatalogSync';
import { useRecordedQuota } from '@/features/authFiles/hooks/useRecordedQuota';
import type { ModelRulesKind } from '@/features/authFiles/modelRules/useModelRulesData';
import { buildModelRulesPath } from '@/features/authFiles/modelRules/useModelRulesRoute';
import {
  isAuthFilesSortMode,
  isAuthFilesStatusFilterMode,
  readAuthFilesUiState,
  writeAuthFilesUiState,
} from '@/features/authFiles/uiState';
import { SiwcBindDialog } from '@/features/oauth/components/SiwcBindDialog';
import { useAuthStore, useNotificationStore } from '@/stores';
import type { AuthFileItem } from '@/types';

const PAGE_SIZE = 50;
const SKELETON_ROWS = 5;

const fileProvider = (file: AuthFileItem) =>
  normalizeProviderKey(String(file.type ?? file.provider ?? ''));

export function AuthFilesPage() {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const pageTransitionLayer = usePageTransitionLayer();
  const isCurrentLayer = pageTransitionLayer ? pageTransitionLayer.status === 'current' : true;
  const navigate = useNavigate();
  const { pathname, search: locationSearch } = useLocation();

  const [recoveryTarget, setRecoveryTarget] = useState<{ key: string; revision: number } | null>(
    null
  );
  const closeRecovery = useCallback(() => setRecoveryTarget(null), []);
  // A new key per opening gives the dialog a fresh session.
  const [siwcTarget, setSiwcTarget] = useState<{
    key: number;
    open: boolean;
    file: AuthFileItem;
  }>();

  const [filters, setFilters] = useState(readAuthFilesUiState);
  const [page, setPage] = useState(1);
  const updateFilters = useCallback((next: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  }, []);
  useEffect(() => writeAuthFilesUiState(filters), [filters]);

  const {
    modelsModalOpen,
    modelsLoading,
    modelsList,
    modelsFileName,
    modelsFileType,
    modelsError,
    showModels,
    closeModelsModal,
    invalidateModels,
  } = useAuthFilesModels();

  const { syncingModelCatalog, syncModelCatalog } = useModelCatalogSync(() => {
    invalidateModels();
    if (modelsModalOpen) {
      void showModels({ name: modelsFileName, type: modelsFileType });
    }
  });

  const invalidateDerivedCaches = useCallback(
    (names?: string[]) => invalidateAuthFileDerivedCaches(invalidateModels, names),
    [invalidateModels]
  );

  const { fileInputRef, ...data } = useAuthFilesData({ onFilesMutated: invalidateDerivedCaches });
  const { files, filesRevision, loading, error, loadFiles, selectedFiles, statusUpdating } = data;

  const { excluded, excludedError, modelAlias, modelAliasError, loadExcluded, loadModelAlias } =
    useAuthFilesOauth();

  const disableControls = connectionStatus !== 'connected' || data.refreshingAllCredentials;
  const {
    prefixProxyEditor,
    prefixProxyUpdatedText,
    prefixProxyDirty,
    openPrefixProxyEditor,
    closePrefixProxyEditor,
    handlePrefixProxyChange,
    handlePrefixProxySave,
  } = useAuthFilesPrefixProxyEditor({
    disableControls,
    loadFiles,
    onFilesMutated: invalidateDerivedCaches,
  });

  // Links such as /auth-files?search=name show that account, whatever was filtered before.
  useEffect(() => {
    const requested = new URLSearchParams(locationSearch).get('search');
    if (requested === null || pathname !== '/auth-files') return;
    updateFilters({ search: requested, filter: 'all', statusFilterMode: 'all' });
    void navigate('/auth-files', { replace: true });
  }, [locationSearch, navigate, pathname, updateFilters]);

  // The first load shows placeholders; later ones keep the list on screen.
  const initialLoadDoneRef = useRef(false);
  // Only a reload somebody asked for shows a spinner; the timed one below stays silent.
  const [reloading, setReloading] = useState(false);
  const reload = useCallback(async () => {
    setReloading(true);
    try {
      await Promise.all([loadFiles({ background: true }), loadExcluded(), loadModelAlias()]);
    } finally {
      setReloading(false);
    }
  }, [loadFiles, loadExcluded, loadModelAlias]);
  useHeaderRefresh(reload);

  useEffect(() => {
    if (!isCurrentLayer) return;
    void loadFiles(initialLoadDoneRef.current ? { background: true } : undefined);
    initialLoadDoneRef.current = true;
    loadExcluded();
    loadModelAlias();
  }, [isCurrentLayer, loadFiles, loadExcluded, loadModelAlias]);
  useInterval(
    () => {
      void loadFiles({ background: true }).catch(() => {});
    },
    isCurrentLayer ? 240_000 : null
  );
  const external = useExternalSources();
  const now = useNow();
  const recordedQuota = useRecordedQuota(isCurrentLayer && connectionStatus === 'connected');

  const provider = normalizeProviderKey(filters.filter);
  const status = filters.statusFilterMode;
  const search = filters.search.trim();
  const filtering = provider !== 'all' || status !== 'all' || search !== '';
  // Once shown they stay for this visit, so clearing the search does not take the field away.
  const [filtersShown, setFiltersShown] = useState(false);
  if (!filtersShown && (filtering || needsAuthFileFilters(files.length))) setFiltersShown(true);

  const { sorted, selectableNames } = useMemo(() => {
    const matching = files.filter((file) => {
      if (status === 'enabled') return file.disabled !== true;
      if (status === 'disabled') return file.disabled === true;
      return status !== 'problem' || isProblemAuthFile(file);
    });
    return getAuthFileListResults(matching, provider, search, filters.sortMode);
  }, [files, filters.sortMode, provider, search, status]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage, sorted]
  );
  const selectablePageCount = pageItems.filter((file) => !isRuntimeOnlyAuthFile(file)).length;

  // Two accounts of one provider can share an address; only those rows need the file name.
  const sharedNames = useMemo(() => {
    const seen = new Map<string, number>();
    files.forEach((file) => {
      const key = `${fileProvider(file)}\n${deriveAuthFileIdentity(file).primary}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    });
    return seen;
  }, [files]);

  const providerOptions = useMemo(() => {
    const counts = new Map<string, number>();
    files.forEach((file) => {
      const key = fileProvider(file);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return [
      { value: 'all', label: t('auth_files.filter_provider_all') },
      ...Array.from(counts, ([value, count]) => ({
        value,
        label: `${getTypeLabel(t, value)} (${count})`,
      })).sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [files, t]);

  const problems = useMemo(() => files.filter(isProblemAuthFile).length, [files]);
  const statusOptions = useMemo(() => {
    const disabled = files.filter((file) => file.disabled === true).length;
    return [
      { value: 'all', label: t('auth_files.filter_status_all'), shown: true },
      {
        value: 'enabled',
        label: t('auth_files.problem_filter_enabled'),
        shown: disabled > 0,
      },
      {
        value: 'disabled',
        label: `${t('auth_files.problem_filter_disabled')} (${disabled})`,
        shown: disabled > 0,
      },
      {
        value: 'problem',
        label: `${t('auth_files.problem_filter_problem')} (${problems})`,
        shown: problems > 0,
      },
    ].filter((option) => option.shown || option.value === status);
  }, [files, problems, status, t]);

  const sortOptions = useMemo(
    () => [
      { value: 'default', label: t('auth_files.sort_default') },
      { value: 'az', label: t('auth_files.sort_az') },
      { value: 'priority', label: t('auth_files.sort_priority') },
    ],
    [t]
  );

  const listRef = useRef<HTMLDivElement>(null);

  // A deleted row takes the focus with it; the list picks it up once the dialog is gone.
  const fileCount = useRef(files.length);
  useEffect(() => {
    const shrank = files.length < fileCount.current;
    fileCount.current = files.length;
    if (!shrank) return;
    const timer = window.setTimeout(() => {
      if (document.activeElement === document.body) listRef.current?.focus({ preventScroll: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [files.length]);

  const isBusy = (file: AuthFileItem) => {
    const key = getAuthFileRefreshKey(file);
    return (
      statusUpdating[key] === true ||
      data.manualRefreshing[key] === true ||
      data.deleting === file.name
    );
  };

  const canRecover = filesRevision === apiClient.getConnectionRevision();
  const openRecovery = (file: AuthFileItem) => {
    if (filesRevision === apiClient.getConnectionRevision())
      setRecoveryTarget({ key: getAuthFileRefreshKey(file), revision: filesRevision });
  };
  const recoveryFile =
    recoveryTarget?.revision === apiClient.getConnectionRevision()
      ? files.find((file) => getAuthFileRefreshKey(file) === recoveryTarget.key)
      : undefined;

  const [openedKey, setOpenedKey] = useState('');
  const openDetails = (file: AuthFileItem) => {
    setOpenedKey(getAuthFileRefreshKey(file));
    void openPrefixProxyEditor(file);
  };
  const openedFile = files.find((file) => getAuthFileRefreshKey(file) === openedKey);

  const copyTextWithNotification = useCallback(
    async (text: string) => {
      const copied = await copyToClipboard(text);
      showNotification(
        copied ? t('notification.link_copied') : t('notification.copy_failed'),
        copied ? 'success' : 'error'
      );
    },
    [showNotification, t]
  );

  const openModelRules = useCallback(
    (kind: ModelRulesKind, provider?: string) => {
      navigate(buildModelRulesPath(kind, provider), { state: { fromAuthFiles: true } });
    },
    [navigate]
  );

  const selectedNames = useMemo(() => Array.from(selectedFiles), [selectedFiles]);
  const selectionUpdating = files.some(
    (file) => selectedFiles.has(file.name) && statusUpdating[getAuthFileRefreshKey(file)] === true
  );

  const isFirstRunEmpty = !loading && files.length === 0 && !error;
  const openedIdentity = openedFile ? deriveAuthFileIdentity(openedFile) : null;

  return (
    <div className="flex flex-1 flex-col gap-panels">
      <PageHeader
        title={t('nav.auth_files')}
        meta={
          files.length > 0 ? (
            <span className="flex flex-wrap items-center gap-x-1.5">
              {t('quota_management.forecast_accounts', { count: files.length })}
              {problems > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    className="font-medium text-negative underline-offset-4 hover:underline pointer-coarse:min-h-10"
                    onClick={() =>
                      updateFilters({ filter: 'all', search: '', statusFilterMode: 'problem' })
                    }
                  >
                    {t('dashboard.attention_title', { count: problems })}
                  </button>
                </>
              ) : null}
            </span>
          ) : null
        }
        actions={
          <>
            {!isFirstRunEmpty && (
              <Button onClick={() => navigate('/oauth')}>{t('nav.oauth')}</Button>
            )}
            <ActionMenu
              label={t('auth_files.more_actions')}
              busy={
                reloading ||
                data.uploading ||
                data.deletingAll ||
                data.refreshingAllCredentials ||
                syncingModelCatalog
              }
              items={[
                {
                  label: t('auth_files.upload_button'),
                  onSelect: data.handleUploadClick,
                  disabled: disableControls || data.uploading,
                },
                {
                  label: t('auth_files.reload_button'),
                  onSelect: () => void reload(),
                  disabled: loading || reloading,
                },
                {
                  label: t('auth_files.refresh_all_button'),
                  onSelect: data.handleRefreshAllCredentials,
                  disabled:
                    disableControls ||
                    loading ||
                    files.length === 0 ||
                    Object.keys(data.manualRefreshing).length > 0,
                },
                {
                  label: t('auth_files.sync_catalog_button'),
                  onSelect: () => void syncModelCatalog(),
                  disabled: connectionStatus !== 'connected' || syncingModelCatalog,
                },
                {
                  label: t(
                    filtering
                      ? 'auth_files.delete_filtered_result_button'
                      : 'auth_files.delete_all_button'
                  ),
                  onSelect: () => data.batchDelete(selectableNames),
                  disabled:
                    disableControls || loading || data.deletingAll || selectableNames.length === 0,
                  danger: true,
                  separated: true,
                },
              ]}
            />
          </>
        }
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        multiple
        hidden
        onChange={data.handleFileChange}
      />

      {filtersShown && files.length > 0 && (
        <AuthFilesToolbar
          search={filters.search}
          onSearchChange={(value) => updateFilters({ search: value })}
          provider={provider}
          providerOptions={providerOptions}
          onProviderChange={(value) => updateFilters({ filter: value })}
          status={status}
          statusOptions={statusOptions}
          onStatusChange={(value) => {
            if (isAuthFilesStatusFilterMode(value)) updateFilters({ statusFilterMode: value });
          }}
          sortMode={filters.sortMode}
          sortOptions={sortOptions}
          onSortModeChange={(value) => {
            if (isAuthFilesSortMode(value)) updateFilters({ sortMode: value });
          }}
        />
      )}

      {error && <LoadError message={error} onRetry={() => void reload()} />}

      {loading ? (
        <Card className="gap-0 py-0" aria-busy="true" aria-label={t('common.loading')}>
          <List role="presentation">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <div key={index} className="flex h-14 items-center gap-3 px-4">
                <Skeleton className="size-6 shrink-0" />
                <Skeleton className="h-4 w-full max-w-56" />
              </div>
            ))}
          </List>
        </Card>
      ) : isFirstRunEmpty ? (
        <EmptyState
          title={t('auth_files.empty_title')}
          description={t('auth_files.empty_desc')}
          action={
            <>
              <Button onClick={() => navigate('/oauth')}>{t('nav.oauth')}</Button>
              <Button
                variant="secondary"
                onClick={data.handleUploadClick}
                disabled={disableControls || data.uploading}
              >
                {t('auth_files.upload_button')}
              </Button>
            </>
          }
        />
      ) : files.length > 0 && pageItems.length === 0 ? (
        <EmptyState
          title={t('auth_files.search_empty_title')}
          action={
            <Button
              variant="secondary"
              onClick={() => updateFilters({ filter: 'all', statusFilterMode: 'all', search: '' })}
            >
              {t('auth_files.no_results_clear')}
            </Button>
          }
        />
      ) : pageItems.length > 0 ? (
        <Card className="gap-0 overflow-hidden py-0">
          <List
            ref={listRef}
            className="group/accounts outline-none"
            tabIndex={-1}
            aria-label={t('nav.auth_files')}
            data-selecting={data.selectionCount > 0 || undefined}
          >
            {pageItems.map((file) => {
              const key = getQuotaCacheKey(file);
              const shared = `${fileProvider(file)}\n${deriveAuthFileIdentity(file).primary}`;
              return (
                <AuthFileRow
                  key={key}
                  file={file}
                  selected={selectedFiles.has(file.name)}
                  disableControls={disableControls}
                  busy={isBusy(file)}
                  showFileName={(sharedNames.get(shared) ?? 0) > 1}
                  recordedQuota={recordedQuota.get(String(file.authIndex ?? ''))}
                  onOpen={openDetails}
                  onRecovery={canRecover ? openRecovery : undefined}
                  onShowModels={showModels}
                  onDownload={data.handleDownload}
                  onManualRefresh={data.handleManualRefresh}
                  onBindSiwc={(target) =>
                    setSiwcTarget((last) => ({
                      key: (last?.key ?? 0) + 1,
                      open: true,
                      file: target,
                    }))
                  }
                  onDelete={data.handleDelete}
                  onToggleStatus={data.handleStatusToggle}
                  onToggleSelect={data.toggleSelect}
                />
              );
            })}
          </List>
        </Card>
      ) : null}

      {!loading && totalPages > 1 && (
        <nav
          className="flex flex-wrap items-center justify-center gap-4 text-fg-3 tabular-nums"
          aria-label={t('auth_files.pagination_label')}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            {t('auth_files.pagination_prev')}
          </Button>
          <span>
            {t('auth_files.pagination_info', {
              current: currentPage,
              total: totalPages,
              count: sorted.length,
            })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
          >
            {t('auth_files.pagination_next')}
          </Button>
        </nav>
      )}

      <ExternalAccounts sources={external.sources} nowMs={now} />

      {!loading && files.length > 0 && (
        <ModelRulesEntry
          excluded={excluded}
          excludedError={excludedError}
          modelAlias={modelAlias}
          modelAliasError={modelAliasError}
          scope={provider}
          onOpenExcluded={(provider) => openModelRules('excluded', provider)}
          onOpenAlias={(provider) => openModelRules('alias', provider)}
          onRetryExcluded={loadExcluded}
          onRetryAlias={loadModelAlias}
        />
      )}

      <AuthFileRefreshResults results={data.refreshResults} onClose={data.closeRefreshResults} />

      <AuthFileModelsModal
        open={modelsModalOpen}
        fileName={modelsFileName}
        fileType={modelsFileType}
        loading={modelsLoading}
        error={modelsError}
        models={modelsList}
        excluded={excluded}
        onClose={closeModelsModal}
        onCopyText={copyTextWithNotification}
      />

      {isCurrentLayer && recoveryFile && recoveryTarget && !disableControls && (
        <CredentialRecoveryDialog
          file={recoveryFile}
          revision={recoveryTarget.revision}
          key={recoveryTarget.key}
          onClose={closeRecovery}
          onRefresh={() => {
            invalidateDerivedCaches([recoveryFile.name]);
            void loadFiles({ background: true });
          }}
        />
      )}

      {siwcTarget && (
        <SiwcBindDialog
          key={siwcTarget.key}
          open={siwcTarget.open}
          file={siwcTarget.file}
          onClose={() => {
            setSiwcTarget((current) => current && { ...current, open: false });
            void loadFiles({ background: true });
          }}
        />
      )}

      <AuthFileDetailsDialog
        title={openedIdentity?.primary}
        description={
          openedFile &&
          [getTypeLabel(t, fileProvider(openedFile)), openedFile.name].filter(Boolean).join(' · ')
        }
        overview={
          openedFile && (
            <AuthFileOverview
              file={openedFile}
              disableControls={disableControls}
              busy={isBusy(openedFile)}
              cooldownResetting={
                data.cooldownResetting[String(openedFile.authIndex ?? '')] === true
              }
              // Two layers would both react to Escape, so the dialog leaves first.
              onRecovery={
                canRecover && !prefixProxyDirty
                  ? () => {
                      closePrefixProxyEditor();
                      openRecovery(openedFile);
                    }
                  : undefined
              }
              onCooldownReset={data.handleCooldownReset}
            />
          )
        }
        disableControls={disableControls}
        editor={prefixProxyEditor}
        updatedText={prefixProxyUpdatedText}
        dirty={prefixProxyDirty}
        onClose={closePrefixProxyEditor}
        onCopyText={copyTextWithNotification}
        onSave={handlePrefixProxySave}
        onChange={handlePrefixProxyChange}
      />

      <BatchActionBar
        selectionCount={data.selectionCount}
        selectablePageCount={selectablePageCount}
        selectableFilteredCount={selectableNames.length}
        disableControls={disableControls || data.deletingAll}
        batchStatusDisabled={
          disableControls ||
          selectedNames.length === 0 ||
          data.batchStatusUpdating ||
          selectionUpdating
        }
        onSelectPage={() => data.selectAllVisible(pageItems)}
        onSelectFiltered={() => data.selectAllVisible(sorted)}
        onInvertPage={() => data.invertVisibleSelection(pageItems)}
        onDeselectAll={data.deselectAll}
        onDownload={() => void data.batchDownload(selectedNames)}
        onEnable={() => void data.batchSetStatus(selectedNames, true)}
        onDisable={() => void data.batchSetStatus(selectedNames, false)}
        onDelete={() => data.batchDelete(selectedNames)}
      />
    </div>
  );
}
