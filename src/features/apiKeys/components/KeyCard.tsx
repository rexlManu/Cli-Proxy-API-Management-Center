import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { KeyStanding } from '@/services/api/clientKeys';
import { formatCompactNumber, maskApiKey } from '@/utils/format';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { isExternalAccount, isLimitReached, type KeyUsageSummary } from '../model';
import type { ClientKey } from '../useClientKeys';
import styles from '../ApiKeysPage.module.scss';

interface KeyCardProps {
  apiKey: ClientKey;
  usage: KeyUsageSummary;
  nowMs: number;
  disabled: boolean;
  accountName: (id: string) => string;
  /** External proxies this key may use. */
  externalNames: string[];
  providerName: (provider: string) => string;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const percent = (value: number) => `${Math.round(value)}%`;

export function KeyCard({
  apiKey,
  usage,
  nowMs,
  disabled,
  accountName,
  externalNames,
  providerName,
  onCopy,
  onEdit,
  onDelete,
}: KeyCardProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const { policy, standings } = apiKey;
  const peak = Math.max(1, ...usage.days.map((day) => day.tokens));
  const accountRules = Object.values(policy?.accounts ?? {});
  const facts = [
    policy?.restrict
      ? t('client_keys.access_some', {
          value: Object.keys(policy.accounts ?? {}).filter((id) => !isExternalAccount(id)).length,
        })
      : t('client_keys.access_all'),
    accountRules.some((rule) => rule.weight !== undefined) ? t('client_keys.has_weights') : '',
    accountRules.some((rule) => Object.keys(rule).some((field) => field !== 'weight'))
      ? t('client_keys.has_account_limits')
      : '',
    externalNames.length > 0
      ? t('client_keys.external_names', { names: externalNames.join(', ') })
      : '',
  ].filter(Boolean);

  const renderStanding = (standing: KeyStanding) => {
    const reached = isLimitReached(standing, policy?.limits);
    const [accountLimit, ownLimit] =
      standing.window === '5h'
        ? [policy?.limits.account_5h, policy?.limits.own_5h]
        : [policy?.limits.account_weekly, policy?.limits.own_weekly];
    const withLimit = (value: number, limit: number | undefined) =>
      limit === undefined
        ? percent(value)
        : t('client_keys.of_limit', { value: percent(value), limit: percent(limit) });
    return (
      <li key={`${standing.provider}-${standing.window}`} className={styles.standing}>
        <span className={styles.standingName}>
          {providerName(standing.provider)} {t(`client_keys.window_${standing.window}`)}
          {reached && <em>{t('client_keys.limit_reached')}</em>}
        </span>
        <span
          className={reached ? `${styles.meter} ${styles.meterReached}` : styles.meter}
          aria-hidden="true"
        >
          <i className={styles.meterUsed} style={{ width: `${Math.min(100, standing.used)}%` }} />
          <i
            className={styles.meterOwn}
            style={{ width: `${Math.min(standing.own, standing.used, 100)}%` }}
          />
          {accountLimit !== undefined && (
            <b className={styles.meterLimit} style={{ left: `${accountLimit}%` }} />
          )}
        </span>
        <span className={styles.standingValues}>
          <span>
            {t('client_keys.own')} <strong>{withLimit(standing.own, ownLimit)}</strong>
          </span>
          <span>
            {t('client_keys.account_used')}{' '}
            <strong>{withLimit(standing.used, accountLimit)}</strong>
          </span>
          {standing.reset_at ? (
            <span>
              {t('client_keys.resets', {
                time: formatRelativeInstant(standing.reset_at * 1000, nowMs, i18n.language),
              })}
            </span>
          ) : null}
        </span>
      </li>
    );
  };

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.cardHead}>
        <div className={styles.cardTitle}>
          <h2 id={titleId}>{apiKey.name || t('client_keys.unnamed')}</h2>
          <p>
            <code>{maskApiKey(apiKey.value)}</code>
            {facts.map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
          </p>
        </div>
        <div className={styles.cardActions}>
          <Button variant="ghost" size="sm" onClick={onCopy}>
            {t('common.copy')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete} disabled={disabled}>
            {t('common.delete')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onEdit} disabled={disabled}>
            {t('common.edit')}
          </Button>
        </div>
      </header>

      <div className={styles.cardBody}>
        {standings.length > 0 ? (
          <ul className={styles.standings}>{standings.map(renderStanding)}</ul>
        ) : (
          <p className={styles.quiet}>{t('client_keys.no_quota')}</p>
        )}

        <div className={styles.usage}>
          <dl className={styles.usageFigures}>
            <div>
              <dt>{t('client_keys.today')}</dt>
              <dd>
                {formatCompactNumber(usage.today.tokens)} <small>{t('client_keys.tokens')}</small>
              </dd>
            </div>
            <div>
              <dt>{t('client_keys.last_days', { value: usage.days.length })}</dt>
              <dd>
                {formatCompactNumber(usage.total.tokens)} <small>{t('client_keys.tokens')}</small>
              </dd>
            </div>
            <div>
              <dt>{t('client_keys.requests')}</dt>
              <dd>{formatCompactNumber(usage.total.requests)}</dd>
            </div>
          </dl>
          <div className={styles.bars} aria-hidden="true">
            {usage.days.map((day) => (
              <i
                key={day.day}
                title={`${day.day}: ${formatCompactNumber(day.tokens)}`}
                style={{ height: day.tokens ? `${Math.max(6, (day.tokens / peak) * 100)}%` : 0 }}
              />
            ))}
          </div>
        </div>
      </div>

      {usage.breakdown.length > 0 && (
        <details className={styles.details}>
          <summary>{t('client_keys.breakdown')}</summary>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('client_keys.account')}</th>
                  <th scope="col">{t('client_keys.model')}</th>
                  <th scope="col">{t('client_keys.requests')}</th>
                  <th scope="col">{t('client_keys.failed')}</th>
                  <th scope="col">{t('client_keys.input')}</th>
                  <th scope="col">{t('client_keys.cached')}</th>
                  <th scope="col">{t('client_keys.output')}</th>
                </tr>
              </thead>
              <tbody>
                {usage.breakdown.map((row) => (
                  <tr key={`${row.auth}\n${row.model}`}>
                    <td>{accountName(row.auth)}</td>
                    <td>{row.model}</td>
                    {[row.requests, row.failed, row.input, row.cached, row.output].map(
                      (value, index) => (
                        <td key={index}>{formatCompactNumber(value)}</td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </article>
  );
}
