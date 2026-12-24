import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { isValidLimit, type LimitField } from '../model';
import styles from '../ApiKeysPage.module.scss';

interface LimitFieldsProps {
  /** Names the group for screen readers, since the same four fields repeat per account. */
  groupLabel: string;
  values: Record<LimitField, string>;
  disabled: boolean;
  /** Explains both limit kinds. Repeated groups leave it out. */
  explain?: boolean;
  onChange: (field: LimitField, value: string) => void;
}

const ROWS = [
  { kind: 'own', fields: ['own_weekly', 'own_5h'] },
  { kind: 'account', fields: ['account_weekly', 'account_5h'] },
] as const;

/** The two limit kinds as rows, with the weekly and the 5-hour window as columns. */
export function LimitFields({
  groupLabel,
  values,
  disabled,
  explain = false,
  onChange,
}: LimitFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const invalid = Object.values(values).some((value) => !isValidLimit(value));

  return (
    <div className={styles.limitGrid} role="group" aria-label={groupLabel}>
      <span />
      <span className={styles.limitHead}>{t('client_keys.window_weekly')}</span>
      <span className={styles.limitHead}>{t('client_keys.window_5h')}</span>
      {ROWS.map(({ kind, fields }) => (
        <div key={kind} className={styles.limitRow}>
          <span className={styles.limitName}>
            {t(`client_keys.limit_${kind}`)}
            {explain && <small id={`${id}-${kind}`}>{t(`client_keys.limit_${kind}_hint`)}</small>}
          </span>
          {fields.map((field) => {
            const fieldInvalid = !isValidLimit(values[field]);
            return (
              <span key={field} className={styles.percentField}>
                {/* On phones the column heads are gone, so each field names its window. */}
                <span className={styles.fieldWindow} aria-hidden="true">
                  {t(`client_keys.window_${field.endsWith('5h') ? '5h' : 'weekly'}`)}
                </span>
                <input
                  className="input"
                  inputMode="decimal"
                  autoComplete="off"
                  value={values[field]}
                  placeholder={t('client_keys.no_limit')}
                  aria-label={`${groupLabel}: ${t(`client_keys.limit_${field}`)}`}
                  aria-invalid={fieldInvalid || undefined}
                  aria-describedby={
                    [explain && `${id}-${kind}`, fieldInvalid && `${id}-error`]
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                  disabled={disabled}
                  onChange={(event) => onChange(field, event.target.value)}
                />
                {values[field] && (
                  <span className={styles.percentSign} aria-hidden="true">
                    %
                  </span>
                )}
              </span>
            );
          })}
        </div>
      ))}
      {invalid && (
        <p id={`${id}-error`} className={styles.fieldError} role="alert">
          {t('client_keys.error_limit')}
        </p>
      )}
    </div>
  );
}
