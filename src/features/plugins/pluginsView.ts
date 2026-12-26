export type PluginsView = 'installed' | 'store';

/** The Store view's address; the old `/plugin-store` route redirects here. */
export const PLUGINS_STORE_PATH = '/plugins?view=store';

export const parsePluginsView = (value: string | null): PluginsView =>
  value === 'store' ? 'store' : 'installed';
