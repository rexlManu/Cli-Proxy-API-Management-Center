/** One account as a card: everything the provider reports, or only the limits. */

import { useTranslation } from 'react-i18next';
import { Button as IconButton } from '@/components/ayane/button';
import { Card, CardContent } from '@/components/ayane/card';
import { Skeleton } from '@/components/ayane/skeleton';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { IconChevronDown, IconChevronUp } from '@/components/ui/icons';
import { useQuotaAccount, type QuotaAccountProps } from '../hooks/useQuotaAccount';
import { ClaudeResetGrantDetails } from '../providers/claude/ClaudeResetGrantDetails';
import { CodexCreditOverageRow } from '../providers/codex/CodexCreditOverageRow';
import {
  ClaudeResetMessage,
  QuotaAccountDialogs,
  QuotaIdentity,
  QuotaNotices,
} from './QuotaAccountParts';
import { QuotaDetails } from './QuotaDetails';
import { QuotaResetCount } from './QuotaResets';

type QuotaCardProps = QuotaAccountProps & {
  /**
   * Compact layout only: true shows only names, numbers and bars, false the full card.
   * Undefined (other layouts) shows the full card without a toggle.
   */
  glance?: boolean;
  onToggleGlance?: () => void;
};

export function QuotaCard({ glance, onToggleGlance, ...props }: QuotaCardProps) {
  const { entry, quota, canRefresh, creditOverageSharedCount, onRefresh } = props;
  const { t } = useTranslation();
  const account = useQuotaAccount(props);
  const { name, loading, busy, reading, resets, claudeReset, creditOverage } = account;
  const isClaude = entry.type === 'claude';
  const toggleLabel = t(glance ? 'card_layout.show_details' : 'card_layout.hide_details');

  const afterLimits = isClaude ? (
    <>
      {glance && resets?.count ? (
        <QuotaResetCount label={resets.label} count={resets.count} />
      ) : null}
      {glance ? null : <ClaudeResetGrantDetails grants={account.grants} />}
      {/* A pending reset already has its notice above the limits. */}
      {!glance && !claudeReset.pendingGrantId ? <ClaudeResetMessage account={claudeReset} /> : null}
    </>
  ) : creditOverage.visible && !glance ? (
    <CodexCreditOverageRow
      entry={creditOverage.entry}
      disabled={creditOverage.blocked}
      name={name}
      onManage={creditOverage.openDialog}
    />
  ) : undefined;

  return (
    <Card className="h-full min-w-0 gap-4">
      <CardContent className="flex items-start justify-between gap-2">
        <QuotaIdentity account={account} showProvider showRenewal={glance === true} />
        <div className="-my-1 -mr-1.5 flex shrink-0">
          {glance === undefined ? null : (
            <IconButton
              variant="ghost"
              size="icon"
              onClick={onToggleGlance}
              aria-expanded={!glance}
              aria-label={`${toggleLabel}: ${name}`}
              title={toggleLabel}
            >
              {glance ? <IconChevronDown /> : <IconChevronUp />}
            </IconButton>
          )}
          <ActionMenu
            label={t('quota_management.account_actions', { name })}
            items={account.actions}
            busy={busy}
          />
        </div>
      </CardContent>
      <CardContent
        className="flex flex-col gap-3.5 ay-stale"
        aria-busy={loading}
        data-stale={(loading && reading !== null) || undefined}
      >
        <QuotaNotices
          account={account}
          quota={quota}
          canRefresh={canRefresh}
          onRefresh={onRefresh}
        />
        {reading ? (
          <QuotaDetails
            type={entry.type}
            quota={reading}
            glance={glance}
            showPlan={false}
            afterLimits={afterLimits}
          />
        ) : loading ? (
          <>
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </>
        ) : null}
      </CardContent>
      <QuotaAccountDialogs
        account={account}
        isClaude={isClaude}
        sharedCount={creditOverageSharedCount}
      />
    </Card>
  );
}
