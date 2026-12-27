/** What is left of the weekly quota, per provider and account. The quota page has the forecast. */

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ayane/card';
import { Progress } from '@/components/ayane/progress';
import { Skeleton } from '@/components/ayane/skeleton';
import {
  Stat,
  StatDescription,
  StatGroup,
  StatLabel,
  StatUnit,
  StatValue,
} from '@/components/ayane/stat';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { getTypeLabel } from '@/features/authFiles/constants';
import { externalScopes } from '@/features/apiKeys/model';
import { useExternalSources } from '@/features/externalProxies/useExternalSources';
import { classifyQuotaFiles } from '@/features/quota/logic';
import { useQuotaHistory } from '@/features/quota/hooks/useQuotaHistory';
import { accountWeights, buildQuotaPool, FORECAST_PROVIDERS } from '@/features/quota/quotaForecast';
import { weeklyReadings } from '@/features/quota/quotaHistoryModel';
import { useNow } from '@/hooks/useNow';
import { useQuotaStore } from '@/stores';
import { normalizeAuthIndex } from '@/utils/authIndex';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import type { AuthFileItem } from '@/types/authFile';
import { formatQuotaReset, toneForRemaining, type MeterTone } from '../utils';

const VALUE_TONES: Partial<Record<MeterTone, string>> = {
  warning: 'text-warn',
  critical: 'text-negative',
};

type QuotaGlanceProps = {
  files: readonly AuthFileItem[];
  accountName: (file: AuthFileItem) => string;
  /** How the name of an external account is shown. */
  seatName: (name: string) => string;
};

