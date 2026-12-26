import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { Button } from '@/components/ui/Button';
import { IconRefreshCw, IconSearch } from '@/components/ui/icons';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import type { ModelInfo } from '@/utils/models';
import {
  discoveryCatalog,
  discoverySelectionDiff,
  resolveDiscoverySelection,
  setDiscoveryChoices,
} from '../../discoverySelection';
import { FormError } from './FormError';

interface ModelDiscoveryPanelProps {
  loading: boolean;
  error: string | null;
  models: ModelInfo[];
  hasFetched: boolean;
  existingNames: Set<string>;
  mutating?: boolean;
  onApply: (picked: ModelInfo[], catalog: ModelInfo[]) => void;
  onReload: () => void;
  onClose: () => void;
}

export function ModelDiscoveryPanel({
  loading,
  error,
  models,
  hasFetched,
  existingNames,
  mutating,
  onApply,
  onReload,
  onClose,
}: ModelDiscoveryPanelProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [choices, setChoices] = useState<Map<string, boolean>>(new Map());
  const catalog = useMemo(() => discoveryCatalog(models), [models]);
  const selected = resolveDiscoverySelection(catalog, existingNames, choices);
  const diff = discoverySelectionDiff(catalog, existingNames, selected);
  const blocked = Boolean(mutating || loading || error || !hasFetched);
  const canApply = !blocked && diff.added + diff.removed > 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((m) =>
      `${m.name} ${m.alias ?? ''} ${m.displayName ?? ''}`.toLowerCase().includes(q)
    );
  }, [catalog, search]);

  const allSelectableChecked = filtered.length > 0 && filtered.every((m) => selected.has(m.name));

  const toggle = (name: string) => {
    setChoices((prev) => setDiscoveryChoices(prev, [name], !selected.has(name)));
  };

  const toggleAll = () => {
    setChoices((prev) =>
      setDiscoveryChoices(
        prev,
        filtered.map((m) => m.name),
        !allSelectableChecked
      )
    );
  };

  const handleApply = () => {
    if (!canApply) return;
    onApply(
      catalog.filter((m) => selected.has(m.name)),
      catalog
    );
    // Applied names now follow the parent again; keep choices for temporarily missing results.
    setChoices((prev) => {
      const next = new Map(prev);
      for (const { name } of catalog) next.delete(name);
      return next;
    });
  };

  const renderModelLabel = (model: ModelInfo) => {
    const label = model.alias || model.displayName;
    return (
      <span className="flex flex-wrap items-baseline gap-x-2 text-xs wrap-anywhere">
        <span className="font-mono">{model.name}</span>
        {label ? <span className="text-fg-3">{label}</span> : null}
      </span>
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 border-y border-line py-4">
      <div className="flex gap-2">
        <InputGroup>
          <InputGroupAddon>
            <IconSearch aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('providersPage.discovery.searchPlaceholder')}
            aria-label={t('providersPage.discovery.searchPlaceholder')}
          />
        </InputGroup>
        <Button variant="ghost" onClick={onReload} loading={loading} disabled={mutating}>
          {loading ? null : <IconRefreshCw />}
          {t('providersPage.discovery.reload')}
        </Button>
      </div>

      <p className="text-xs text-fg-3">{t('providersPage.discovery.syncHint')}</p>

      {loading && !models.length ? (
        <p className="text-fg-3">{t('providersPage.discovery.loading')}</p>
      ) : error ? (
        <FormError role="status">{error}</FormError>
      ) : hasFetched && !models.length ? (
        <p className="text-fg-3">{t('providersPage.discovery.empty')}</p>
      ) : models.length ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <SelectionCheckbox
              checked={allSelectableChecked}
              onChange={toggleAll}
              disabled={blocked || filtered.length === 0}
              label={
                allSelectableChecked
                  ? t('providersPage.discovery.clearAll')
                  : t('providersPage.discovery.selectAll')
              }
            />
            <span className="text-xs text-fg-3 tabular-nums">
              {t('providersPage.discovery.selectedCount', {
                selected: selected.size,
                total: catalog.length,
              })}
            </span>
          </div>
          <ul className="max-h-72 overflow-y-auto border-t border-line pt-1">
            {filtered.map((m) => (
              <li key={m.name} className="flex">
                <SelectionCheckbox
                  checked={selected.has(m.name)}
                  onChange={() => toggle(m.name)}
                  disabled={blocked}
                  label={renderModelLabel(m)}
                  className="min-h-8 flex-1 pointer-coarse:min-h-10"
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-fg-3">{t('providersPage.discovery.notLoaded')}</p>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={mutating}>
          {t('providersPage.discovery.close')}
        </Button>
        <Button variant="secondary" size="sm" onClick={handleApply} disabled={!canApply}>
          {t('providersPage.discovery.applyChanges', diff)}
        </Button>
      </div>
    </div>
  );
}
