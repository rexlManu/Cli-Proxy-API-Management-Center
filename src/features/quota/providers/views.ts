/** The view of every provider's quota state. */

import type {
  AntigravityQuotaState,
  ClaudeQuotaState,
  CodexQuotaState,
  CopilotQuotaState,
  DevinQuotaState,
  GoogleUltraQuotaState,
  KimiQuotaState,
  MetaQuotaState,
  PluginQuotaState,
  XaiQuotaState,
} from '@/types';
import type { QuotaView, QuotaViewContext } from '../view';
import type { QuotaCardState } from '.';
import { antigravityQuotaView } from './antigravity/view';
import { claudeQuotaView } from './claude/view';
import { codexQuotaView } from './codex/view';
import { copilotQuotaView } from './copilot/view';
import { devinQuotaView } from './devin/view';
import { googleUltraQuotaView } from './googleUltra/view';
import { kimiQuotaView } from './kimi/view';
import { metaQuotaView } from './meta/view';
import { pluginQuotaView } from './plugin/view';
import type { QuotaProviderType } from './types';
import { xaiQuotaView } from './xai/view';

interface QuotaStateByType {
  antigravity: AntigravityQuotaState;
  claude: ClaudeQuotaState;
  codex: CodexQuotaState;
  copilot: CopilotQuotaState;
  devin: DevinQuotaState;
  'google-ultra': GoogleUltraQuotaState;
  kimi: KimiQuotaState;
  meta: MetaQuotaState;
  plugin: PluginQuotaState;
  xai: XaiQuotaState;
}

const VIEWS: {
  [T in QuotaProviderType]: (quota: QuotaStateByType[T], context: QuotaViewContext) => QuotaView;
} = {
  antigravity: antigravityQuotaView,
  claude: claudeQuotaView,
  codex: codexQuotaView,
  copilot: copilotQuotaView,
  devin: devinQuotaView,
  'google-ultra': googleUltraQuotaView,
  kimi: kimiQuotaView,
  meta: metaQuotaView,
  plugin: pluginQuotaView,
  xai: xaiQuotaView,
};

/** `quota` must be a state of `type` with a reading; the store keeps one map per type. */
export const quotaView = (
  type: QuotaProviderType,
  quota: QuotaCardState,
  context: QuotaViewContext
): QuotaView =>
  (VIEWS[type] as (quota: QuotaCardState, context: QuotaViewContext) => QuotaView)(quota, context);
