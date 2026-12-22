/**
 * Search-and-jump dialog (Ctrl/Cmd+K). The layout passes pages, actions and
 * accounts; config settings and models are added here once the user types.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { IconSearch } from '@/components/ui/icons';
import { searchConfigFields } from '@/features/config/searchIndex';
import { useApiKeyForModels } from '@/hooks/useApiKeysForModels';
import { useAuthStore, useModelsStore, useNotificationStore } from '@/stores';
import { copyToClipboard } from '@/utils/clipboard';
import styles from './CommandPalette.module.scss';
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

export function CommandPalette({ open, ...props }: CommandPaletteProps) {
  // Mounting on open starts every search empty.
  return open ? <PaletteDialog {...props} /> : null;
}

function PaletteDialog({ items, onClose }: Omit<CommandPaletteProps, 'open'>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const apiBase = useAuthStore((state) => state.apiBase);
  const resolveApiKey = useApiKeyForModels();
  const models = useModelsStore((state) => state.models);
  const fetchModels = useModelsStore((state) => state.fetchModels);
  const showNotification = useNotificationStore((state) => state.showNotification);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Closing before unmount gives focus back to where it was.
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    // Only when no page has loaded them. A second request would cancel one in flight.
    const { loading, models: loaded } = useModelsStore.getState();
    if (apiBase && !loading && loaded.length === 0)
      fetchModels(apiBase, resolveApiKey).catch(() => undefined);
  }, [apiBase, fetchModels, resolveApiKey]);

  const results = useMemo(() => {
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
    const settings = searchConfigFields(query, t).map((field): PaletteItem => ({
      id: `setting:${field.fieldId}`,
      group: 'settings',
      label: t(field.labelKey),
      detail: field.qualifierKey ? t(field.qualifierKey) : field.yamlKeys?.join('.'),
      run: () => navigate(`/config?field=${encodeURIComponent(field.fieldId)}`),
    }));
    // Settings are ranked by their own search, which also knows synonyms.
    const found = filterPaletteItems([...items, ...modelItems], query);
    const modelStart = found.findIndex((item) => item.group === 'models');
    const cut = modelStart === -1 ? found.length : modelStart;
    return [...found.slice(0, cut), ...settings.slice(0, PALETTE_GROUP_LIMIT), ...found.slice(cut)];
  }, [items, models, navigate, query, showNotification, t]);

  const activeIndex = Math.min(active, results.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, results]);

  const run = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(results[activeIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={t('palette.title')}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.panel}>
        <div className={styles.search}>
          <IconSearch size={17} aria-hidden="true" />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? optionId(activeIndex) : undefined}
            aria-label={t('palette.title')}
            placeholder={t('palette.placeholder')}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={handleKeyDown}
          />
        </div>
        <div className={styles.list} id={listId} ref={listRef} role="listbox">
          {PALETTE_GROUPS.map((group) => {
            const rows = results.flatMap((item, index) =>
              item.group === group ? [{ item, index }] : []
            );
            if (rows.length === 0) return null;
            return (
              <div key={group} role="group" aria-label={t(`palette.group_${group}`)}>
                <div className={styles.group} aria-hidden="true">
                  {t(`palette.group_${group}`)}
                </div>
                {rows.map(({ item, index }) => (
                  <div
                    key={item.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={styles.option}
                    onMouseMove={() => setActive(index)}
                    onClick={() => run(item)}
                  >
                    {item.icon && <span className={styles.icon}>{item.icon}</span>}
                    <span className={styles.label}>{item.label}</span>
                    {item.detail && <span className={styles.detail}>{item.detail}</span>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        {results.length === 0 && (
          <p className={styles.empty} role="status">
            {t('palette.empty')}
          </p>
        )}
      </div>
    </dialog>
  );
}
