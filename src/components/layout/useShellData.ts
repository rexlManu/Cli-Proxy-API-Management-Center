import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH_FILES_CHANGED_EVENT } from '@/features/authFiles/authFilesEvents';
import {
  collectPluginResourceEntries,
  PLUGIN_RESOURCES_REFRESH_EVENT,
  type PluginResourceEntry,
} from '@/features/plugins/pluginResources';
import { collectPluginProviderLogos, EMPTY_PROVIDER_LOGOS } from '@/features/plugins/providerLogos';
import { authFilesApi, pluginsApi } from '@/services/api';
import { useAuthStore } from '@/stores';
import type { AuthFileItem } from '@/types';

const NO_RESOURCES: PluginResourceEntry[] = [];

/** What the shell itself needs from the server: the accounts and the pages plugins add. */
export function useShellData() {
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const apiBase = useAuthStore((state) => state.apiBase);
  const supportsPlugin = useAuthStore((state) => state.supportsPlugin);

  const [authFiles, setAuthFiles] = useState<AuthFileItem[] | null>(null);
  const [pluginData, setPluginData] = useState<{
    apiBase: string;
    resources: PluginResourceEntry[];
    logos: ReadonlyMap<string, string>;
  } | null>(null);
  // A late answer of an older request must not replace a newer one.
  const pluginRequestRef = useRef(0);
  const authFilesRequestRef = useRef(0);

  const loadPluginResources = useCallback(async () => {
    const requestID = ++pluginRequestRef.current;
    if (connectionStatus !== 'connected' || !supportsPlugin) {
      setPluginData(null);
      return;
    }

    try {
      const { plugins } = await pluginsApi.list();
      if (requestID !== pluginRequestRef.current) return;
      setPluginData({
        apiBase,
        resources: collectPluginResourceEntries(plugins),
        logos: collectPluginProviderLogos(plugins, apiBase),
      });
    } catch {
      if (requestID === pluginRequestRef.current) setPluginData(null);
    }
  }, [apiBase, connectionStatus, supportsPlugin]);

  const loadAuthFiles = useCallback(async () => {
    const requestID = ++authFilesRequestRef.current;
    if (connectionStatus !== 'connected') {
      setAuthFiles(null);
      return;
    }

    try {
      const response = await authFilesApi.list();
      if (requestID !== authFilesRequestRef.current) return;
      setAuthFiles(Array.isArray(response?.files) ? response.files : null);
    } catch {
      if (requestID === authFilesRequestRef.current) setAuthFiles(null);
    }
  }, [connectionStatus]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPluginResources();
      void loadAuthFiles();
    }, 0);

    window.addEventListener(PLUGIN_RESOURCES_REFRESH_EVENT, loadPluginResources);
    window.addEventListener(AUTH_FILES_CHANGED_EVENT, loadAuthFiles);

    return () => {
      pluginRequestRef.current += 1;
      authFilesRequestRef.current += 1;
      window.clearTimeout(timer);
      window.removeEventListener(PLUGIN_RESOURCES_REFRESH_EVENT, loadPluginResources);
      window.removeEventListener(AUTH_FILES_CHANGED_EVENT, loadAuthFiles);
    };
  }, [apiBase, loadPluginResources, loadAuthFiles]);

  const currentPlugins =
    connectionStatus === 'connected' && supportsPlugin && pluginData?.apiBase === apiBase
      ? pluginData
      : null;

  return {
    authFiles,
    pluginResources: currentPlugins?.resources ?? NO_RESOURCES,
    pluginLogos: currentPlugins?.logos ?? EMPTY_PROVIDER_LOGOS,
    reload: () => [loadPluginResources(), loadAuthFiles()],
  };
}
