import { useTranslation } from 'react-i18next';
import { formatCompactNumber } from '@/utils/format';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { percent, type KeyUsageSummary } from '../model';
import type { ClientKey } from '../useClientKeys';
import { ruleSummary } from './ruleSummary';
import styles from '../ApiKeysPage.module.scss';

interface KeyUsageProps {
  id: string;
  apiKey: ClientKey;
  usage: KeyUsageSummary;
  nowMs: number;
  accountName: (id: string) => string;
  providerName: (provider: string) => string;
}

/** The folded part of a key: quota windows, days, rules of single accounts and models. */
export function KeyUsage({ id, apiKey, usage, nowMs, accountName, providerName }: KeyUsageProps) {
  const { t, i18n } = useTranslation();
  const { policy, standings } = apiKey;
  const peak = Math.max(1, ...usage.days.map((day) => day.tokens));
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
    <div id={id} className={styles.usage}>
      <section>
        <h3>{t('client_keys.tokens_per_day')}</h3>
        {usage.total.requests === 0 ? (
          <p>{t('client_keys.not_used', { value: usage.days.length })}</p>
        ) : (
          <>
            <p>
              {t('client_keys.usage_total', {
                tokens: formatCompactNumber(usage.total.tokens),
                requests: formatCompactNumber(usage.total.requests),
                value: usage.days.length,
              })}
            </p>
            <div className={styles.chart} aria-hidden="true">
              {usage.days.map(({ day, tokens }) => (
                <span key={day} title={`${dayLabel(day)}: ${formatCompactNumber(tokens)}`}>
                  <i style={{ height: tokens ? `${Math.max(3, (tokens / peak) * 100)}%` : 0 }} />
                </span>
              ))}
            </div>
            <div className={styles.axis} aria-hidden="true">
              <span>{dayLabel(usage.days[0].day)}</span>
              <span>{dayLabel(usage.days[usage.days.length - 1].day)}</span>
            </div>
          </>
        )}
      </section>

      <section>
        <h3>{t('client_keys.quota_use')}</h3>
        {standings.length === 0 ? (
          <p>{t('client_keys.no_quota')}</p>
        ) : (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('client_keys.window')}</th>
                  <th scope="col">{t('client_keys.own')}</th>
                  <th scope="col">{t('client_keys.account_used')}</th>
                  <th scope="col">{t('client_keys.reset')}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((standing) => (
                  <tr key={`${standing.provider}-${standing.window}`}>
                    <td>
                      {providerName(standing.provider)} {t(`client_keys.window_${standing.window}`)}
                    </td>
                    <td>{percent(standing.own)}</td>
                    <td>{percent(standing.used)}</td>
                    <td>
                      {standing.reset_at
                        ? formatRelativeInstant(standing.reset_at * 1000, nowMs, i18n.language)
                        : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {rules.length > 0 && (
        <section>
          <h3>{t('client_keys.account_rules')}</h3>
          <ul className={styles.rules}>
            {rules.map(({ account, summary }) => (
              <li key={account}>
                <span>{accountName(account)}</span> <span>{summary}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {usage.breakdown.length > 0 && (
        <section className={styles.wide}>
          <h3>{t('client_keys.breakdown')}</h3>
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
                    <td>{formatCompactNumber(row.requests)}</td>
                    <td>{formatCompactNumber(row.failed)}</td>
                    <td>{formatCompactNumber(row.input)}</td>
                    <td>{formatCompactNumber(row.cached)}</td>
                    <td>{formatCompactNumber(row.output)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
