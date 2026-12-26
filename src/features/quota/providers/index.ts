/**
 * One adapter per provider: how to read its quota and where the store keeps it. The page uses
 * them all through this untyped-state view; each data.ts keeps the exact types. How a state is
 * drawn is in views.ts.
 */

import type { TFunction } from 'i18next';
import { useQuotaStore } from '@/stores';
import type { AntigravityQuotaState, AuthFileItem } from '@/types';
import type { QuotaProviderType, QuotaStore } from './types';
import { ANTIGRAVITY_CONFIG } from './antigravity/data';
import { CLAUDE_CONFIG } from './claude/data';
import { DEVIN_CONFIG } from './devin/data';
import { CODEX_CONFIG } from './codex/data';
import { COPILOT_CONFIG } from './copilot/data';
import { GOOGLE_ULTRA_CONFIG } from './googleUltra/data';
import { META_CONFIG } from './meta/data';
import { KIMI_CONFIG } from './kimi/data';
import { PLUGIN_CONFIG } from './plugin/data';
import { XAI_CONFIG } from './xai/data';

/** 所有 provider 额度状态的公共骨架（各 *QuotaState 的结构子集）。 */
export interface QuotaCardState {
  status: 'idle' | 'loading' | 'success' | 'error';
  error?: string;
  errorStatus?: number;
  validation?: AntigravityQuotaState['validation'];
}

export interface QuotaAdapter {
  type: QuotaProviderType;
  i18nPrefix: string;
  filterFn: (file: AuthFileItem) => boolean;
  fetchQuota: (file: AuthFileItem, t: TFunction) => Promise<unknown>;
  enrichQuota?: (file: AuthFileItem, data: unknown, t: TFunction) => Promise<unknown>;
  resetQuota?: (file: AuthFileItem, t: TFunction, creditId: string) => Promise<QuotaCardState>;
  canResetQuota?: (quota: QuotaCardState) => boolean;
  storeSelector: (state: QuotaStore) => Record<string, QuotaCardState>;
  storeSetter: keyof QuotaStore;
  buildLoadingState: () => QuotaCardState;
  buildSuccessState: (data: unknown) => QuotaCardState;
  buildErrorState: (message: string, status?: number, cause?: unknown) => QuotaCardState;
}

export const QUOTA_ADAPTERS: Record<QuotaProviderType, QuotaAdapter> = {
  antigravity: ANTIGRAVITY_CONFIG as unknown as QuotaAdapter,
  claude: CLAUDE_CONFIG as unknown as QuotaAdapter,
  codex: CODEX_CONFIG as unknown as QuotaAdapter,
  devin: DEVIN_CONFIG as unknown as QuotaAdapter,
  kimi: KIMI_CONFIG as unknown as QuotaAdapter,
  copilot: COPILOT_CONFIG as unknown as QuotaAdapter,
  'google-ultra': GOOGLE_ULTRA_CONFIG as unknown as QuotaAdapter,
  meta: META_CONFIG as unknown as QuotaAdapter,
  plugin: PLUGIN_CONFIG as unknown as QuotaAdapter,
  xai: XAI_CONFIG as unknown as QuotaAdapter,
};

export type QuotaMapUpdater = (
  updater: (prev: Record<string, QuotaCardState>) => Record<string, QuotaCardState>
) => void;

/** 取 adapter 对应的 store setter（getState 直读，不建立订阅）。 */
export const getQuotaSetter = (adapter: QuotaAdapter): QuotaMapUpdater =>
  useQuotaStore.getState()[adapter.storeSetter] as unknown as QuotaMapUpdater;

/** 取 adapter 对应的额度缓存快照（getState 直读，不建立订阅）。 */
export const getQuotaMap = (adapter: QuotaAdapter): Record<string, QuotaCardState> =>
  adapter.storeSelector(useQuotaStore.getState() as unknown as QuotaStore);
