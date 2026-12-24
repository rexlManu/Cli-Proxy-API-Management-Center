import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { useProviderRecentRequests } from '@/components/providers/hooks/useProviderRecentRequests';
import { useRowTravel } from '@/components/providers/hooks/useRowTravel';
import rows from '@/components/providers/RowList.module.scss';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useNotificationStore } from '@/stores';
import { getErrorMessage } from '@/utils/helpers';
import { ProviderPicker } from './components/ProviderPicker';
import { ProviderRow } from './components/ProviderRow';
import { ResourceToolbar } from './components/ResourceToolbar';
import { isNativeFamily } from './nativeSections';
import { isPartialMutationError } from './partialMutation';
import {
  buildProviderEntries,
  collectModels,
  findEntryToEdit,
  selectVisibleEntries,
  type ProviderEntry,
} from './resourceView';
import { ProviderSheet, type ProviderSheetState } from './sheets/ProviderSheet';
import type { ProviderBrand } from './types';
import { readProviderSort, writeProviderSort, type ProviderSort } from './uiState';
import { useProviderWorkbench } from './useProviderWorkbench';

/** Shorter lists fit on one screen and need neither search nor sorting. */
const TOOLBAR_MIN_ENTRIES = 6;

export function ProvidersWorkbenchPage() {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const isCurrentLayer = (usePageTransitionLayer()?.status ?? 'current') === 'current';

  const workbench = useProviderWorkbench();
  const { connected, snapshot, refetch } = workbench;
  const { usageByProvider, refreshRecentRequests } = useProviderRecentRequests({
    enabled: connected,
  });
  const [sort, setSort] = useState<ProviderSort>(readProviderSort);
  const [filter, setFilter] = useState('');
  const [selectedModels, setSelectedModels] = useState<ReadonlySet<string>>(() => new Set());
  const [sheet, setSheet] = useState<ProviderSheetState>({
    open: false,
    mode: 'pick',
    brand: 'claude',
  });
  const listRef = useRowTravel<HTMLUListElement>();

  const refresh = useCallback(async () => {
    await Promise.allSettled([refetch(), refreshRecentRequests()]);
  }, [refetch, refreshRecentRequests]);
  useHeaderRefresh(refresh, isCurrentLayer);

  const disableMutations =
    !connected || workbench.mutating || workbench.isFetching || workbench.isError;

  const entries = useMemo(
    () => buildProviderEntries(snapshot?.groups ?? [], usageByProvider),
    [snapshot, usageByProvider]
  );
  const models = useMemo(() => collectModels(entries), [entries]);
  const visibleEntries = useMemo(() => {
    // A model that is no longer configured must not keep filtering the list.
    const active = new Set(models.filter((name) => selectedModels.has(name)));
    return selectVisibleEntries(
      entries,
      { ...sort, filter, selectedModels: active },
      usageByProvider
    );
  }, [entries, filter, models, selectedModels, sort, usageByProvider]);

  const updateSort = (patch: Partial<ProviderSort>) => {
    const next = { ...sort, ...patch };
    setSort(next);
    writeProviderSort(next);
  };
  const clearFilters = () => {
    setFilter('');
    setSelectedModels(new Set());
  };

  const openForm = (brand: ProviderBrand, fromPicker: boolean) => {
    const entry = findEntryToEdit(entries, brand);
    setSheet({ open: true, mode: entry ? 'edit' : 'create', brand, entry, fromPicker });
  };
  const openEntry = (entry: ProviderEntry, mode: 'edit' | 'detail') =>
    setSheet({ open: true, mode, brand: entry.brand, entry });

  const reportFailure = (cause: unknown, message: string) => {
    if (isPartialMutationError(cause)) {
      showNotification(t('providersPage.kimi.partialMutationWarning'), 'warning');
    } else {
      showNotification(`${message}: ${getErrorMessage(cause)}`, 'error');
    }
  };

  const handleDelete = (entry: ProviderEntry) =>
    showConfirmation({
      title: t('providersPage.delete.title'),
      message: t('providersPage.groupActions.confirm', {
        name: entry.title,
        count: entry.keyCount,
      }),
      variant: 'danger',
      confirmText: t('providersPage.actions.delete'),
      onConfirm: async () => {
        try {
          if (entry.section && isNativeFamily(entry.brand)) {
            await workbench.deleteNativeConnection(entry.brand, entry.section.source);
          } else if (entry.resource) {
            await workbench.deleteProvider(entry.resource);
          }
          showNotification(t('providersPage.toast.deleted'), 'success');
        } catch (cause: unknown) {
          reportFailure(cause, t('notification.delete_failed'));
        }
      },
    });

  const handleToggle = async (entry: ProviderEntry, enabled: boolean) => {
    try {
      if (entry.section && isNativeFamily(entry.brand)) {
        await workbench.setConnectionDisabled(entry.brand, entry.section, !enabled);
      } else if (entry.resource) {
        await workbench.toggleDisabled(entry.resource, !enabled);
      }
    } catch (cause: unknown) {
      reportFailure(cause, t('providersPage.toast.toggleFailed'));
    }
  };

  const handleSaved = () => {
    showNotification(
      t(sheet.mode === 'create' ? 'providersPage.toast.created' : 'providersPage.toast.updated'),
      'success'
    );
    setSheet((current) => (current === sheet ? { ...current, open: false } : current));
  };

  const loading = !snapshot && workbench.isPending;
  const filtered = filter.trim() !== '' || selectedModels.size > 0;

  return (
    <div className={rows.page} aria-busy={loading || undefined}>
      <header className={rows.header}>
        <h1>{t('providersPage.header.title')}</h1>
        {entries.length > 0 && (
          <Button
            onClick={() => setSheet({ open: true, mode: 'pick', brand: sheet.brand })}
            disabled={disableMutations}
          >
            {t('providersPage.actions.addProvider')}
          </Button>
        )}
      </header>

      {workbench.errorMessage && (
        <div className={rows.error} role="alert">
          <span>{t('providersPage.loadFailed', { message: workbench.errorMessage })}</span>
          <Button variant="secondary" size="sm" onClick={() => void refresh()}>
            {t('common.refresh')}
          </Button>
        </div>
      )}

      {loading && <Skeleton height={136} />}

      {(entries.length >= TOOLBAR_MIN_ENTRIES || filtered) && (
        <ResourceToolbar
          filter={filter}
          onFilterChange={setFilter}
          sortBy={sort.sortBy}
          sortDir={sort.sortDir}
          onSortBy={(sortBy) => updateSort({ sortBy })}
          onSortDir={(sortDir) => updateSort({ sortDir })}
          availableModels={models}
          selectedModels={selectedModels}
          onSelectedModelsChange={setSelectedModels}
        />
      )}

      {visibleEntries.length > 0 && (
        <ul className={rows.list} ref={listRef}>
          {visibleEntries.map((entry) => (
            <ProviderRow
              key={entry.id}
              entry={entry}
              disableMutations={disableMutations}
              onEdit={() => openEntry(entry, 'edit')}
              onDetails={() => openEntry(entry, 'detail')}
              onDelete={() => handleDelete(entry)}
              onToggle={(enabled) => void handleToggle(entry, enabled)}
            />
          ))}
        </ul>
      )}

      {entries.length > 0 && visibleEntries.length === 0 && (
        <EmptyState
          title={t('providersPage.table.noMatch')}
          action={
            <Button variant="secondary" onClick={clearFilters}>
              {t('providersPage.toolbar.clearFilters')}
            </Button>
          }
        />
      )}

      {/* First run: the catalogue itself is the next step. */}
      {snapshot && entries.length === 0 && !workbench.isError && (
        <>
          <EmptyState
            title={t('providersPage.picker.onboardingTitle')}
            description={t('providersPage.picker.onboardingHint')}
          />
          <ProviderPicker onPick={(brand) => openForm(brand, false)} />
        </>
      )}

      <ProviderSheet
        state={sheet}
        onClose={() => setSheet((current) => ({ ...current, open: false }))}
        onEdit={() => setSheet((current) => ({ ...current, mode: 'edit' }))}
        onPick={(brand) => openForm(brand, true)}
        onBackToPicker={() => setSheet({ open: true, mode: 'pick', brand: sheet.brand })}
        onSaved={handleSaved}
        workbench={workbench}
        mutationDisabled={disableMutations}
        usageByProvider={usageByProvider}
      />
    </div>
  );
}
