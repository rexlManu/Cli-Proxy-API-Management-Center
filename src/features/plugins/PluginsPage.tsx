import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert, AlertAction, AlertTitle } from '@/components/ayane/alert';
import { Button } from '@/components/ayane/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { Tabs, TabsContent } from '@/components/ayane/tabs';
import { PageHeader } from '@/components/ui/PageHeader';
import { IconSearch } from '@/components/ui/icons';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useAuthStore } from '@/stores';
import type { PluginListEntry, PluginStoreEntry } from '@/types';
import { resolvePluginAssetURL } from './pluginResources';
import { getPluginLogo } from './pluginLogo';
import { getPluginStatus, type PluginRowStatus } from './pluginStatus';
import { filterInstalledPlugins, filterStoreEntries } from './pluginSearch';
import { findPluginUpdate, getStoreEntryKey, getStoreEntryTitle } from './pluginStoreEntries';
import { useInstalledPlugins } from './hooks/useInstalledPlugins';
import { usePluginStore } from './hooks/usePluginStore';
import { usePluginsView } from './hooks/usePluginsView';
import { InstalledPluginsView } from './components/InstalledPluginsView';
import { PluginStoreView } from './components/PluginStoreView';
import { PluginConfigSheet } from './components/PluginConfigSheet';
import { PluginInstallGateModal } from './components/PluginInstallGateModal';
import { PluginInstallOptionsModal } from './components/PluginInstallOptionsModal';
import { PluginViewSwitch } from './components/PluginViewSwitch';
import { parsePluginsView } from './pluginsView';
import type { PluginRowUpdate } from './components/PluginRow';
import type { StoreRowAction } from './components/StorePluginRow';

