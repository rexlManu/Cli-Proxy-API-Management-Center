import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import rows from '@/components/providers/RowList.module.scss';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { IconChevronDown } from '@/components/ui/icons';
import { formatCompactNumber, maskApiKey } from '@/utils/format';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { keyLimitLines, percent, type KeyUsageSummary } from '../model';
import type { ClientKey } from '../useClientKeys';
import { KeyUsage } from './KeyUsage';
import styles from '../ApiKeysPage.module.scss';

interface KeyRowProps {
  apiKey: ClientKey;
  usage: KeyUsageSummary;
  nowMs: number;
  disabled: boolean;
  expanded: boolean;
  /** Accounts and external proxies this key may use. Null means all own accounts. */
  accountNames: string[] | null;
  externalNames: string[];
  accountName: (id: string) => string;
  providerName: (provider: string) => string;
  onToggle: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const SHOWN_NAMES = 2;

export function KeyRow({
  apiKey,
  usage,
  nowMs,
  disabled,
  expanded,
  accountNames,
  externalNames,
  accountName,
  providerName,
  onToggle,
  onCopy,
  onEdit,
  onDelete,
}: KeyRowProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const name = apiKey.name || t('client_keys.unnamed');
  const limits = keyLimitLines(apiKey.policy, apiKey.standings);
  // Without a limit, the key's own share is the only quota figure left to show.
  const shares = apiKey.standings.filter(
    (standing) => standing.window === 'weekly' && standing.own >= 0.5
  );

  return (
    <li data-row={apiKey.id} className={rows.row} aria-labelledby={`${id}-name`}>
      <div className={styles.keyGrid}>
        <div className={styles.keyName}>
          <h2 className={rows.name}>
            <button id={`${id}-name`} type="button" disabled={disabled} onClick={onEdit}>
              {name}
            </button>
          </h2>
          <span className={`${rows.fact} ${rows.mono}`}>{maskApiKey(apiKey.value)}</span>
        </div>

        <div className={`${rows.fact} ${styles.keyAccess}`}>
          <span className={styles.cellLabel}>{t('client_keys.accounts')}</span>
          <span title={accountNames?.join('\n')}>
            {accountNames
              ? [
                  ...accountNames.slice(0, SHOWN_NAMES),
                  accountNames.length > SHOWN_NAMES ? `+${accountNames.length - SHOWN_NAMES}` : '',
                ]
                  .filter(Boolean)
                  .join(', ')
              : t('client_keys.access_all')}
          </span>
          {externalNames.length > 0 && (
            <span>{t('client_keys.external_names', { names: externalNames.join(', ') })}</span>
          )}
        </div>

        <div className={styles.keyLimits}>
          <span className={styles.cellLabel}>{t('client_keys.limits')}</span>
          {limits.length === 0 ? (
            <>
              <span className={styles.noLimit}>{t('client_keys.no_limit')}</span>
              {shares.length > 0 && (
                <span className={rows.fact}>
                  {t('client_keys.line_own_weekly')}:{' '}
                  {shares
                    .map(({ provider, own }) => `${providerName(provider)} ${percent(own)}`)
                    .join(', ')}
                </span>
              )}
            </>
          ) : (
            <ul className={styles.limits}>
              {limits.map(({ field, provider, value, limit, reached, resetAt }, index) => (
                <li key={`${field}-${provider ?? ''}`} className={reached ? styles.reached : ''}>
                  <span className={styles.limitField}>
                    {/* Said once per limit, but every line keeps it for screen readers. */}
                    <span className={limits[index - 1]?.field === field ? 'visually-hidden' : ''}>
                      {t(`client_keys.line_${field}`)}
                    </span>
                  </span>
                  <span className={styles.limitUse}>
                    {provider === null
                      ? t('client_keys.up_to', { limit: percent(limit) })
                      : `${providerName(provider)} ${t('client_keys.of_limit', {
                          value: percent(value),
                          limit: percent(limit),
                        })}`}
                    {reached && (
                      <em>
                        {t('client_keys.limit_reached')}
                        {resetAt
                          ? ` · ${t('client_keys.resets', {
                              time: formatRelativeInstant(resetAt * 1000, nowMs, i18n.language),
                            })}`
                          : ''}
                      </em>
                    )}
                  </span>
                  {provider !== null && (
                    <span className={styles.meter} aria-hidden="true">
                      <i style={{ transform: `scaleX(${Math.min(1, value / limit)})` }} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {(
          [
            ['today', t('client_keys.today'), usage.today.tokens],
            ['total', t('client_keys.days', { value: usage.days.length }), usage.total.tokens],
          ] as const
        ).map(([key, label, tokens]) => (
          <div key={key} className={`${styles.keyTokens} ${styles[key]}`}>
            <span className={styles.cellLabel}>{label}</span>
            <span>{formatCompactNumber(tokens)}</span>
          </div>
        ))}

        <div className={`${rows.actions} ${styles.keyActions}`}>
          <button
            type="button"
            className={styles.fold}
            aria-expanded={expanded}
            aria-controls={expanded ? `${id}-usage` : undefined}
            aria-label={t('client_keys.show_usage', { name })}
            onClick={onToggle}
          >
            <IconChevronDown size={18} aria-hidden="true" />
          </button>
          <ActionMenu
            label={t('row_list.actions', { name })}
            items={[
              { label: t('common.edit'), onSelect: onEdit, disabled },
              { label: t('client_keys.copy'), onSelect: onCopy },
              { label: t('common.delete'), onSelect: onDelete, disabled, danger: true },
            ]}
          />
        </div>
      </div>

      {expanded && (
        <KeyUsage
          id={`${id}-usage`}
          apiKey={apiKey}
          usage={usage}
          nowMs={nowMs}
          accountName={accountName}
          providerName={providerName}
        />
      )}
    </li>
  );
}
