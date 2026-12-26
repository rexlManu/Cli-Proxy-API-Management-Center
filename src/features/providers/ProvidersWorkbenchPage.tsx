import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { useProviderRecentRequests } from '@/components/providers/hooks/useProviderRecentRequests';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List } from '@/components/ayane/list-row';
import { Skeleton } from '@/components/ayane/skeleton';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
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
import { ProviderDialog, type ProviderDialogState } from './dialog/ProviderDialog';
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
  const [dialog, setDialog] = useState<ProviderDialogState>({
    open: false,
    mode: 'pick',
    brand: 'claude',
  });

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
    setDialog({ open: true, mode: entry ? 'edit' : 'create', brand, entry, fromPicker });
  };
  const openEntry = (entry: ProviderEntry, mode: 'edit' | 'detail') =>
    setDialog({ open: true, mode, brand: entry.brand, entry });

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
      t(dialog.mode === 'create' ? 'providersPage.toast.created' : 'providersPage.toast.updated'),
      'success'
    );
    setDialog((current) => (current === dialog ? { ...current, open: false } : current));
  };

  const loading = !snapshot && workbench.isPending;
  const filtered = filter.trim() !== '' || selectedModels.size > 0;

  return (
    <div className="flex flex-col gap-panels" aria-busy={loading || undefined}>
      <PageHeader
        title={t('providersPage.header.title')}
        actions={
          entries.length > 0 ? (
            <Button
              onClick={() => setDialog({ open: true, mode: 'pick', brand: dialog.brand })}
              disabled={disableMutations}
            >
              {t('providersPage.actions.addProvider')}
            </Button>
          ) : null
        }
      />

      {workbench.errorMessage && (
        <LoadError
          message={t('providersPage.loadFailed', { message: workbench.errorMessage })}
          onRetry={() => void refresh()}
        />
      )}

      {loading && <Skeleton className="h-40 rounded-md" />}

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
        <Card className="@container gap-0 py-0">
          <List>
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
          </List>
        </Card>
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
        <Card>
          <CardHeader>
            <CardTitle>{t('providersPage.picker.onboardingTitle')}</CardTitle>
            <CardDescription>{t('providersPage.picker.onboardingHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProviderPicker onPick={(brand) => openForm(brand, false)} />
          </CardContent>
        </Card>
      )}

      <ProviderDialog
        state={dialog}
        onClose={() => setDialog((current) => ({ ...current, open: false }))}
        onEdit={() => setDialog((current) => ({ ...current, mode: 'edit' }))}
        onPick={(brand) => openForm(brand, true)}
        onBackToPicker={() => setDialog({ open: true, mode: 'pick', brand: dialog.brand })}
        onSaved={handleSaved}
        workbench={workbench}
        mutationDisabled={disableMutations}
        usageByProvider={usageByProvider}
      />
    </div>
  );
}
