import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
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
import statusBarStyles from '../components/providerStatusBar.module.scss';
import styles from './EntryDetails.module.scss';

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
    <section className={styles.section}>
      <h3>{title}</h3>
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
    <span className={styles.counts}>
      {t('stats.success')} {success}
      {failure > 0 && (
        <span className={styles.failed}>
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
    <div className={styles.details}>
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map(([key, value]) => (
            <div key={key}>
              <dt>{t(`providersPage.detail.fields.${key}`)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {usage && (
        <DetailSection title={t('providersPage.detail.requests')}>
          {usage.success + usage.failure > 0 ? (
            <>
              {counts(usage.success, usage.failure)}
              <ProviderStatusBar statusData={usage.statusData} styles={statusBarStyles} />
            </>
          ) : (
            <p className={styles.quiet}>{t('providersPage.detail.noRequests')}</p>
          )}
        </DetailSection>
      )}

      {keys.length > 0 && (
        <DetailSection title={t('providersPage.table.metrics.keys')}>
          <ul className={styles.keys}>
            {keys.map((key, index) => (
              <li key={index}>
                <span className={styles.key}>
                  <code>{maskApiKey(key.apiKey)}</code>
                  {[key.off ? t('providersPage.status.disabled') : undefined, ...key.notes]
                    .filter(Boolean)
                    .map((note) => (
                      <small key={note}>{note}</small>
                    ))}
                </span>
                {key.success + key.failure > 0 && counts(key.success, key.failure)}
              </li>
            ))}
          </ul>
        </DetailSection>
      )}

      {models.length > 0 && (
        <DetailSection title={t('providersPage.table.metrics.models')}>
          <ul className={styles.models}>
            {models.map((model) => (
              <li key={model}>{model}</li>
            ))}
          </ul>
        </DetailSection>
      )}
    </div>
  );
}
