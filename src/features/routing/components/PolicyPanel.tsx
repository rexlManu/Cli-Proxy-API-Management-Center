import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { ROUTING_STRATEGIES, type RoutingSettings, type RoutingStrategy } from '@/types/routing';
import styles from '../RoutingPage.module.scss';

const strategyKey = (strategy: RoutingStrategy) => strategy.replace(/-/g, '_');

const RETRY_MAX = 100;
const CREDENTIALS_MAX = 1000;

const readCount = (value: string, max: number): number => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(max, Math.max(0, parsed));
};

export interface PolicyPanelProps {
  settings: RoutingSettings;
  disabled?: boolean;
  onChange: (next: RoutingSettings) => void;
}

/** How a tier picks its account, and what happens when one fails. Applies to every tier. */
export function PolicyPanel({ settings, disabled = false, onChange }: PolicyPanelProps) {
  const { t } = useTranslation();
  const id = useId();
  const update = (patch: Partial<RoutingSettings>) => onChange({ ...settings, ...patch });

  const renderCount = (
    name: string,
    label: string,
    hint: string,
    value: number,
    max: number,
    onValue: (next: number) => void
  ) => (
    <div className={styles.settingRow}>
      <FieldLabel
        htmlFor={`${id}-${name}`}
        label={label}
        hint={hint}
        hintId={`${id}-${name}-desc`}
      />
      <input
        id={`${id}-${name}`}
        className={`input ${styles.count}`}
        aria-describedby={`${id}-${name}-desc`}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onValue(readCount(event.target.value, max))}
      />
    </div>
  );

  return (
    <aside className={styles.policy} aria-label={t('routing.policy_title')}>
      <fieldset className={styles.strategies} disabled={disabled}>
        <legend>{t('routing.strategy_label')}</legend>
        {ROUTING_STRATEGIES.map((strategy) => (
          <label key={strategy} className={styles.strategy}>
            <input
              type="radio"
              name={`${id}-strategy`}
              value={strategy}
              checked={settings.strategy === strategy}
              aria-describedby={`${id}-${strategy}`}
              onChange={() => update({ strategy })}
            />
            <span className={styles.strategyName}>
              {t(`routing.strategy_${strategyKey(strategy)}`)}
            </span>
            <span id={`${id}-${strategy}`} className={styles.strategyDescription}>
              {t(`routing.strategy_${strategyKey(strategy)}_desc`)}
            </span>
          </label>
        ))}
      </fieldset>

      <div className={styles.settings}>
        <div className={styles.settingRow}>
          <FieldLabel
            htmlFor={`${id}-affinity`}
            label={t('routing.affinity_label')}
            hint={t('routing.affinity_desc')}
            hintId={`${id}-affinity-desc`}
          />
          <ToggleSwitch
            id={`${id}-affinity`}
            checked={settings.sessionAffinity}
            disabled={disabled}
            onChange={(sessionAffinity) => update({ sessionAffinity })}
            ariaDescribedBy={`${id}-affinity-desc`}
          />
        </div>
        {renderCount(
          'retry',
          t('routing.request_retry'),
          t('routing.request_retry_desc'),
          settings.requestRetry,
          RETRY_MAX,
          (requestRetry) => update({ requestRetry })
        )}
        {renderCount(
          'credentials',
          t('routing.max_retry_credentials'),
          t('routing.max_retry_credentials_desc'),
          settings.maxRetryCredentials,
          CREDENTIALS_MAX,
          (maxRetryCredentials) => update({ maxRetryCredentials })
        )}
      </div>
    </aside>
  );
}
