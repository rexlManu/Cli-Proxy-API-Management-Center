/** One account as a row: who it is, a column for every limit, and its menu. */

import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Skeleton } from '@/components/ayane/skeleton';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { useQuotaAccount, type QuotaAccountProps } from '../hooks/useQuotaAccount';
import { quotaCells } from '../view';
import { LIMITS_GRID, limitsGridStyle, ROW_GRID, type QuotaListLayout } from './listLayout';
import { QuotaAccountDialogs, QuotaIdentity, QuotaNotices } from './QuotaAccountParts';
import { QuotaLimitRow } from './QuotaLimitRow';
import { QuotaResetCount } from './QuotaResets';

type QuotaRowProps = QuotaAccountProps & { layout: QuotaListLayout };

export function QuotaRow({ layout, ...props }: QuotaRowProps) {
  const { entry, quota, canRefresh, creditOverageSharedCount, onRefresh } = props;
  const { t } = useTranslation();
  const account = useQuotaAccount(props);
  const { name, loading, busy, reading, view, resets } = account;
  const { columns, headed, tracks } = layout;

  const cells = view ? quotaCells(view) : [];
  const slots = columns
    ? columns.map((column) => cells.find((cell) => cell.id === column.id) ?? null)
    : cells;
  // Empty places keep the columns of all rows, and the resets at the end, in line.
  const padding = headed ? tracks - slots.length : 0;
  // A zero only means something below its heading.
  const showResets = resets !== null && resets.count !== null && (headed || resets.count > 0);

  return (
    <div role="listitem" className={cn(ROW_GRID, 'py-3')}>
      <QuotaIdentity account={account} showProvider={columns === null} />
      <div className="@4xl/quota:order-1">
        <ActionMenu
          label={t('quota_management.account_actions', { name })}
          items={account.actions}
          busy={busy}
        />
      </div>
      <div
        className="col-span-2 flex min-w-0 flex-col gap-3 ay-stale @4xl/quota:col-span-1"
        aria-busy={loading}
        data-stale={(loading && reading !== null) || undefined}
      >
        <QuotaNotices
          account={account}
          quota={quota}
          canRefresh={canRefresh}
          onRefresh={onRefresh}
        />
        {view?.warning ? (
          <p role="status" className="text-xs wrap-anywhere text-warn">
            {view.warning}
          </p>
        ) : null}
        {view?.message ? <p className="text-fg-3">{view.message}</p> : null}
        {view && (cells.length > 0 || showResets) ? (
          <div className={LIMITS_GRID} style={limitsGridStyle(layout)}>
            {slots.map((cell, index) =>
              cell ? (
                <QuotaLimitRow
                  key={cell.id}
                  limit={cell.limit}
                  label={cell.label}
                  headed={headed}
                />
              ) : (
                <span key={index} className="hidden @4xl/quota:block" />
              )
            )}
            {Array.from({ length: padding }, (_, index) => (
              <span key={`empty-${index}`} className="hidden @4xl/quota:block" />
            ))}
            {showResets ? (
              <div className={cn(!resets.count && '@max-4xl/quota:hidden')}>
                <QuotaResetCount
                  label={resets.label}
                  count={resets.count ?? 0}
                  expires={resets.expires}
                  headed={headed}
                />
              </div>
            ) : null}
          </div>
        ) : loading && !view ? (
          <div className={LIMITS_GRID} style={limitsGridStyle(layout)} aria-hidden="true">
            {Array.from({ length: Math.min(tracks, 3) }, (_, index) => (
              <Skeleton key={index} className="h-8" />
            ))}
          </div>
        ) : null}
      </div>
      <QuotaAccountDialogs
        account={account}
        isClaude={entry.type === 'claude'}
        sharedCount={creditOverageSharedCount}
      />
    </div>
  );
}
