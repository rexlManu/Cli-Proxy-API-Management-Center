/**
 * Everything a row or a card needs to show one account and to act on it. The two differ only
 * in how they draw it.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActionMenuItem } from '@/components/ui/ActionMenu';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import type { AnthropicResetGrant } from '@/services/api/claudeResetGrants';
import type { ClaudeQuotaState, CodexQuotaState } from '@/types';
import { formatRelativeInstant, parseIsoToMs } from '@/utils/quota';
import { getQuotaDisplayName } from '@/utils/quota/identity';
import { maskQuotaEmail, quotaAccountName } from '../ledger';
import { isQuotaRefreshDisabled, type QuotaFileEntry } from '../logic';
import { QUOTA_ADAPTERS, type QuotaCardState } from '../providers';
import { hasClaudeUsageData } from '../providers/claude/data';
import { useClaudeResetGrants } from '../providers/claude/ClaudeResetGrants';
import { useCodexCreditOverage } from '../providers/codex/useCodexCreditOverage';
import { nextExpiry } from '../view';
import { useQuotaView, useQuotaViewContext } from './useQuotaView';

export interface QuotaAccountProps {
  entry: QuotaFileEntry;
  showEmails?: boolean;
  quota?: QuotaCardState;
  /** The state to draw: the last reading while a new one is on its way. */
  shown?: QuotaCardState;
  canRefresh: boolean;
  resetting: boolean;
  /** Codex only: credentials in the panel sharing this account user's credit setting. */
  creditOverageSharedCount?: number;
  onRefresh: () => void;
  onReset: () => void;
}

export function useQuotaAccount({
  entry: { type, file },
  showEmails = true,
  quota,
  shown = quota,
  canRefresh,
  resetting,
  onRefresh,
  onReset,
}: QuotaAccountProps) {
  const { t } = useTranslation();
  const { now, language } = useQuotaViewContext();
  const adapter = QUOTA_ADAPTERS[type];

  const status = quota?.status ?? 'idle';
  const loading = status === 'loading';
  // Claude keeps its last reading in the store, also after a failed refresh.
  const hasReading =
    shown?.status === 'success' ||
    (type === 'claude' && hasClaudeUsageData(shown as ClaudeQuotaState | undefined));
  // The error line already says that these values are old.
  const reading =
    hasReading && shown
      ? status === 'error'
        ? ({ ...shown, stale: false } as QuotaCardState)
        : shown
      : null;
  const view = useQuotaView(type, reading);

  const provider =
    type === 'plugin'
      ? String(
          file.quotaProvider ?? file['quota_provider'] ?? file.provider ?? file.type ?? 'plugin'
        )
      : type;
  // The account as every other page names it. The full file name stays in the tooltip.
  const fullName = getQuotaDisplayName(file);
  const identity = deriveAuthFileIdentity(file);
  const accountName =
    identity.kind === 'fileName' ? quotaAccountName(fullName, provider) : identity.primary;
  const visible = (name: string) => (showEmails ? name : maskQuotaEmail(name));

  const claudeReset = useClaudeResetGrants(
    file,
    type === 'claude' && status !== 'idle',
    !canRefresh || loading || resetting,
    quota,
    onRefresh
  );
  const creditOverage = useCodexCreditOverage(
    file,
    type === 'codex' ? (quota as CodexQuotaState | undefined) : undefined,
    !canRefresh || loading || resetting
  );

  // Kept while the grants are read again, so a refresh does not make them blink.
  const [grants, setGrants] = useState<readonly AnthropicResetGrant[] | null>(null);
  if (claudeReset.readGrants && claudeReset.readGrants !== grants) {
    setGrants(claudeReset.readGrants);
  }
  const openGrants = (grants ?? []).filter((grant) => grant.resetsLeft > 0);

  const hasClaudeResets = type === 'claude' && status !== 'idle';
  /** Manual resets left. The count is null while unknown, undefined where there are none. */
  const resets = hasClaudeResets
    ? {
        label: t('claude_reset.title'),
        count: grants ? openGrants.reduce((sum, grant) => sum + grant.resetsLeft, 0) : null,
        expires: nextExpiry(
          openGrants.map((grant) => grant.endsAt),
          { now, language }
        ),
      }
    : view?.resets
      ? {
          label: t('codex_quota.reset_credits_label'),
          count: view.resets.count,
          expires: view.resets.nextExpiry,
        }
      : null;

  const actions: ActionMenuItem[] = [
    {
      label: t('auth_files.quota_refresh_single'),
      onSelect: onRefresh,
      disabled: isQuotaRefreshDisabled(canRefresh, loading, resetting || claudeReset.busy),
    },
  ];
  // Unknown counts keep the action, because its dialog can still check.
  if (hasClaudeResets && claudeReset.count !== 0) {
    actions.push({
      label: t(`claude_reset.${claudeReset.buttonLabel}`),
      onSelect: claudeReset.openDialog,
      disabled: claudeReset.blocked,
    });
  }
  if (status === 'success' && adapter.resetQuota && quota && adapter.canResetQuota?.(quota)) {
    actions.push({
      label: t('codex_quota.reset_button'),
      onSelect: onReset,
      disabled: !canRefresh || resetting,
    });
  }
  if (creditOverage.visible) {
    actions.push({
      label: t('codex_quota.credit_overage_label'),
      onSelect: creditOverage.openDialog,
      disabled: creditOverage.blocked,
    });
  }

  const renewsAtMs = view?.renewsAtMs ?? null;
  return {
    provider,
    i18nPrefix: adapter.i18nPrefix,
    name: visible(accountName),
    fullName: visible(fullName),
    status,
    loading,
    /** A reset is being spent. */
    busy: resetting || claudeReset.busy,
    reading,
    view,
    observedAtMs: reading ? parseIsoToMs((reading as ClaudeQuotaState).observedAt) : null,
    renews:
      renewsAtMs !== null && renewsAtMs > now
        ? t('quota_management.renews', { time: formatRelativeInstant(renewsAtMs, now, language) })
        : null,
    resets,
    grants: grants ?? [],
    claudeReset,
    creditOverage,
    actions,
  };
}

export type QuotaAccount = ReturnType<typeof useQuotaAccount>;
