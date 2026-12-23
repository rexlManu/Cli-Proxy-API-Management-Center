import { apiClient } from './client';
import type { KeyWindow } from './clientKeys';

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
  id: string;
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
};
