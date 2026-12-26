/**
 * Token usage over time, by account, model and API key. "This proxy" is what went through this
 * server. An external proxy that records usage adds its own count, split by its accounts.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ayane/card';
import { EmptyState } from '@/components/ayane/empty-state';
import { Skeleton } from '@/components/ayane/skeleton';
import { Stat, StatGroup, StatLabel, StatValue } from '@/components/ayane/stat';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { useClientKeys, type ClientKeysData } from '@/features/apiKeys/useClientKeys';
import { maskQuotaEmail } from '@/features/quota/ledger';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useNow } from '@/hooks/useNow';
import type { KeyUsageRow } from '@/services/api/clientKeys';
import { useAuthStore } from '@/stores';
import { formatCompactNumber } from '@/utils/format';
import { DayChart } from './DayChart';
import { firstDay, groupUsage, summarizeUsage } from './model';
import { UsageTable, type UsageName } from './UsageTable';
import { useExternalUsage } from './useExternalUsage';

const RANGES = ['7', '30', '90'] as const;
const GROUPINGS = ['account', 'model', 'key'] as const;
type Grouping = (typeof GROUPINGS)[number];
/** The usage this server counted itself. Other sources are external proxy IDs. */
const OWN = 'own';

const share = (part: number, whole: number): string =>
  whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : '–';

export function UsagePage() {
  const apiBase = useAuthStore((state) => state.apiBase);
  return <ScopedUsagePage key={apiBase} />;
}

