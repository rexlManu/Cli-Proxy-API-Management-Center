import { apiClient } from './client';

/** Percentages of an upstream quota window. A missing value means no limit. */
export interface KeyLimits {
  account_5h?: number;
  account_weekly?: number;
  own_5h?: number;
  own_weekly?: number;
}

export interface KeyAccountRule extends KeyLimits {
  /** Relative share of new sessions. Missing counts as 1, 0 means backup only. */
  weight?: number;
}

export interface KeyPolicy {
  label?: string;
  /** True when the key may only use the listed accounts. */
  restrict?: boolean;
  /** Keyed by credential ID. */
  accounts?: Record<string, KeyAccountRule>;
  limits: KeyLimits;
}

export type KeyWindow = '5h' | 'weekly';

export interface KeyStanding {
  provider: string;
  window: KeyWindow;
  accounts: number;
  used: number;
  own: number;
  reset_at?: number;
}

export interface ClientKeyInfo {
  /** SHA-256 of the key. The server never returns the key itself here. */
  id: string;
  policy: KeyPolicy | null;
  standings: KeyStanding[];
}

export interface AccountQuotaUsage {
  id: string;
  provider: string;
  window: KeyWindow;
  used: number;
  reset_at: number;
}

/** An account from the provider settings, which the credentials list does not contain. */
export interface ConfigAccount {
  id: string;
  provider: string;
  label: string;
}

export interface KeyUsageRow {
  day: string;
  key: string;
  auth: string;
  model: string;
  requests: number;
  failed?: number;
  input?: number;
  cache_read?: number;
  cache_write?: number;
  output?: number;
  other?: number;
}

export const clientKeysApi = {
  list: () =>
    apiClient.get<{
      keys: ClientKeyInfo[];
      accounts: AccountQuotaUsage[];
      config_accounts: ConfigAccount[];
    }>('/client-keys'),

  usage: async (since: string): Promise<KeyUsageRow[]> => {
    const payload = await apiClient.get<{ rows: KeyUsageRow[] }>('/client-keys/usage', {
      params: { since },
    });
    return payload.rows;
  },

  savePolicy: (id: string, policy: KeyPolicy) => apiClient.put(`/client-keys/${id}/policy`, policy),
};
