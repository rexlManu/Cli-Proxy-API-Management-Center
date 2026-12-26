import { apiClient } from './client';
import type { QuotaHistorySample } from '@/features/quota/quotaHistoryModel';
import type { KeyUsageRow, KeyWindow } from './clientKeys';

/** Another CLIProxyAPI server. Its keys stay on our server and are never returned. */
export interface ExternalProxy {
  id: string;
  /** Account ID that API key policies use for this proxy. */
  account: string;
  name: string;
  base_url: string;
  disabled: boolean;
  models: string[];
}

export interface ExternalProxyInput {
  name: string;
  base_url: string;
  /** Empty keeps the stored key while the endpoint stays the same. */
  api_key: string;
  management_key: string;
  disabled: boolean;
}

export interface ExternalSeat {
  /** Matches `auth` in the quota history of the proxy. */
  id: string;
  /** Matches `auth` in the usage rows of the proxy. */
  account: string;
  provider: string;
  name: string;
  plan?: string;
  disabled: boolean;
  status: string;
  quota: { window: KeyWindow; used: number; reset_at: number }[];
}

const PATH = '/external-proxies';
// The server reads every seat of the other proxy live, which can take a while.
const SEATS_TIMEOUT_MS = 60_000;

export const externalProxiesApi = {
  list: async (): Promise<ExternalProxy[]> =>
    (await apiClient.get<{ proxies: ExternalProxy[] }>(PATH)).proxies,

  save: (id: string | null, input: ExternalProxyInput) =>
    id === null ? apiClient.post(PATH, input) : apiClient.put(`${PATH}/${id}`, input),

  delete: (id: string) => apiClient.delete(`${PATH}/${id}`),

  seats: async (id: string): Promise<ExternalSeat[]> =>
    (
      await apiClient.get<{ seats: ExternalSeat[] }>(`${PATH}/${id}/seats`, {
        timeout: SEATS_TIMEOUT_MS,
      })
    ).seats,

  /** What our key used on each seat. Null when that server does not record usage. */
  usage: async (id: string, since: string): Promise<KeyUsageRow[] | null> =>
    (
      await apiClient.get<{ rows: KeyUsageRow[] | null }>(`${PATH}/${id}/usage`, {
        params: { since },
      })
    ).rows,

  /** Quota readings of its seats. Empty when that server does not record them. */
  quotaHistory: async (id: string, sinceSeconds: number): Promise<QuotaHistorySample[]> =>
    (
      await apiClient.get<{ samples: QuotaHistorySample[] | null }>(`${PATH}/${id}/quota-history`, {
        params: { since: sinceSeconds },
      })
    ).samples ?? [],
};
