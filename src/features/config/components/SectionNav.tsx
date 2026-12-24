import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { CONFIG_TAB_IDS, configPanelDomId, configTabDomId, type ConfigTabId } from '../constants';
import styles from './SectionNav.module.scss';

export type SectionNavProps = {
  active: ConfigTabId;
  /** Validation errors per section (uiState.countSectionErrors). */
  errorCounts: Partial<Record<ConfigTabId, number>>;
  /** Sections with unsaved changes (uiState.resolveDirtyTabs). */
  dirtyTabs: ReadonlySet<ConfigTabId>;
  /** Phones have no room beside the settings: the list becomes one select above them. */
  compact?: boolean;
  disabled?: boolean;
  onChange: (id: ConfigTabId) => void;
};

/** Every section at once, beside the settings. Arrow keys move the choice. */
export function SectionNav({
  active,
  errorCounts,
  dirtyTabs,
  compact = false,
  disabled = false,
  onChange,
}: SectionNavProps) {
  const { t } = useTranslation();
  const buttonRefs = useRef<Partial<Record<ConfigTabId, HTMLButtonElement | null>>>({});

  const sections = CONFIG_TAB_IDS.map((id) => {
    const errors = errorCounts[id] ?? 0;
    const label = t(`config_management.visual.sections.${id}.title`);
    const state = [
      errors > 0 ? t('config_management.meta_errors', { count: errors }) : null,
      dirtyTabs.has(id) ? t('config_management.status_dirty_short') : null,
    ].filter(Boolean);
    return { id, label, errors, dirty: dirtyTabs.has(id), state };
  });

  if (compact) {
    return (
      <Select
        className={styles.select}
        value={active}
        ariaLabel={t('config_management.sections_label')}
        disabled={disabled}
        options={sections.map(({ id, label, state }) => ({
          value: id,
          label: state.length ? `${label} (${state.join(', ')})` : label,
        }))}
        onChange={(id) => onChange(id as ConfigTabId)}
      />
    );
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const count = CONFIG_TAB_IDS.length;
    const currentIndex = CONFIG_TAB_IDS.indexOf(active);
    let nextIndex = -1;
    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % count;
    else if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const nextId = CONFIG_TAB_IDS[nextIndex];
    onChange(nextId);
    buttonRefs.current[nextId]?.focus();
  };

  return (
    <div
      className={styles.nav}
      role="tablist"
      aria-orientation="vertical"
      aria-label={t('config_management.sections_label')}
    >
      {sections.map(({ id, label, errors, dirty, state }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            ref={(node) => {
              buttonRefs.current[id] = node;
            }}
            type="button"
            role="tab"
            id={configTabDomId(id)}
            aria-selected={isActive}
            aria-controls={isActive ? configPanelDomId(id) : undefined}
            aria-label={[label, ...state].join(', ')}
            tabIndex={isActive ? 0 : -1}
            className={isActive ? `${styles.item} ${styles.itemActive}` : styles.item}
            disabled={disabled}
            onClick={() => onChange(id)}
            onKeyDown={handleKeyDown}
          >
            <span>{label}</span>
            {errors > 0 ? (
              <span className={styles.errors} aria-hidden="true">
                {errors}
              </span>
            ) : dirty ? (
              <span className={styles.dirty} aria-hidden="true" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
