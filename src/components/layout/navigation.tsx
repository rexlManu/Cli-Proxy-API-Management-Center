import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import {
  IconExternalLink,
  IconKey,
  IconSidebarAuthFiles,
  IconSidebarConfig,
  IconSidebarDashboard,
  IconSidebarLogs,
  IconSidebarPlugins,
  IconSidebarProviders,
  IconSidebarQuota,
  IconSidebarRouting,
  IconSidebarSystem,
  IconSidebarUsage,
} from '@/components/ui/icons';
import {
  resolvePluginAssetURL,
  type PluginResourceEntry,
} from '@/features/plugins/pluginResources';
import { PluginIcon } from './PluginIcon';

export interface NavLinkItem {
  path: string;
  label: string;
  /** What the page is about; shown in the tooltip of the collapsed sidebar. */
  meta: string;
  icon?: ReactNode;
  count?: { value: number; label: string };
}

/** A plugin with several pages. */
export interface NavFolderItem {
  id: string;
  label: string;
  meta: string;
  icon: ReactNode;
  pages: NavLinkItem[];
}

export type NavItem = NavLinkItem | NavFolderItem;

export interface NavGroup {
  id: string;
  label?: string;
  items: NavItem[];
}

const PAGES = [
  {
    id: 'overview',
    items: [
      { path: '/', key: 'dashboard', icon: <IconSidebarDashboard /> },
      { path: '/quota', key: 'quota_management', icon: <IconSidebarQuota /> },
      { path: '/usage', key: 'usage', icon: <IconSidebarUsage /> },
      { path: '/logs', key: 'logs', icon: <IconSidebarLogs /> },
    ],
  },
  {
    id: 'gateway',
    items: [
      { path: '/auth-files', key: 'auth_files', icon: <IconSidebarAuthFiles /> },
      { path: '/ai-providers', key: 'ai_providers', icon: <IconSidebarProviders /> },
      { path: '/external-proxies', key: 'external_proxies', icon: <IconExternalLink /> },
      { path: '/api-keys', key: 'api_keys', icon: <IconKey /> },
      { path: '/routing', key: 'routing', icon: <IconSidebarRouting /> },
    ],
  },
  {
    id: 'control',
    items: [
      { path: '/config', key: 'config_management', icon: <IconSidebarConfig /> },
      { path: '/plugins', key: 'plugins', icon: <IconSidebarPlugins /> },
      { path: '/system', key: 'system_info', icon: <IconSidebarSystem /> },
    ],
  },
];

function pluginItems(
  resources: readonly PluginResourceEntry[],
  apiBase: string,
  t: TFunction
): NavItem[] {
  const byPlugin = new Map<string, PluginResourceEntry[]>();
  for (const resource of resources) {
    byPlugin.set(resource.pluginID, [...(byPlugin.get(resource.pluginID) ?? []), resource]);
  }
  return [...byPlugin].map(([pluginID, entries]): NavItem => {
    const icon = <PluginIcon src={resolvePluginAssetURL(entries[0].pluginLogo, apiBase)} />;
    const pages = entries.map((entry): NavLinkItem => ({
      path: entry.route,
      label: entry.label,
      meta: entry.description,
    }));
    if (pages.length === 1) return { ...pages[0], icon };
    return {
      id: pluginID,
      label: entries[0].pluginTitle,
      meta: t('plugin_resource.page_count', { count: pages.length }),
      icon,
      pages,
    };
  });
}

/** The sidebar's groups, also the pages of the command palette. */
export function buildNavigation({
  t,
  supportsPlugin,
  accountCount,
  pluginResources,
  apiBase,
}: {
  t: TFunction;
  supportsPlugin: boolean;
  accountCount: number | null;
  pluginResources: readonly PluginResourceEntry[];
  apiBase: string;
}): NavGroup[] {
  const groups = PAGES.map(({ id, items }): NavGroup => ({
    id,
    items: items
      .filter((item) => item.path !== '/plugins' || supportsPlugin)
      .map(({ path, key, icon }) => ({
        path,
        icon,
        label: t(`nav.${key}`),
        meta: t(`nav_meta.${key}`),
        count:
          path === '/auth-files' && accountCount !== null
            ? {
                value: accountCount,
                label: t('sidebar.auth_files_count', { count: accountCount }),
              }
            : undefined,
      })),
  }));
  if (supportsPlugin && pluginResources.length > 0) {
    groups.push({
      id: 'plugin-pages',
      label: t('nav_groups.plugin_pages'),
      items: pluginItems(pluginResources, apiBase, t),
    });
  }
  return groups;
}

export const navLinksOf = (groups: readonly NavGroup[]): NavLinkItem[] =>
  groups.flatMap((group) => group.items.flatMap((item) => ('pages' in item ? item.pages : [item])));

export function isActivePath(path: string, pathname: string) {
  if (path === '/') return pathname === '/' || pathname === '/dashboard';
  // Signing in is a step of adding an account.
  if (path === '/auth-files' && pathname === '/oauth') return true;
  return pathname === path || pathname.startsWith(`${path}/`);
}
