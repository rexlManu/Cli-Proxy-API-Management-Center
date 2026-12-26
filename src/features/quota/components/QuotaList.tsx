/** Accounts as rows on one sheet. The rows of one provider share columns and a heading. */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Card } from '@/components/ayane/card';
import { List } from '@/components/ayane/list-row';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { InfoTip } from '@/components/ui/Tooltip';
import { getTypeLabel } from '@/features/authFiles/constants';
import { useQuotaViewContext } from '../hooks/useQuotaView';
import { weeklyTotal } from '../ledger';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import type { QuotaProviderType } from '../providers/types';
import { quotaView } from '../providers/views';
import { mergeColumns, quotaCells } from '../view';
import { LIMITS_GRID, limitsGridStyle, ROW_GRID, type QuotaListLayout } from './listLayout';

/** Fewer limits leave room free, so the bars of all providers have about the same length. */
const MIN_TRACKS = 3;
/** With more limits than this the rows wrap and every limit carries its own name. */
const MAX_TRACKS = 4;

const RESETS_LABEL: Partial<Record<QuotaProviderType, string>> = {
  claude: 'claude_reset.title',
  codex: 'codex_quota.reset_credits_label',
};

interface QuotaListProps {
  entries: readonly QuotaFileEntry[];
  renderRow: (entry: QuotaFileEntry, layout: QuotaListLayout) => ReactNode;
}

/** Every account in one list, whatever its provider. */
export function QuotaList({ entries, renderRow }: QuotaListProps) {
  const layout = { columns: null, headed: false, tracks: MAX_TRACKS };
  return (
    <Card className="@container/quota gap-0 py-0">
      <List>{entries.map((entry) => renderRow(entry, layout))}</List>
    </Card>
  );
}

export function QuotaProviderList({
  provider,
  entries,
  allEntries,
  quotaFor,
  renderRow,
}: QuotaListProps & {
  provider: QuotaProviderType;
  /** Also those on other pages: the total counts them. */
  allEntries: readonly QuotaFileEntry[];
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined;
}) {
  const { t } = useTranslation();
  const context = useQuotaViewContext();
  const total = weeklyTotal(provider, allEntries, quotaFor);
  const name = getTypeLabel(t, provider);

  const columns = mergeColumns(
    entries.map((entry) => {
      const quota = quotaFor(entry);
      // Every state has its (possibly empty) limits; only an account never read has none.
      return quota ? quotaCells(quotaView(provider, quota, context)) : [];
    })
  );
  const headed = columns.length <= MAX_TRACKS;
  const resetsLabel = RESETS_LABEL[provider];
  const layout: QuotaListLayout = {
    columns,
    headed,
    tracks: headed ? Math.max(MIN_TRACKS, columns.length) : MAX_TRACKS,
  };

  return (
    <Card aria-label={name} className="@container/quota gap-0 py-0">
      <header className={cn(ROW_GRID, 'border-b border-line py-2.5')}>
        <div className="flex min-w-0 items-center gap-2.5 @max-4xl/quota:col-span-2">
          <ProviderLogo provider={provider} />
          <div className="flex min-w-0 flex-1 flex-col gap-x-3 @max-4xl/quota:flex-row @max-4xl/quota:items-baseline @max-4xl/quota:justify-between">
            <h2 className="text-base">{name}</h2>
            {total ? (
              <p className="truncate text-xs text-fg-3 tabular-nums">
                {t('quota_management.weekly_limit')}{' '}
                <span className="font-semibold text-fg-1">{Math.round(total.remaining)}%</span>{' '}
                {t('quota_management.summary_total', { total: total.capacity })}
              </p>
            ) : null}
          </div>
        </div>
        {headed ? (
          <div
            className={cn(LIMITS_GRID, 'text-xs font-medium text-fg-3 @max-4xl/quota:hidden')}
            style={limitsGridStyle(layout)}
          >
            {Array.from({ length: layout.tracks }, (_, index) => {
              const column = columns[index];
              if (!column) return <span key={index} />;
              return (
                <span key={column.id} className="flex min-w-0 items-center">
                  <span className="truncate" title={column.label}>
                    {column.label}
                  </span>
                  {column.hint ? <InfoTip content={column.hint} label={column.label} /> : null}
                </span>
              );
            })}
            {resetsLabel ? <span className="truncate">{t(resetsLabel)}</span> : null}
          </div>
        ) : null}
      </header>
      <List>{entries.map((entry) => renderRow(entry, layout))}</List>
    </Card>
  );
}
