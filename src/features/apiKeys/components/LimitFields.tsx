import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { FieldError } from '@/components/ayane/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { isValidLimit, type LimitField } from '../model';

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
    <div role="group" aria-label={groupLabel} className="flex flex-col gap-4">
      {ROWS.map(({ kind, fields }, index) => (
        <div
          key={kind}
          className="grid grid-cols-2 items-start gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_7rem_7rem]"
        >
          <div className="flex flex-col gap-0.5 max-sm:col-span-2">
            <span className="font-medium text-fg-1">{t(`client_keys.limit_${kind}`)}</span>
            {explain ? (
              <span id={`${id}-${kind}`} className="text-xs text-pretty text-fg-3">
                {t(`client_keys.limit_${kind}_hint`)}
              </span>
            ) : null}
          </div>
          {fields.map((field) => {
            const fieldInvalid = !isValidLimit(values[field]);
            return (
              <div key={field} className="flex flex-col gap-1.5">
                {/* On wide forms the first row heads the columns of both. */}
                <span
                  aria-hidden="true"
                  className={cn('text-xs text-fg-3', index > 0 && 'sm:hidden')}
                >
                  {t(`client_keys.window_${field.endsWith('5h') ? '5h' : 'weekly'}`)}
                </span>
                <InputGroup>
                  <InputGroupInput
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
                    className="tabular-nums"
                    onChange={(event) => onChange(field, event.target.value)}
                  />
                  {values[field] ? (
                    <InputGroupAddon align="inline-end" aria-hidden="true">
                      %
                    </InputGroupAddon>
                  ) : null}
                </InputGroup>
              </div>
            );
          })}
        </div>
      ))}
      {invalid ? <FieldError id={`${id}-error`}>{t('client_keys.error_limit')}</FieldError> : null}
    </div>
  );
}
