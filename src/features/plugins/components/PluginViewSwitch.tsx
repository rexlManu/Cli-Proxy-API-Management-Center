import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PLUGIN_VIEWS, pluginViewPanelId, pluginViewTabId, type PluginsView } from '../pluginsView';
import styles from '@/features/config/components/ModeSwitch.module.scss';

interface PluginViewSwitchProps {
  view: PluginsView;
  installedCount: number;
  updatesAvailable: boolean;
  onChange: (view: PluginsView) => void;
}

/** Installed or Store. Arrow keys, Home and End move selection and focus. */
export function PluginViewSwitch({
  view,
  installedCount,
  updatesAvailable,
  onChange,
}: PluginViewSwitchProps) {
  const { t } = useTranslation();
  const buttonRefs = useRef<Partial<Record<PluginsView, HTMLButtonElement | null>>>({});

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const count = PLUGIN_VIEWS.length;
    const currentIndex = PLUGIN_VIEWS.indexOf(view);
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const next = PLUGIN_VIEWS[nextIndex];
    onChange(next);
    buttonRefs.current[next]?.focus();
  };

  return (
    <div
      className={styles.segmented}
      role="tablist"
      aria-label={t('plugin_management.views_label')}
    >
      {PLUGIN_VIEWS.map((id) => {
        const isActive = view === id;
        const label = t(
          id === 'installed' ? 'plugin_management.view_installed' : 'plugin_management.view_store'
        );
        const installed = id === 'installed';
        const text = installed && installedCount > 0 ? `${label} (${installedCount})` : label;
        return (
          <button
            key={id}
            ref={(node) => {
              buttonRefs.current[id] = node;
            }}
            type="button"
            role="tab"
            id={pluginViewTabId(id)}
            aria-selected={isActive}
            aria-controls={pluginViewPanelId(id)}
            aria-label={
              installed && updatesAvailable
                ? `${text}, ${t('plugin_management.updates_available')}`
                : undefined
            }
            tabIndex={isActive ? 0 : -1}
            className={`${styles.segment} ${isActive ? styles.segmentActive : ''}`}
            onClick={() => onChange(id)}
            onKeyDown={handleKeyDown}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}
