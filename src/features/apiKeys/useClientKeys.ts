import { useCallback, useEffect, useRef, useState } from 'react';
import { apiKeysApi, authFilesApi, clientKeysApi } from '@/services/api';
import type {
  AccountQuotaUsage,
  ClientKeyInfo,
  ConfigAccount,
  KeyUsageRow,
} from '@/services/api/clientKeys';
import {
  apiKeyNameFingerprint,
  readApiKeyNames,
  saveApiKeyName,
} from '@/features/config/apiKeyNames';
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
}

interface ClientKeysData {
  keys: ClientKey[];
  accounts: AccountQuotaUsage[];
  files: AuthFileItem[];
  configAccounts: ConfigAccount[];
  usage: KeyUsageRow[];
}

/** Older panels kept key names in the browser. Move them to the server once. */
async function moveBrowserNames(apiBase: string, keys: ClientKey[]): Promise<void> {
  const names = readApiKeyNames(apiBase);
  for (const key of keys) {
    const name = names[apiKeyNameFingerprint(apiBase, key.value)];
    if (!name) continue;
    if (!key.policy?.label) {
      const policy = { ...(key.policy ?? { limits: {} }), label: name };
      await clientKeysApi.savePolicy(key.id, policy);
      key.policy = policy;
    }
    saveApiKeyName(apiBase, key.value, '');
  }
}

async function loadClientKeys(apiBase: string): Promise<ClientKeysData> {
  const [values, info, files, usage] = await Promise.all([
    apiKeysApi.list(),
    clientKeysApi.list(),
    authFilesApi.list(),
    clientKeysApi.usage(utcDay(Date.now() - (USAGE_DAYS - 1) * DAY_MS)),
  ]);
  const infoById = new Map(info.keys.map((key) => [key.id, key]));
  const keys = values.map((value): ClientKey => {
    const id = clientKeyId(value);
    return { ...(infoById.get(id) ?? { id, policy: null, standings: [] }), value };
  });
  await moveBrowserNames(apiBase, keys).catch(() => {
    // The names stay in the browser and move on the next load.
  });
  return {
    keys,
    accounts: info.accounts,
    files: files.files ?? [],
    configAccounts: info.config_accounts,
    usage,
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
