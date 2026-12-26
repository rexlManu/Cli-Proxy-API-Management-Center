import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ayane/card';
import { FieldLegend, FieldSet } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import { RadioGroup, RadioGroupItem } from '@/components/ayane/radio-group';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { ROUTING_STRATEGIES, type RoutingSettings, type RoutingStrategy } from '@/types/routing';

const strategyKey = (strategy: RoutingStrategy) => strategy.replace(/-/g, '_');

const SETTING_ROW = 'flex min-h-13 items-center justify-between gap-4 px-4';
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
    <div className={SETTING_ROW}>
      <FieldLabel
        htmlFor={`${id}-${name}`}
        label={label}
        hint={hint}
        hintId={`${id}-${name}-desc`}
      />
      <Input
        id={`${id}-${name}`}
        className="w-18 shrink-0 tabular-nums"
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
    <aside className="min-w-0" aria-label={t('routing.policy_title')}>
      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3">
          <CardTitle>{t('routing.policy_title')}</CardTitle>
        </CardHeader>
        <CardContent className="border-t border-line py-3">
          <FieldSet className="gap-0" disabled={disabled}>
            <FieldLegend variant="label">{t('routing.strategy_label')}</FieldLegend>
            <RadioGroup
              className="gap-0"
              name={`${id}-strategy`}
              value={settings.strategy}
              disabled={disabled}
              onValueChange={(value) => {
                const strategy = ROUTING_STRATEGIES.find((option) => option === value);
                if (strategy) update({ strategy });
              }}
            >
              {ROUTING_STRATEGIES.map((strategy) => (
                <label
                  key={strategy}
                  className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] gap-x-3 py-2 has-data-disabled:cursor-not-allowed"
                >
                  <RadioGroupItem
                    className="mt-0.5"
                    value={strategy}
                    aria-labelledby={`${id}-${strategy}-name`}
                    aria-describedby={`${id}-${strategy}`}
                  />
                  <span id={`${id}-${strategy}-name`} className="text-sm font-medium text-fg-1">
                    {t(`routing.strategy_${strategyKey(strategy)}`)}
                  </span>
                  <span id={`${id}-${strategy}`} className="col-start-2 text-xs text-fg-3">
                    {t(`routing.strategy_${strategyKey(strategy)}_desc`)}
                  </span>
                </label>
              ))}
            </RadioGroup>
          </FieldSet>
        </CardContent>

        <div className="divide-y divide-line border-t border-line">
          <div className={SETTING_ROW}>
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
      </Card>
    </aside>
  );
}
