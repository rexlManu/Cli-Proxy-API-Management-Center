export type PluginsView = 'installed' | 'store';

export const PLUGIN_VIEWS: readonly PluginsView[] = ['installed', 'store'];

/** The Store view's address; the old `/plugin-store` route redirects here. */
export const PLUGINS_STORE_PATH = '/plugins?view=store';

export const parsePluginsView = (value: string | null): PluginsView =>
  value === 'store' ? 'store' : 'installed';

export const pluginViewTabId = (view: PluginsView) => `plugins-view-tab-${view}`;
export const pluginViewPanelId = (view: PluginsView) => `plugins-view-panel-${view}`;
