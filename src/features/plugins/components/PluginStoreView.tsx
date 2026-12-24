import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { PluginStoreEntry, PluginStoreResponse } from '@/types';
import type { StoreLoadError } from '../hooks/usePluginStore';
import { getStoreEntryKey } from '../pluginStoreEntries';
import { StorePluginRow, StorePluginRowSkeleton, type StoreRowAction } from './StorePluginRow';
import styles from './PluginList.module.scss';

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
      <div className={styles.list}>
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
      </div>
    );
  };

  return (
    <>
      {/* Read once, before installing anything: what a plugin is allowed to do. */}
      <p className={styles.note}>
        <strong>{t('plugin_store.security_banner_title')}.</strong>{' '}
        {t('plugin_store.security_banner_text')}
      </p>

      {error ? (
        <div className={`error-box ${styles.errorBox}`} role="alert">
          <span>{error.message}</span>
          {error.kind !== 'unsupported' ? (
            <Button variant="secondary" onClick={onRetry} disabled={loading}>
              {t('plugin_store.retry')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {data?.sourceErrors.length ? (
        <ul className={styles.sourceErrors} role="status">
          <li>
            <strong>{t('plugin_store.source_errors_title')}</strong>
          </li>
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
      ) : null}

      {data ? (
        renderList(data)
      ) : loading ? (
        <div className={styles.list} aria-busy="true">
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <StorePluginRowSkeleton key={index} />
          ))}
        </div>
      ) : null}
    </>
  );
}
