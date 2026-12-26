import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { Input } from '@/components/ayane/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ayane/popover';
import {
  IconArrowDownWideNarrow,
  IconArrowUpNarrowWide,
  IconChevronDown,
  IconSearch,
  IconX,
} from '@/components/ui/icons';
import { Select } from '@/components/ui/Select';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { getModelPickerView } from '../resourceView';
import type { ProviderSortBy, SortDir } from '../types';

interface ResourceToolbarProps {
  filter: string;
  onFilterChange: (value: string) => void;
  sortBy: ProviderSortBy;
  sortDir: SortDir;
  onSortBy: (value: ProviderSortBy) => void;
  onSortDir: (value: SortDir) => void;
  availableModels: ReadonlyArray<string>;
  selectedModels: ReadonlySet<string>;
  onSelectedModelsChange: (next: Set<string>) => void;
}

/** Search, order and model filter. Only shown once the list is too long to scan. */
export function ResourceToolbar({
  filter,
  onFilterChange,
  sortBy,
  sortDir,
  onSortBy,
  onSortDir,
  availableModels,
  selectedModels,
  onSelectedModelsChange,
}: ResourceToolbarProps) {
  const { t } = useTranslation();
  const [modelQuery, setModelQuery] = useState('');

  const sortOptions = useMemo(
    () => [
      { value: 'name', label: t('providersPage.toolbar.sort.name') },
      { value: 'priority', label: t('providersPage.toolbar.sort.priority') },
      { value: 'recent-success', label: t('providersPage.toolbar.sort.recentSuccess') },
    ],
    [t]
  );

  const { showSearch, visibleModels } = useMemo(
    () => getModelPickerView(availableModels, modelQuery),
    [availableModels, modelQuery]
  );

  const toggleModel = (name: string) => {
    const next = new Set(selectedModels);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    onSelectedModelsChange(next);
  };

  const hasModelFilter = selectedModels.size > 0;
  const modelsLabel = hasModelFilter
    ? t('providersPage.toolbar.filter.selectedModels', {
        selected: selectedModels.size,
        total: availableModels.length,
      })
    : t('providersPage.toolbar.filter.allModels');
  const dirLabel =
    sortDir === 'asc'
      ? t('providersPage.toolbar.sort.directionAsc')
      : t('providersPage.toolbar.sort.directionDesc');

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="flex-1 basis-60 sm:max-w-80">
        <InputGroupAddon>
          <IconSearch aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
          placeholder={t('providersPage.connections.search')}
          aria-label={t('providersPage.connections.search')}
        />
        {filter ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              onClick={() => onFilterChange('')}
              aria-label={t('providersPage.toolbar.clearFilters')}
              title={t('providersPage.toolbar.clearFilters')}
            >
              <IconX />
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>

      <div className="flex gap-1 max-sm:flex-1">
        <Select
          value={sortBy}
          options={sortOptions}
          onChange={(value) => onSortBy(value as ProviderSortBy)}
          ariaLabel={t('providersPage.toolbar.sortBy')}
          className="sm:w-44"
        />
        <Button
          size="icon"
          onClick={() => onSortDir(sortDir === 'asc' ? 'desc' : 'asc')}
          aria-label={dirLabel}
          title={dirLabel}
        >
          {sortDir === 'asc' ? <IconArrowUpNarrowWide /> : <IconArrowDownWideNarrow />}
        </Button>
      </div>

      {availableModels.length > 0 ? (
        <Popover>
          <PopoverTrigger
            render={<Button className={hasModelFilter ? 'text-brand-hi' : undefined} />}
          >
            {modelsLabel}
            <IconChevronDown aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            aria-label={t('providersPage.toolbar.filter.allModels')}
            className="w-80 gap-2 p-2"
          >
            {showSearch ? (
              <Input
                type="search"
                value={modelQuery}
                onChange={(event) => setModelQuery(event.target.value)}
                placeholder={t('providersPage.discovery.searchPlaceholder')}
                aria-label={t('providersPage.discovery.searchPlaceholder')}
                autoFocus
              />
            ) : null}
            {visibleModels.length === 0 ? (
              <p className="px-2 py-3 text-fg-3">{t('providersPage.toolbar.filter.empty')}</p>
            ) : (
              <ul className="max-h-72 overflow-y-auto">
                {visibleModels.map((name) => (
                  <li key={name} className="flex rounded-sm px-2 hover:bg-surface-2">
                    <SelectionCheckbox
                      checked={selectedModels.has(name)}
                      onChange={() => toggleModel(name)}
                      className="min-h-8 flex-1 pointer-coarse:min-h-10"
                      label={<span className="font-mono text-xs wrap-anywhere">{name}</span>}
                    />
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelectedModelsChange(new Set(availableModels))}
              >
                {t('providersPage.toolbar.filter.selectAll')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelectedModelsChange(new Set())}
                disabled={!hasModelFilter}
              >
                {t('providersPage.toolbar.filter.clear')}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
