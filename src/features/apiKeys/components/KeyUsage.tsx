import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ayane/table';
import { Button } from '@/components/ui/Button';
import { formatCompactNumber } from '@/utils/format';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { percent } from '../model';
import type { UsageSummary } from '@/features/usage/model';
import type { ClientKey } from '../useClientKeys';
import { DayChart } from '@/features/usage/DayChart';
import { ruleSummary } from './ruleSummary';

interface KeyUsageProps {
  id: string;
  apiKey: ClientKey;
  usage: UsageSummary;
  nowMs: number;
  accountName: (id: string) => string;
  providerName: (provider: string) => string;
}

/** The largest rows answer most questions. The rest opens on request. */
const BREAKDOWN_LIMIT = 8;
const BREAKDOWN_NUMBERS = ['requests', 'failed', 'input', 'cached', 'output'] as const;

/** The folded part of a key: quota windows, days, rules of single accounts and models. */
export function KeyUsage({ id, apiKey, usage, nowMs, accountName, providerName }: KeyUsageProps) {
  const { t, i18n } = useTranslation();
  const { policy, standings } = apiKey;
  const [showAll, setShowAll] = useState(false);
  const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
  const rules = Object.entries(policy?.accounts ?? {}).flatMap(([account, rule]) => {
    const summary = ruleSummary(t, rule);
    return summary ? [{ account, summary }] : [];
  });

  return (
    <div id={id} className="divide-y divide-line border-t border-line">
      <div className="grid divide-line @max-4xl:divide-y @4xl:grid-cols-2 @4xl:divide-x">
        <section className="flex min-w-0 flex-col gap-1 p-4">
          <h3 className="text-sm">{t('client_keys.tokens_per_day')}</h3>
          {usage.total.requests === 0 ? (
            <p className="text-fg-3">{t('client_keys.not_used', { value: usage.days.length })}</p>
          ) : (
            <>
              <p className="mb-3 text-xs text-fg-3 tabular-nums">
                {t('client_keys.usage_total', {
                  tokens: formatCompactNumber(usage.total.tokens),
                  requests: formatCompactNumber(usage.total.requests),
                  value: usage.days.length,
                })}
              </p>
              <DayChart days={usage.days} dayLabel={dayLabel} />
            </>
          )}
        </section>

        <section className="flex min-w-0 flex-col gap-1 pt-4 pb-2">
          <h3 className="px-4 text-sm">{t('client_keys.quota_use')}</h3>
          {standings.length === 0 ? (
            <p className="px-4 pb-2 text-fg-3">{t('client_keys.no_quota')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('client_keys.window')}</TableHead>
                  <TableHead className="text-right">{t('client_keys.own')}</TableHead>
                  <TableHead className="text-right">{t('client_keys.account_used')}</TableHead>
                  <TableHead className="text-right">{t('client_keys.reset')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {standings.map((standing) => (
                  <TableRow key={`${standing.provider}-${standing.window}`}>
                    <TableCell className="h-9 text-fg-1">
                      {providerName(standing.provider)} {t(`client_keys.window_${standing.window}`)}
                    </TableCell>
                    <TableCell className="h-9 text-right font-medium text-fg-1">
                      {percent(standing.own)}
                    </TableCell>
                    <TableCell className="h-9 text-right">{percent(standing.used)}</TableCell>
                    <TableCell className="h-9 text-right">
                      {standing.reset_at
                        ? formatRelativeInstant(standing.reset_at * 1000, nowMs, i18n.language)
                        : '–'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </div>

      {rules.length > 0 ? (
        <section className="flex flex-col gap-2 p-4">
          <h3 className="text-sm">{t('client_keys.account_rules')}</h3>
          <dl className="grid gap-x-8 gap-y-2 wrap-anywhere @4xl:grid-cols-2">
            {rules.map(({ account, summary }) => (
              <div key={account}>
                <dt className="font-medium text-fg-1">{accountName(account)}</dt>
                <dd className="text-xs text-fg-3 tabular-nums">{summary}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {usage.breakdown.length > 0 ? (
        <section className="flex flex-col gap-1 pt-4">
          <h3 className="px-4 text-sm">{t('client_keys.breakdown')}</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('client_keys.account')}</TableHead>
                <TableHead>{t('client_keys.model')}</TableHead>
                {BREAKDOWN_NUMBERS.map((column) => (
                  <TableHead key={column} className="text-right">
                    {t(`client_keys.${column}`)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(showAll ? usage.breakdown : usage.breakdown.slice(0, BREAKDOWN_LIMIT)).map(
                (row) => (
                  <TableRow key={`${row.auth}\n${row.model}`}>
                    <TableCell className="h-9 text-fg-1">{accountName(row.auth)}</TableCell>
                    <TableCell className="h-9">{row.model}</TableCell>
                    {BREAKDOWN_NUMBERS.map((column) => (
                      <TableCell key={column} className="h-9 text-right">
                        {formatCompactNumber(row[column])}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              )}
            </TableBody>
          </Table>
          {usage.breakdown.length > BREAKDOWN_LIMIT ? (
            <Button
              variant="ghost"
              size="sm"
              className="mx-2 mb-2 self-start"
              onClick={() => setShowAll((shown) => !shown)}
            >
              {showAll
                ? t('providersPage.form.showFewerEntries')
                : t('providersPage.form.showAllEntries', { count: usage.breakdown.length })}
            </Button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