export function PluginsPage() {
  const { t, i18n } = useTranslation();
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const apiBase = useAuthStore((state) => state.apiBase);
  const connected = connectionStatus === 'connected';

  const [view, setView] = usePluginsView();
  // The store view mounts on first visit and then stays mounted (hidden), so switching back
  // and forth keeps its expanded entries.
  const [storeVisited, setStoreVisited] = useState(view === 'store');
  if (view === 'store' && !storeVisited) setStoreVisited(true);
  const [filter, setFilter] = useState('');

  // Each hook refreshes the other's data after a mutation. The hooks are created in sequence,
  // so the cross-calls go through a ref that is filled in once both exist.
  const reloaders = useRef({ installed: () => {}, store: () => {} });
  const installed = useInstalledPlugins({
    connected,
    onMutated: () => reloaders.current.store(),
  });
  const store = usePluginStore({
    connected,
    actionBusy: installed.actionBusy,
    onInstallSettled: () => reloaders.current.installed(),
  });
  const loadInstalled = installed.load;
  const loadStore = store.load;
  useEffect(() => {
    reloaders.current = {
      installed: () => void loadInstalled(),
      store: () => void loadStore(),
    };
  }, [loadInstalled, loadStore]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadInstalled(), loadStore()]);
  }, [loadInstalled, loadStore]);

  useHeaderRefresh(loadAll, connected);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const data = installed.data;
  // Store data feeds the installed view only when the registry answered; a failed request
  // leaves that view exactly as it is without a store.
  const storeEntries = useMemo(
    () => (store.data && !store.error ? store.data.plugins : []),
    [store.data, store.error]
  );

  const updatesByID = useMemo(() => {
    const map = new Map<string, PluginStoreEntry>();
    for (const plugin of data?.plugins ?? []) {
      const entry = findPluginUpdate(plugin, storeEntries);
      if (entry) map.set(plugin.id, entry);
    }
    return map;
  }, [data?.plugins, storeEntries]);

  const query = filter.trim();
  const visiblePlugins = useMemo(
    () => filterInstalledPlugins(data?.plugins ?? [], query),
    [data?.plugins, query]
  );
  const visibleEntries = useMemo(
    () => filterStoreEntries(store.data?.plugins ?? [], query, i18n.language),
    [store.data?.plugins, query, i18n.language]
  );

  const resolveAsset = useCallback(
    (value: string) => resolvePluginAssetURL(value, apiBase),
    [apiBase]
  );

  const installingKey = store.installingKey;
  const installingEntry = installingKey
    ? store.data?.plugins.find((entry) => getStoreEntryKey(entry) === installingKey)
    : undefined;
  const installingID = installingEntry?.id ?? '';

  const rowStatus = (plugin: PluginListEntry, pluginsEnabled: boolean): PluginRowStatus => {
    if (installed.deletingID === plugin.id) return 'removing';
    if (installed.mutatingID === plugin.id || installingID === plugin.id) return 'applying';
    return getPluginStatus(plugin, pluginsEnabled);
  };

  const rowUpdate = (plugin: PluginListEntry): PluginRowUpdate | null => {
    const entry = updatesByID.get(plugin.id);
    if (!entry) return null;
    const entryKey = getStoreEntryKey(entry);
    const missingAuth = entry.authRequired && !entry.authConfigured;
    return {
      from: entry.installedVersion,
      to: entry.version,
      blockedReason: missingAuth ? t('plugin_store.auth_required_hint') : '',
      installing: installingKey === entryKey,
      disabled:
        !connected ||
        missingAuth ||
        installed.actionBusy ||
        (Boolean(installingKey) && installingKey !== entryKey),
      onUpdate: () => store.openInstall(entry),
    };
  };

  const storeAction = (entry: PluginStoreEntry): StoreRowAction => {
    if (!entry.installed) return { kind: 'install' };
    if (entry.updateAvailable) return { kind: 'update' };
    const plugin = data?.plugins.find((item) => item.id === entry.id);
    return {
      kind: 'installed',
      configureDisabled: Boolean(plugin) && (!connected || installed.actionBusy),
      onConfigure: () => {
        if (plugin) {
          void installed.openConfigSheet(plugin);
        } else {
          setView('installed');
        }
      },
    };
  };

  const restartNames = store.restartRequiredKeys.map((key) => {
    const entry = store.data?.plugins.find((plugin) => getStoreEntryKey(plugin) === key);
    return entry ? getStoreEntryTitle(entry, i18n.language) : key;
  });

  const pluginsEnabled = data?.pluginsEnabled ?? store.data?.pluginsEnabled ?? true;
  const hasSearch = view === 'store' || (data?.plugins.length ?? 0) > 0;

  return (
    <div className="flex flex-col gap-panels">
      <PageHeader title={t('plugin_management.title')} />

      {!pluginsEnabled ? (
        <Alert variant="warn" role="status">
          <AlertTitle>{t('plugin_management.global_disabled_hint')}</AlertTitle>
          <AlertAction>
            <Button
              size="sm"
              render={<Link to="/config?field=pluginsEnabled" />}
              nativeButton={false}
            >
              {t('plugin_management.open_plugins_setting')}
            </Button>
          </AlertAction>
        </Alert>
      ) : null}
      {restartNames.length > 0 ? (
        <Alert variant="warn" role="status">
          <AlertTitle className="min-w-0 wrap-anywhere">
            {t('plugin_store.restart_required_banner', { plugins: restartNames.join(', ') })}
          </AlertTitle>
        </Alert>
      ) : null}

      <Tabs
        value={view}
        onValueChange={(next) => setView(parsePluginsView(String(next)))}
        className="gap-panels"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PluginViewSwitch
            installedCount={data?.plugins.length ?? 0}
            updatesAvailable={updatesByID.size > 0}
          />
          {hasSearch ? (
            <InputGroup className="md:w-72">
              <InputGroupInput
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={t('plugin_management.search_placeholder')}
                aria-label={t('plugin_management.search_label')}
              />
              <InputGroupAddon align="inline-end">
                <IconSearch size={16} />
              </InputGroupAddon>
            </InputGroup>
          ) : null}
        </div>

        <TabsContent value="installed" keepMounted className="flex flex-col gap-panels">
          <InstalledPluginsView
            data={data}
            loading={installed.loading}
            error={installed.error}
            plugins={visiblePlugins}
            query={query}
            getLogo={(plugin) => resolveAsset(getPluginLogo(plugin, storeEntries))}
            getStatus={rowStatus}
            getChecked={(plugin) =>
              installed.pendingToggle?.id === plugin.id
                ? installed.pendingToggle.enabled
                : plugin.enabled
            }
            getUpdate={rowUpdate}
            isRowDisabled={(plugin) =>
              !connected || installed.actionBusy || installingID === plugin.id
            }
            onToggle={installed.togglePlugin}
            onConfigure={installed.openConfigSheet}
            onDelete={installed.deletePlugin}
            onRetry={() => void installed.load()}
            onClearSearch={() => setFilter('')}
            onBrowseStore={() => setView('store')}
          />
        </TabsContent>

        {storeVisited ? (
          <TabsContent value="store" keepMounted className="flex flex-col gap-panels">
            <PluginStoreView
              data={store.data}
              error={store.error}
              loading={store.loading}
              entries={visibleEntries}
              query={query}
              connected={connected}
              actionBusy={installed.actionBusy}
              installingKey={installingKey}
              getLogo={(entry) => resolveAsset(entry.logo)}
              getAction={storeAction}
              onInstall={store.openInstall}
              onRetry={() => void loadStore()}
              onClearSearch={() => setFilter('')}
            />
          </TabsContent>
        ) : null}
      </Tabs>

      <PluginConfigSheet
        plugin={installed.editingPlugin}
        draft={installed.draft}
        saving={installed.savingConfig}
        onClose={installed.closeConfigSheet}
        onSave={installed.saveConfig}
        onDraftChange={installed.updateDraft}
      />
      <PluginInstallGateModal {...store.gateProps} />
      <PluginInstallOptionsModal {...store.installOptionsProps} />
    </div>
  );
}
