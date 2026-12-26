import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { ProviderStatusBar } from '@/components/providers/ProviderStatusBar';
import {
  getProviderTotalStats,
  getProviderUsageKey,
  hasDisableAllModelsRule,
  type ProviderRecentUsageMap,
} from '@/components/providers/utils';
import type { OpenAIProviderConfig, ProviderKeyConfig } from '@/types';
import { maskApiKey } from '@/utils/format';
import { getKimiProtocolUrls, KIMI_PROTOCOLS } from '../kimi';
import { collectModels, type ProviderEntry } from '../resourceView';
import type { KimiRaw } from '../types';

interface KeyDetails {
  apiKey: string;
  notes: (string | undefined)[];
  off: boolean;
  success: number;
  failure: number;
}

const proxyHost = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  try {
    // A proxy URL may carry a password.
    return new URL(value).host || value;
  } catch {
    return value;
  }
};

function keysOf(
  entry: ProviderEntry,
  usage: ProviderRecentUsageMap,
  protocolName: (protocol: string) => string
): KeyDetails[] {
  if (entry.brand === 'kimi') {
    const raw = entry.resource?.raw as KimiRaw;
    return KIMI_PROTOCOLS.flatMap((protocol) =>
      raw[protocol].map(({ config }) => ({
        apiKey: 'apiKeyEntries' in config ? config.apiKeyEntries[0]?.apiKey : config.apiKey,
        notes: [protocolName(protocol), getKimiProtocolUrls(config.baseUrl)[protocol]],
        off:
          'apiKeyEntries' in config
            ? config.disabled === true
            : hasDisableAllModelsRule(config.excludedModels),
        success: 0,
        failure: 0,
      }))
    );
  }
  if (entry.brand === 'openaiCompatibility') {
    const config = entry.resource?.raw as OpenAIProviderConfig;
    return (config.apiKeyEntries ?? []).map((key) => ({
      apiKey: key.apiKey,
      notes: [proxyHost(key.proxyUrl), key.authIndex && `auth ${key.authIndex}`],
      off: false,
      ...getProviderTotalStats(usage, config.name, key.apiKey, config.baseUrl),
    }));
  }
  return entry.members.map((member) => ({
    apiKey: member.apiKey ?? '',
    notes: [
      proxyHost((member.raw as ProviderKeyConfig).proxyUrl),
      member.authIndex ? `auth ${member.authIndex}` : undefined,
    ],
    off: member.disabled,
    ...getProviderTotalStats(
      usage,
      getProviderUsageKey(entry.brand),
      member.apiKey ?? undefined,
      member.baseUrl ?? undefined
    ),
  }));
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 border-t border-line pt-5 first:border-0 first:pt-0">
      <h3 className="text-base">{title}</h3>
      {children}
    </section>
  );
}

/** What the row leaves out: request health, models and the single keys. */
export function EntryDetails({
  entry,
  usageByProvider,
}: {
  entry: ProviderEntry;
  usageByProvider: ProviderRecentUsageMap;
}) {
  const { t } = useTranslation();
  const { usage } = entry;
  const models = collectModels([entry]);
  const excluded = Math.max(0, ...entry.members.map((member) => member.excludedModelCount));
  const keys = keysOf(entry, usageByProvider, (protocol) =>
    t(`providersPage.kimi.protocols.${protocol}`)
  );
  const counts = (success: number, failure: number) => (
    <span className="flex flex-wrap gap-x-4 text-fg-2 tabular-nums">
      {t('stats.success')} {success}
      {failure > 0 && (
        <span className="text-negative">
          {t('stats.failure')} {failure}
        </span>
      )}
    </span>
  );
  const facts = [
    ['baseUrl', entry.endpoint],
    ['prefix', entry.prefix],
    ['headers', entry.headerCount || null],
    ['excludedModels', excluded || null],
  ].filter(([, value]) => value !== null);

  return (
    <div className="flex flex-col gap-5">
      {facts.length > 0 && (
        <dl className="flex flex-col gap-2">
          {facts.map(([key, value]) => (
            <div key={key} className="grid grid-cols-[minmax(7rem,1fr)_minmax(0,3fr)] gap-3">
              <dt className="text-fg-3">{t(`providersPage.detail.fields.${key}`)}</dt>
              <dd className="wrap-anywhere text-fg-1">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {usage && (
        <DetailSection title={t('providersPage.detail.requests')}>
          {usage.success + usage.failure > 0 ? (
            <>
              {counts(usage.success, usage.failure)}
              <ProviderStatusBar statusData={usage.statusData} />
            </>
          ) : (
            <p className="text-fg-3">{t('providersPage.detail.noRequests')}</p>
          )}
        </DetailSection>
      )}

      {keys.length > 0 && (
        <DetailSection title={t('providersPage.table.metrics.keys')}>
          <ul className="flex flex-col divide-y divide-line ay-row">
            {keys.map((key, index) => (
              <li
                key={index}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <code className="font-mono text-fg-1">{maskApiKey(key.apiKey)}</code>
                  {key.off ? <Badge>{t('providersPage.status.disabled')}</Badge> : null}
                  {key.notes.filter(Boolean).map((note) => (
                    <span key={note} className="text-xs wrap-anywhere text-fg-3">
                      {note}
                    </span>
                  ))}
                </span>
                {key.success + key.failure > 0 ? counts(key.success, key.failure) : null}
              </li>
            ))}
          </ul>
        </DetailSection>
      )}

      {models.length > 0 && (
        <DetailSection title={t('providersPage.table.metrics.models')}>
          <ul className="grid gap-x-6 gap-y-1.5 font-mono text-xs wrap-anywhere sm:grid-cols-2">
            {models.map((model) => (
              <li key={model}>{model}</li>
            ))}
          </ul>
        </DetailSection>
      )}
    </div>
  );
}
