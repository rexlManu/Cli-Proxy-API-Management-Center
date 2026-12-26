import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ayane/alert';
import { Card } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { List } from '@/components/ayane/list-row';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import type { PluginStoreEntry, PluginStoreResponse } from '@/types';
import type { StoreLoadError } from '../hooks/usePluginStore';
import { getStoreEntryKey } from '../pluginStoreEntries';
import { StorePluginRow, StorePluginRowSkeleton, type StoreRowAction } from './StorePluginRow';

const SKELETON_ROWS = 4;

interface PluginStoreViewProps {
  data: PluginStoreResponse | null;
  error: StoreLoadError | null;
  loading: boolean;
  entries: PluginStoreEntry[];
  query: string;
  connected: boolean;
  actionBusy: boolean;
  installingKey: string;
  getLogo: (entry: PluginStoreEntry) => string;
  getAction: (entry: PluginStoreEntry) => StoreRowAction;
  onInstall: (entry: PluginStoreEntry) => void;
  onRetry: () => void;
  onClearSearch: () => void;
}

export function PluginStoreView({
  data,
  error,
  loading,
  entries,
  query,
  connected,
  actionBusy,
  installingKey,
  getLogo,
  getAction,
  onInstall,
  onRetry,
  onClearSearch,
}: PluginStoreViewProps) {
  const { t } = useTranslation();

  const renderList = (response: PluginStoreResponse) => {
    if (response.plugins.length === 0) {
      return (
        <EmptyState
          title={t('plugin_store.no_plugins')}
          description={t('plugin_store.no_plugins_desc')}
          action={
            <Button variant="secondary" onClick={onRetry} disabled={!connected || loading}>
              {t('plugin_store.refresh')}
            </Button>
          }
        />
      );
    }

    if (entries.length === 0) {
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
          {entries.map((entry) => {
            const entryKey = getStoreEntryKey(entry);
            const installing = installingKey === entryKey;
            return (
              <StorePluginRow
                key={entryKey}
                entry={entry}
                logo={getLogo(entry)}
                action={getAction(entry)}
                installing={installing}
                disabled={!connected || actionBusy || (Boolean(installingKey) && !installing)}
                onInstall={() => onInstall(entry)}
              />
            );
          })}
        </List>
      </Card>
    );
  };

  return (
    <>
      {/* Read once, before installing anything: what a plugin is allowed to do. */}
      <Alert variant="warn" role="note">
        <AlertTitle>{t('plugin_store.security_banner_title')}</AlertTitle>
        <AlertDescription>{t('plugin_store.security_banner_text')}</AlertDescription>
      </Alert>

      {error ? (
        <LoadError
          message={error.message}
          onRetry={error.kind !== 'unsupported' ? onRetry : undefined}
          disabled={loading}
        />
      ) : null}

      {data?.sourceErrors.length ? (
        <Alert variant="warn" role="status">
          <AlertTitle>{t('plugin_store.source_errors_title')}</AlertTitle>
          <AlertDescription>
            <ul className="wrap-anywhere">
              {data.sourceErrors.map((sourceError, index) => (
                <li key={`${sourceError.sourceId}-${sourceError.sourceUrl}-${index}`}>
                  {[
                    sourceError.sourceName || sourceError.sourceUrl || sourceError.sourceId,
                    sourceError.message,
                  ]
                    .filter(Boolean)
                    .join(': ')}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {data ? (
        renderList(data)
      ) : loading ? (
        <Card className="gap-0 py-0" aria-busy="true">
          <List>
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <StorePluginRowSkeleton key={index} />
            ))}
          </List>
        </Card>
      ) : null}
    </>
  );
}
