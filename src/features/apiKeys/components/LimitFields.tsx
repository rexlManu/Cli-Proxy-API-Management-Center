import { useTranslation } from 'react-i18next';
import { LIMIT_FIELDS, type LimitField } from '../model';
import styles from '../ApiKeysPage.module.scss';

interface LimitFieldsProps {
  /** Names the group for screen readers, since the same four fields repeat per account. */
  groupLabel: string;
  values: Record<LimitField, string>;
  disabled: boolean;
  onChange: (field: LimitField, value: string) => void;
}

/** The two limit kinds as rows, with the 5-hour and weekly window as columns. */
export function LimitFields({ groupLabel, values, disabled, onChange }: LimitFieldsProps) {
  const { t } = useTranslation();
  const input = (field: LimitField) => (
    <span className={styles.percentField}>
      <input
        className="input"
        type="number"
        inputMode="decimal"
        min={1}
        max={100}
        step="any"
        value={values[field]}
        placeholder={t('client_keys.no_limit')}
        aria-label={`${groupLabel}: ${t(`client_keys.limit_${field}`)}`}
        disabled={disabled}
        onChange={(event) => onChange(field, event.target.value)}
      />
      <span aria-hidden="true">%</span>
    </span>
  );
  const [account5h, accountWeekly, own5h, ownWeekly] = LIMIT_FIELDS;
  return (
    <div className={styles.limitGrid} role="group" aria-label={groupLabel}>
      <span />
      <span className={styles.limitHead}>{t('client_keys.window_5h')}</span>
      <span className={styles.limitHead}>{t('client_keys.window_weekly')}</span>
      <span className={styles.limitName}>{t('client_keys.limit_account')}</span>
      {input(account5h)}
      {input(accountWeekly)}
      <span className={styles.limitName}>{t('client_keys.limit_own')}</span>
      {input(own5h)}
      {input(ownWeekly)}
    </div>
  );
}
