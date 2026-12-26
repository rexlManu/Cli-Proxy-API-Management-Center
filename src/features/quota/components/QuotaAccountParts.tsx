/** The parts of an account that rows and cards share. */

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { getTypeLabel } from '@/features/authFiles/constants';
import { formatInstantShort } from '@/utils/quota';
import type { QuotaAccount } from '../hooks/useQuotaAccount';
import type { QuotaCardState } from '../providers';
import { ClaudeResetGrantDialog } from '../providers/claude/ClaudeResetGrantDialog';
import { CodexCreditOverageDialog } from '../providers/codex/CodexCreditOverageDialog';
import { QuotaErrorMessage } from './QuotaErrorMessage';
import { QuotaPlan } from './QuotaPlan';

/** Name, plan and renewal. `showProvider` is off below a heading that already names it. */
export function QuotaIdentity({
  account: { provider, name, fullName, view, renews },
  showProvider,
  showRenewal = true,
}: {
  account: QuotaAccount;
  showProvider: boolean;
  /** Off where the renewal date is among the details. */
  showRenewal?: boolean;
}) {
  const { t } = useTranslation();
  const providerName = getTypeLabel(t, provider);
  const renewal = showRenewal ? renews : null;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {showProvider ? (
        <span title={providerName} className="shrink-0">
          <ProviderLogo provider={provider} />
          <span className="sr-only">{providerName}</span>
        </span>
      ) : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="truncate text-sm font-semibold" title={fullName}>
          {name}
        </h3>
        {view?.plan || renewal ? (
          <p className="truncate text-xs text-fg-3 tabular-nums">
            {view?.plan ? <QuotaPlan plan={view.plan} /> : null}
            {view?.plan && renewal ? ' · ' : null}
            {renewal}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * What stands above the limits: a failed check with its fix, a reset whose outcome is unknown,
 * or the offer to check an account that was never read.
 */
export function QuotaNotices({
  account: { status, loading, reading, view, i18nPrefix, observedAtMs, claudeReset },
  quota,
  canRefresh,
  onRefresh,
}: {
  account: QuotaAccount;
  quota?: QuotaCardState;
  canRefresh: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      {loading ? (
        <span role="status" className="sr-only">
          {t(`${i18nPrefix}.loading`)}
        </span>
      ) : null}
      {status === 'error' && quota ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-56 wrap-anywhere text-negative">
            <QuotaErrorMessage quota={quota} i18nPrefix={i18nPrefix} />
            {observedAtMs !== null ? (
              <span className="text-fg-3">
                {' '}
                {t('quota_management.values_from', { time: formatInstantShort(observedAtMs) })}
              </span>
            ) : null}
          </p>
          <Button variant="secondary" size="sm" onClick={onRefresh} disabled={!canRefresh}>
            {t('common.try_again')}
          </Button>
        </div>
      ) : null}
      {status === 'idle' && !reading ? (
        <div>
          <Button variant="secondary" size="sm" onClick={onRefresh} disabled={!canRefresh}>
            {t(`${i18nPrefix}.idle`)}
          </Button>
        </div>
      ) : null}
      {/* An unresolved reset may have been spent, so every layout says so. */}
      {view && claudeReset.pendingGrantId ? <ClaudeResetMessage account={claudeReset} /> : null}
    </>
  );
}

/** Why the banked resets are unknown, or that one may have been spent. */
export function ClaudeResetMessage({
  account: { message },
}: {
  account: QuotaAccount['claudeReset'];
}) {
  const { t } = useTranslation();
  if (!message) return null;
  return (
    <p role="status" className="text-xs wrap-anywhere text-warn">
      {t(`claude_reset.${message}`)}
    </p>
  );
}

/** The dialogs behind the account's menu. Both can spend something, so both ask first. */
export function QuotaAccountDialogs({
  account: { name, claudeReset, creditOverage },
  isClaude,
  sharedCount = 1,
}: {
  account: QuotaAccount;
  isClaude: boolean;
  sharedCount?: number;
}) {
  return (
    <>
      {isClaude ? (
        <ClaudeResetGrantDialog
          open={claudeReset.open}
          grants={claudeReset.grants}
          selected={claudeReset.selected}
          canRedeemGrant={claudeReset.canRedeemGrant}
          onSelect={claudeReset.selectGrant}
          busy={claudeReset.busy}
          loading={claudeReset.loading}
          pendingGrantId={claudeReset.pendingGrantId}
          message={claudeReset.message}
          name={name}
          onConfirm={() => void claudeReset.confirm()}
          onClose={claudeReset.closeDialog}
        />
      ) : null}
      {creditOverage.context ? (
        <CodexCreditOverageDialog
          open={creditOverage.open}
          context={creditOverage.context}
          entry={creditOverage.entry}
          operation={creditOverage.operation}
          writeDisabled={creditOverage.writeDisabled}
          contextCurrent={creditOverage.contextCurrent}
          sharedCredentialCount={sharedCount}
          selection={creditOverage.selection}
          pendingTarget={creditOverage.pendingTarget}
          feedback={creditOverage.feedback}
          onSelect={creditOverage.selectValue}
          onSave={() => void creditOverage.save()}
          onClose={creditOverage.closeDialog}
        />
      ) : null}
    </>
  );
}
