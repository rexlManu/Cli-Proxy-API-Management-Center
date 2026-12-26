import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ayane/input';
import { FieldDescription } from '@/components/ayane/field';
import { Select } from '@/components/ui/Select';
import type { ConnectionPool } from '@/types/provider';
import { FieldRow, FormField } from './FormField';
import { FormDisclosure } from './FormSection';

interface OptionalBooleanProps {
  label: string;
  value?: boolean;
  disabled: boolean;
  onChange: (value: boolean | undefined) => void;
}

export function OptionalBooleanField({ label, value, disabled, onChange }: OptionalBooleanProps) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <FormField label={label} id={id}>
      <Select
        id={id}
        ariaLabel={label}
        value={String(value ?? '')}
        disabled={disabled}
        options={[
          { value: '', label: t('providersPage.runtimePolicy.inherit') },
          { value: 'true', label: t('providersPage.toast.enabled') },
          { value: 'false', label: t('providersPage.toast.disabled') },
        ]}
        onChange={(mode) => onChange(mode === '' ? undefined : mode === 'true')}
      />
    </FormField>
  );
}

export function ConnectionPoolEditor({
  value,
  disabled,
  onChange,
}: {
  value?: ConnectionPool;
  disabled: boolean;
  onChange: (pool?: ConnectionPool) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <FormDisclosure label={t('providersPage.nativeKey.pool')}>
      <FormField label={t('providersPage.nativeKey.pool')} id={id}>
        <Select
          id={id}
          ariaLabel={t('providersPage.nativeKey.pool')}
          ariaDescribedBy={`${id}-note`}
          disabled={disabled}
          value={value ? 'override' : 'inherit'}
          options={['inherit', 'override'].map((mode) => ({
            value: mode,
            label: t(`providersPage.runtimePolicy.${mode}`),
          }))}
          onChange={(mode) => onChange(mode === 'inherit' ? undefined : {})}
        />
        <FieldDescription id={`${id}-note`}>
          {t('providersPage.nativeKey.poolHint')}
        </FieldDescription>
      </FormField>
      {value ? (
        <>
          <OptionalBooleanField
            label={t('providersPage.nativeKey.reuse')}
            disabled={disabled}
            value={value.enabled}
            onChange={(enabled) => onChange({ ...value, enabled })}
          />
          <FieldRow>
            <FormField label={t('providersPage.nativeKey.timeout')} id={`${id}-timeout`}>
              <Input
                id={`${id}-timeout`}
                disabled={disabled}
                placeholder="300s"
                value={value.idleConnTimeout ?? ''}
                onChange={(e) => onChange({ ...value, idleConnTimeout: e.target.value })}
              />
            </FormField>
            <FormField label={t('providersPage.nativeKey.maxIdle')} id={`${id}-max-idle`}>
              <Input
                id={`${id}-max-idle`}
                disabled={disabled}
                type="number"
                step="1"
                value={value.maxIdleConnsPerHost ?? ''}
                onChange={(e) =>
                  onChange({
                    ...value,
                    maxIdleConnsPerHost: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
              />
            </FormField>
          </FieldRow>
        </>
      ) : null}
    </FormDisclosure>
  );
}
