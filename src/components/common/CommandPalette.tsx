/**
 * Search-and-jump dialog (Ctrl/Cmd+K). The layout passes pages, actions and
 * accounts; config settings and models are added here once the user types.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Command,
  CommandCollection,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ayane/command';
import { searchConfigFields } from '@/features/config/searchIndex';
import { useApiKeyForModels } from '@/hooks/useApiKeysForModels';
import { useAuthStore, useModelsStore, useNotificationStore } from '@/stores';
import { copyToClipboard } from '@/utils/clipboard';
import {
  filterPaletteItems,
  PALETTE_GROUP_LIMIT,
  PALETTE_GROUPS,
  type PaletteItem,
} from './paletteItems';

interface CommandPaletteProps {
  open: boolean;
  items: readonly PaletteItem[];
  onClose: () => void;
}

interface PaletteSection {
  value: PaletteItem['group'];
  items: PaletteItem[];
}

export function CommandPalette({ open, items, onClose }: CommandPaletteProps) {
  const { t } = useTranslation();
  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={t('palette.title')}
    >
      {/* The dialog unmounts its content when closed, so every search starts empty. */}
      <PaletteSearch items={items} onClose={onClose} />
    </CommandDialog>
  );
}

function PaletteSearch({ items, onClose }: Omit<CommandPaletteProps, 'open'>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const apiBase = useAuthStore((state) => state.apiBase);
  const resolveApiKey = useApiKeyForModels();
  const models = useModelsStore((state) => state.models);
  const fetchModels = useModelsStore((state) => state.fetchModels);
  const showNotification = useNotificationStore((state) => state.showNotification);
  const [query, setQuery] = useState('');

  useEffect(() => {
    // The store caches the list. A second request would cancel one in flight, so skip then.
    if (apiBase && !useModelsStore.getState().loading) {
      fetchModels(apiBase, resolveApiKey).catch(() => undefined);
    }
  }, [apiBase, fetchModels, resolveApiKey]);

  const sections = useMemo((): PaletteSection[] => {
    // Highest version first, so the group limit cuts old models.
    const newestFirst = [...models].sort((a, b) =>
      b.name.localeCompare(a.name, 'en', { numeric: true })
    );
    const modelItems = newestFirst.map((model): PaletteItem => ({
      id: `model:${model.name}`,
      group: 'models',
      label: model.name,
      detail: t('palette.copy'),
      run: () =>
        void copyToClipboard(model.name).then((copied) =>
          showNotification(
            t(copied ? 'palette.copied' : 'notification.copy_failed', { name: model.name }),
            copied ? 'success' : 'error'
          )
        ),
    }));
    // Settings are ranked by their own search, which also knows synonyms.
    const settings = searchConfigFields(query, t).map((field): PaletteItem => ({
      id: `setting:${field.fieldId}`,
      group: 'settings',
      label: t(field.labelKey),
      detail: field.qualifierKey ? t(field.qualifierKey) : field.yamlKeys?.join('.'),
      run: () => navigate(`/config?field=${encodeURIComponent(field.fieldId)}`),
    }));
    const found = [
      ...filterPaletteItems([...items, ...modelItems], query),
      ...settings.slice(0, PALETTE_GROUP_LIMIT),
    ];
    return PALETTE_GROUPS.map((group) => ({
      value: group,
      items: found.filter((item) => item.group === group),
    })).filter((section) => section.items.length > 0);
  }, [items, models, navigate, query, showNotification, t]);

  return (
    <Command items={sections} filter={null} value={query} onValueChange={setQuery}>
      <CommandInput
        aria-label={t('palette.title')}
        placeholder={t('palette.placeholder')}
        autoComplete="off"
        spellCheck={false}
      />
      <CommandEmpty>{t('palette.empty')}</CommandEmpty>
      <CommandList>
        {(section: PaletteSection) => (
          <CommandGroup key={section.value} items={section.items}>
            <CommandGroupLabel>{t(`palette.group_${section.value}`)}</CommandGroupLabel>
            <CommandCollection>
              {(item: PaletteItem) => (
                <CommandItem
                  key={item.id}
                  value={item}
                  onClick={() => {
                    onClose();
                    item.run();
                  }}
                >
                  {item.icon}
                  <span className="shrink-0 truncate max-sm:shrink">{item.label}</span>
                  {item.detail ? (
                    <span className="ml-auto min-w-0 truncate text-xs text-fg-4">
                      {item.detail}
                    </span>
                  ) : null}
                </CommandItem>
              )}
            </CommandCollection>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}
