import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List } from '@/components/ayane/list-row';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import type { PluginListEntry, PluginListResponse } from '@/types';
import type { PluginRowStatus } from '../pluginStatus';
import { PluginRow, PluginRowSkeleton, type PluginRowUpdate } from './PluginRow';

const SKELETON_ROWS = 3;

interface InstalledPluginsViewProps {
  data: PluginListResponse | null;
  loading: boolean;
  error: string;
  plugins: PluginListEntry[];
  query: string;
  getLogo: (plugin: PluginListEntry) => string;
  getStatus: (plugin: PluginListEntry, pluginsEnabled: boolean) => PluginRowStatus;
  getChecked: (plugin: PluginListEntry) => boolean;
  getUpdate: (plugin: PluginListEntry) => PluginRowUpdate | null;
  isRowDisabled: (plugin: PluginListEntry) => boolean;
  onToggle: (plugin: PluginListEntry, enabled: boolean) => void;
  onConfigure: (plugin: PluginListEntry) => void;
  onDelete: (plugin: PluginListEntry) => void;
  onRetry: () => void;
  onClearSearch: () => void;
  onBrowseStore: () => void;
}

export function InstalledPluginsView({
  data,
  loading,
  error,
  plugins,
  query,
  getLogo,
  getStatus,
  getChecked,
  getUpdate,
  isRowDisabled,
  onToggle,
  onConfigure,
  onDelete,
  onRetry,
  onClearSearch,
  onBrowseStore,
}: InstalledPluginsViewProps) {
  const { t } = useTranslation();

  const renderList = (response: PluginListResponse) => {
    if (response.plugins.length === 0) {
      return (
        <EmptyState
          title={t('plugin_management.no_plugins')}
          description={
            <span className="wrap-anywhere">
              {t('plugin_management.no_plugins_desc', { path: response.pluginsDir })}
            </span>
          }
          action={<Button onClick={onBrowseStore}>{t('plugin_management.browse_store')}</Button>}
        />
      );
    }

    if (plugins.length === 0) {
      return (
        <EmptyState
          title={t('plugin_management.no_matches')}
          description={t('plugin_management.no_matches_desc', { query })}
          action={
            <Button variant="secondary" onClick={onClearSearch}>
              {t('plugin_management.clear_search')}
            </Button>
          }
        />
      );
    }

    return (
      <Card className="gap-0 py-0">
        <List>
          {plugins.map((plugin) => (
            <PluginRow
              key={plugin.id}
              plugin={plugin}
              logo={getLogo(plugin)}
              status={getStatus(plugin, response.pluginsEnabled)}
              checked={getChecked(plugin)}
              disabled={isRowDisabled(plugin)}
              update={getUpdate(plugin)}
              onToggle={(enabled) => onToggle(plugin, enabled)}
              onConfigure={() => onConfigure(plugin)}
              onDelete={() => onDelete(plugin)}
            />
          ))}
        </List>
        <p className="border-t border-line px-4 py-2.5 text-xs text-fg-3">
          {t('plugin_management.plugins_dir')}:{' '}
          <code className="font-mono wrap-anywhere">{response.pluginsDir}</code>
        </p>
      </Card>
    );
  };

  return (
    <>
      {error ? <LoadError message={error} onRetry={onRetry} disabled={loading} /> : null}

      {data ? (
        renderList(data)
      ) : loading ? (
        <Card className="gap-0 py-0" aria-busy="true">
          <List>
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <PluginRowSkeleton key={index} />
            ))}
          </List>
        </Card>
      ) : null}
    </>
  );
}
