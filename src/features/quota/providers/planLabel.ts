/** The plan name of an account, for hosts that print it beside the account name. */

import type { TFunction } from 'i18next';
import type {
  AntigravityQuotaState,
  AntigravityQuotaSubscription,
  ClaudeQuotaState,
  CodexQuotaState,
  DevinQuotaState,
  KimiQuotaState,
  MetaQuotaState,
  PluginQuotaState,
  XaiBillingSummary,
  XaiQuotaState,
} from '@/types';
import { XAI_SUPERGROK_HEAVY_LIMIT_CENTS, XAI_SUPERGROK_LIMIT_CENTS } from '../cardTier';
import type { QuotaCardState } from '.';
import { codexPlanLabel } from './codex/planLabel';
import type { QuotaProviderType } from './types';

export function antigravityPlanLabel(
  t: TFunction,
  subscription: AntigravityQuotaSubscription | null | undefined
): string | null {
  if (!subscription) return null;
  if (subscription.plan === 'free') return t('antigravity_subscription.plan_free');
  if (subscription.plan === 'pro') return t('antigravity_subscription.plan_pro');
  if (subscription.plan === 'ultra') return t('antigravity_subscription.plan_ultra');
  if (subscription.plan === 'ultra-lite') return t('antigravity_subscription.plan_ultra_lite');
  return (
    subscription.tierName ||
    subscription.tierId ||
    (subscription.plan === 'unknown' ? t('antigravity_subscription.plan_unknown') : null)
  );
}

export function xaiPlanLabel(t: TFunction, billing: XaiBillingSummary): string | null {
  if (billing.planLabel) return billing.planLabel;
  if (billing.mode === 'paid-health') return t('xai_quota.plan_paid');
  if (billing.monthlyLimitCents === XAI_SUPERGROK_LIMIT_CENTS) return t('xai_quota.plan_supergrok');
  if (billing.monthlyLimitCents === XAI_SUPERGROK_HEAVY_LIMIT_CENTS) {
    return t('xai_quota.plan_supergrok_heavy');
  }
  return null;
}

export const pluginPlanLabel = (
  subscription: AntigravityQuotaSubscription | null | undefined
): string | null => subscription?.tierName || subscription?.plan || subscription?.tierId || null;

export function quotaPlanLabel(
  t: TFunction,
  type: QuotaProviderType,
  state: QuotaCardState | undefined
): string | null {
  if (!state) return null;
  const quota: unknown = state;
  switch (type) {
    case 'claude': {
      const { planType } = quota as ClaudeQuotaState;
      return planType ? t(`claude_quota.${planType}`) : null;
    }
    case 'codex':
      return codexPlanLabel(t, (quota as CodexQuotaState).planType);
    case 'antigravity':
      return antigravityPlanLabel(t, (quota as AntigravityQuotaState).subscription);
    case 'kimi':
      return (quota as KimiQuotaState).planName || null;
    case 'devin':
      return (quota as DevinQuotaState).plan ?? null;
    case 'meta':
      return (quota as MetaQuotaState).data?.planName ?? null;
    case 'plugin':
      return pluginPlanLabel((quota as PluginQuotaState).subscription);
    case 'xai': {
      const { billing } = quota as XaiQuotaState;
      return billing ? xaiPlanLabel(t, billing) : null;
    }
    default:
      return null;
  }
}
