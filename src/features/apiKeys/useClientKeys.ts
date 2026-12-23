import { useCallback, useEffect, useRef, useState } from 'react';
import { apiKeysApi, authFilesApi, clientKeysApi, externalProxiesApi } from '@/services/api';
import type {
  AccountQuotaUsage,
  ClientKeyInfo,
  ConfigAccount,
  KeyUsageRow,
} from '@/services/api/clientKeys';
import type { ExternalProxy } from '@/services/api/externalProxies';
import { apiKeyNameFingerprint, readApiKeyNames } from '@/features/config/apiKeyNames';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useAuthStore } from '@/stores';
import type { AuthFileItem } from '@/types';
import { DAY_MS } from '@/utils/time/durations';
import { getErrorMessage } from '@/utils/helpers';
import { clientKeyId, utcDay } from './model';

export const USAGE_DAYS = 30;
const REFRESH_MS = 60_000;

export interface ClientKey extends ClientKeyInfo {
  /** The key itself, from the server configuration. */
  value: string;
  /** The label, or the name an older panel version kept in this browser. */
  name: string;
}

interface ClientKeysData {
  keys: ClientKey[];
  accounts: AccountQuotaUsage[];
  files: AuthFileItem[];
  configAccounts: ConfigAccount[];
  externalProxies: ExternalProxy[];
  usage: KeyUsageRow[];
}

async function loadClientKeys(apiBase: string): Promise<ClientKeysData> {
  const [values, info, files, usage, externalProxies] = await Promise.all([
    apiKeysApi.list(),
    clientKeysApi.list(),
    authFilesApi.list(),
    clientKeysApi.usage(utcDay(Date.now() - (USAGE_DAYS - 1) * DAY_MS)),
    externalProxiesApi.list(),
  ]);
  const infoById = new Map(info.keys.map((key) => [key.id, key]));
  const browserNames = readApiKeyNames(apiBase);
  const keys = values.map((value): ClientKey => {
    const id = clientKeyId(value);
    const entry = infoById.get(id) ?? { id, policy: null, standings: [] };
    const name = entry.policy?.label || browserNames[apiKeyNameFingerprint(apiBase, value)] || '';
    return { ...entry, value, name };
  });
  return {
    keys,
    accounts: info.accounts,
    files: files.files ?? [],
    configAccounts: info.config_accounts,
    usage,
    externalProxies,
  };
}

/** Keys, policies and usage of the connected server. Mount with a key per connection. */
export function useClientKeys() {
  const apiBase = useAuthStore((state) => state.apiBase);
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const [data, setData] = useState<ClientKeysData | null>(null);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    if (!connected) return;
    try {
      const next = await loadClientKeys(apiBase);
      if (request !== requestRef.current) return;
      setData(next);
      setError('');
    } catch (cause: unknown) {
      if (request === requestRef.current) setError(getErrorMessage(cause));
    }
  }, [apiBase, connected]);

  useHeaderRefresh(reload);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => void reload(), REFRESH_MS);
    return () => {
      requestRef.current += 1;
      clearInterval(timer);
    };
  }, [reload]);

  return { data, error, reload };
}