function ScopedUsagePage() {
  const { t, i18n } = useTranslation();
  const connected = useAuthStore((state) => state.connectionStatus === 'connected');
  const requested = (useLocation().state as { source?: string } | null)?.source;
  const nowMs = useNow(true);
  const [range, setRange] = useLocalStorage<(typeof RANGES)[number]>('usagePage.range', '30');
  const [showEmails] = useLocalStorage('quotaPage.showEmails', true);
  const [grouping, setGrouping] = useState<Grouping>('account');
  const [selected, setSelected] = useState(requested ?? OWN);
  const days = Number(range);
  const { data, error, reload } = useClientKeys(days);
  const external = useExternalUsage(data?.externalProxies, days);

  const source = external.some(({ proxy }) => proxy.id === selected) ? selected : OWN;
  const remote = external.find(({ proxy }) => proxy.id === source);
  const rows = remote?.rows ?? data?.usage;
  const summary = rows && summarizeUsage(rows, nowMs, days);
  const groupings: readonly Grouping[] = remote
    ? GROUPINGS.filter((value) => value !== 'key')
    : GROUPINGS;
  const shownGrouping = groupings.includes(grouping) ? grouping : 'account';

  const groups = groupUsage(
    (rows ?? []).filter(({ day }) => day >= firstDay(nowMs, days)),
    (row) => {
      if (shownGrouping === 'model') return row.model;
      if (shownGrouping === 'key') return row.key;
      // Both protocols of an external proxy are one account here: "external:ab12:claude".
      return row.auth.replace(/^(external:[^:]+):.*$/, '$1');
    }
  );

  const accounts = useMemo(() => (data ? accountNames(data) : new Map()), [data]);
  const nameOf = (id: string): UsageName => {
    if (shownGrouping === 'model') return { name: id };
    if (shownGrouping === 'key') {
      const key = data?.keys.find((entry) => entry.id === id);
      return { name: key ? key.name || t('client_keys.unnamed') : t('usage.deleted_key') };
    }
    const seat = remote?.seats.find(({ account }) => account === id);
    const known: UsageName = seat ??
      accounts.get(id) ?? {
        // A deleted external proxy, or one that the other server uses itself.
        name: id.startsWith('external:')
          ? `${t('usage.external')} (${id.slice('external:'.length).slice(0, 6)})`
          : id.replace(/\.json$/i, ''),
      };
    return showEmails ? known : { ...known, name: maskQuotaEmail(known.name) };
  };
  const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });

  return (
    <div className="flex flex-col gap-panels" aria-busy={(!data && !error) || undefined}>
      <PageHeader
        title={t('nav.usage')}
        meta={remote ? t('usage.external_note', { name: remote.proxy.name }) : undefined}
        actions={
          <>
            {external.length > 0 ? (
              <SegmentedControl
                aria-label={t('usage.source')}
                value={source}
                onValueChange={setSelected}
                options={[
                  { value: OWN, label: t('usage.source_own') },
                  ...external.map(({ proxy }) => ({ value: proxy.id, label: proxy.name })),
                ]}
              />
            ) : null}
            <SegmentedControl
              aria-label={t('usage.range')}
              value={range}
              onValueChange={setRange}
              options={RANGES.map((value) => ({
                value,
                label: t('client_keys.days', { value }),
              }))}
            />
          </>
        }
      />

      {error ? (
        <LoadError
          message={t('client_keys.load_failed', { message: error })}
          onRetry={() => void reload()}
        />
      ) : null}
      {!summary && !error && connected ? <Skeleton className="h-80 rounded-md" /> : null}

      {summary && summary.total.requests === 0 ? (
        <EmptyState title={t('client_keys.not_used', { value: days })} />
      ) : null}

      {summary && summary.total.requests > 0 ? (
        <>
          <Card lit className="gap-5">
            <CardContent>
              <StatGroup>
                <UsageStat
                  label={t('usage.tokens')}
                  value={formatCompactNumber(summary.total.tokens)}
                />
                <UsageStat
                  label={t('client_keys.today')}
                  value={formatCompactNumber(summary.today.tokens)}
                />
                <UsageStat
                  label={t('client_keys.requests')}
                  value={formatCompactNumber(summary.total.requests)}
                />
                <UsageStat
                  label={t('client_keys.failed')}
                  value={share(summary.total.failed, summary.total.requests)}
                />
                <UsageStat
                  label={t('usage.cache_share')}
                  value={share(summary.total.cached, summary.total.cached + summary.total.input)}
                />
              </StatGroup>
            </CardContent>
            <CardContent>
              <h2 className="mb-4 text-sm">{t('client_keys.tokens_per_day')}</h2>
              <DayChart days={summary.days} dayLabel={dayLabel} tall />
            </CardContent>
          </Card>

          <Card className="gap-0 pb-0">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <CardTitle>{t('usage.breakdown')}</CardTitle>
              <SegmentedControl
                size="sm"
                aria-label={t('usage.breakdown')}
                value={shownGrouping}
                onValueChange={setGrouping}
                options={groupings.map((value) => ({ value, label: t(`usage.by_${value}`) }))}
              />
            </CardHeader>
            <UsageTable
              key={`${source}-${shownGrouping}`}
              heading={t(`usage.by_${shownGrouping}`)}
              groups={groups}
              total={summary.total.tokens}
              nameOf={nameOf}
            />
          </Card>
        </>
      ) : null}
    </div>
  );
}

function UsageStat({ label, value }: { label: string; value: string }) {
  return (
    <Stat size="sm">
      <StatLabel>{label}</StatLabel>
      <StatValue>{value}</StatValue>
    </Stat>
  );
}

function accountNames(data: ClientKeysData): Map<KeyUsageRow['auth'], UsageName> {
  return new Map<string, UsageName>([
    ...data.files.flatMap((file): [string, UsageName][] =>
      typeof file.id === 'string'
        ? [
            [
              file.id,
              {
                name: deriveAuthFileIdentity(file).primary,
                provider: String(file.provider ?? file.type ?? ''),
              },
            ],
          ]
        : []
    ),
    // Labels repeat for every key of a provider. The end of the ID tells them apart.
    ...data.configAccounts.map(({ id, provider, label }): [string, UsageName] => [
      id,
      { name: `${label} (${id.slice(-6)})`, provider },
    ]),
    ...data.externalProxies.map(({ account, name }): [string, UsageName] => [
      account,
      { name, external: true },
    ]),
  ]);
}