export function QuotaGlance({ files, accountName, seatName }: QuotaGlanceProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const { samples, status } = useQuotaHistory();
  const codexQuota = useQuotaStore((state) => state.codexQuota);
  const entries = useMemo(() => classifyQuotaFiles([...files]), [files]);
  const { sources, keys } = useExternalSources();

  const ownProviders = useMemo(
    () =>
      FORECAST_PROVIDERS.flatMap((provider) => {
        const own = entries.filter(({ type }) => type === provider).map(({ file }) => file);
        const weights = accountWeights(
          provider,
          own,
          (file) => codexQuota[getQuotaCacheKey(file)]?.planType
        );
        const readings = weeklyReadings(samples, provider, weights, now);
        const accounts = own.flatMap((file) => {
          const auth = normalizeAuthIndex(file['auth_index'] ?? file.authIndex) ?? '';
          const last = readings.get(auth)?.slice(-1)[0] ?? null;
          if (!last && file.disabled) return [];
          return [{ file, last, capacity: (weights.get(auth) ?? 1) * 100 }];
        });
        return [{ provider, accounts, pool: buildQuotaPool(provider, samples, weights, now) }];
      }),
    [codexQuota, entries, samples, now]
  );
  // Only accounts that some API key may use, because the others do not help here.
  const external = (sources ?? []).flatMap(({ proxy, seats }) => {
    const scopes = new Set<string>(
      keys.flatMap((key) => externalScopes(key.policy, proxy.account))
    );
    return (seats ?? [])
      .filter(
        ({ provider, disabled }) =>
          !disabled &&
          !proxy.disabled &&
          scopes.has(provider === 'antigravity' ? 'gemini' : provider)
      )
      .map((seat) => ({
        proxy,
        seat,
        weekly: seat.quota.find(({ window }) => window === 'weekly'),
      }));
  });
  const providers = ownProviders.filter(
    ({ provider, accounts }) =>
      accounts.length > 0 || external.some(({ seat }) => seat.provider === provider)
  );
  if (providers.length === 0) return null;

  const loading = status === 'loading';
  if (!loading && external.length === 0 && providers.every(({ pool }) => pool === null)) {
    return (
      <Card aria-labelledby="dashboard-quota">
        <CardHeader>
          <CardTitle id="dashboard-quota">{t('quota_management.weekly_limit')}</CardTitle>
          <CardDescription role="status">
            {t(
              status === 'error'
                ? 'quota_management.history_error'
                : 'quota_management.history_empty'
            )}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const dayTime = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
  });

  return (
    <div
      className={cn(
        'grid gap-panels',
        providers.length > 1 && 'lg:grid-cols-2',
        providers.length > 2 && '2xl:grid-cols-3'
      )}
      role="group"
      aria-label={t('quota_management.weekly_limit')}
      aria-busy={loading}
    >
      {providers.map(({ provider, pool, accounts }) => (
        <Card key={provider} className="min-w-0 gap-3 pb-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ProviderLogo provider={provider} />
              <Link to="/quota" className="inline-flex items-center pointer-coarse:min-h-10">
                {getTypeLabel(t, provider)}
              </Link>
              <span className="text-xs font-normal text-fg-3">
                {t('quota_management.weekly_limit')}
              </span>
            </CardTitle>
          </CardHeader>
          {accounts.length > 0 ? (
            <CardContent>
              {pool ? (
                <StatGroup>
                  <Stat>
                    <StatValue>
                      {Math.round(pool.remaining)}
                      <StatUnit>%</StatUnit>
                    </StatValue>
                    <StatDescription className="text-fg-3">
                      {t('dashboard.quota_left', { total: pool.capacity })}
                    </StatDescription>
                  </Stat>
                  {(pool.burn !== null || pool.runsOutMs !== null) && (
                    <Stat size="sm">
                      <StatLabel>{t('quota_management.forecast_burn')}</StatLabel>
                      <StatValue>
                        {pool.burn === null
                          ? '–'
                          : t('quota_management.forecast_burn_value', {
                              value: pool.burn.toFixed(1),
                            })}
                      </StatValue>
                      {pool.runsOutMs !== null && (
                        <StatDescription className="text-warn">
                          {t('quota_management.forecast_runs_out')} {dayTime.format(pool.runsOutMs)}
                        </StatDescription>
                      )}
                    </Stat>
                  )}
                </StatGroup>
              ) : loading ? (
                <Skeleton className="h-12 w-40" />
              ) : (
                <p className="text-sm text-fg-3">{t('dashboard.quota_no_reading')}</p>
              )}
            </CardContent>
          ) : null}
          <CardContent className="border-t border-line px-0">
            <ul className="@container divide-y divide-line">
              {accounts.map(({ file, last, capacity }) => (
                <AccountLine
                  key={file.name}
                  name={accountName(file)}
                  remaining={last && last.remaining}
                  capacity={capacity}
                  resetInMs={last ? last.resetAtMs - now : 0}
                  loading={loading}
                />
              ))}
              {external
                .filter(({ seat }) => seat.provider === provider)
                .map(({ proxy, seat, weekly }) => (
                  <AccountLine
                    key={`${proxy.id}:${seat.id}`}
                    name={seatName(seat.name)}
                    source={proxy.name}
                    remaining={weekly ? 100 - weekly.used : null}
                    capacity={100}
                    resetInMs={weekly ? weekly.reset_at * 1000 - now : 0}
                    loading={false}
                  />
                ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** One account and what is left of its weekly limit. */
function AccountLine({
  name,
  source,
  remaining,
  capacity,
  resetInMs,
  loading,
}: {
  name: string;
  /** The external proxy it belongs to. */
  source?: string;
  /** In percent of an ordinary account. Null without a recent reading. */
  remaining: number | null;
  /** What it holds when full: more than 100 for large plans. */
  capacity: number;
  resetInMs: number;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const share = ((remaining ?? 0) / capacity) * 100;
  const tone = toneForRemaining(share);
  return (
    <li className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5 @md:flex-nowrap">
      <span className="flex min-w-0 flex-1 items-baseline gap-2 text-sm text-fg-1">
        <span className="truncate" title={name}>
          {name}
        </span>
        {source ? <span className="shrink-0 text-xs text-fg-3">{source}</span> : null}
      </span>
      {remaining !== null ? (
        <>
          <Progress
            value={Math.max(0, Math.min(100, share))}
            tone={tone === 'critical' ? 'negative' : 'neutral'}
            aria-label={`${name}: ${t('quota_management.weekly_limit')}`}
            className="order-last w-full @md:order-none @md:w-1/4"
          />
          <span
            className={cn(
              'w-10 shrink-0 text-right text-sm font-semibold text-fg-1 tabular-nums',
              VALUE_TONES[tone]
            )}
          >
            {Math.round(remaining)}%
          </span>
          <span className="shrink-0 text-right text-xs text-fg-3 tabular-nums @md:w-28">
            {formatQuotaReset(t, resetInMs)}
          </span>
        </>
      ) : loading ? (
        <Skeleton className="h-2 w-1/3" />
      ) : (
        <span className="text-xs text-fg-3">{t('dashboard.quota_no_reading')}</span>
      )}
    </li>
  );
}
