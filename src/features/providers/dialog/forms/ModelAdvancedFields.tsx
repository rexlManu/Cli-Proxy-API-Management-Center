import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { OptionalBooleanField } from './NativeKeyFields';
import { Select } from '@/components/ui/Select';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { Input } from '@/components/ayane/input';
import { getProviderModelCapabilities } from '../../descriptors';
import { THINKING_LEVELS } from '../../thinkingLevels';
import type { ModelEntryInput, ProviderBrand } from '../../types';
import { CheckboxField, SwitchList } from './CheckboxField';
import { FieldRow, FormField } from './FormField';

interface ModelAdvancedFieldsProps {
  entry: ModelEntryInput;
  providerBrand: ProviderBrand;
  disabled: boolean;
  supportsThinking: boolean;
  onUpdate: (patch: Partial<ModelEntryInput>) => void;
}

export function ModelAdvancedFields({
  entry,
  providerBrand,
  disabled,
  supportsThinking,
  onUpdate,
}: ModelAdvancedFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const capabilities = getProviderModelCapabilities(providerBrand);
  const enabled = entry.thinkingEnabled ?? Boolean(entry.thinkingJson?.trim());
  const levels = entry.thinkingLevels ?? [];
  const textField = (
    key:
      | 'displayName'
      | 'maxContextLength'
      | 'inputModalitiesText'
      | 'outputModalitiesText'
      | 'thinkingMin'
      | 'thinkingMax',
    numeric = false,
    budget = false
  ) => {
    const hint =
      key === 'maxContextLength'
        ? t('providersPage.modelOptions.contextHint')
        : key === 'inputModalitiesText' || key === 'outputModalitiesText'
          ? t('providersPage.modelOptions.modalitiesHint')
          : undefined;
    const hintId = hint ? `${id}-${key}-hint` : undefined;
    return (
      <FormField label={t(`providersPage.modelOptions.${key}`)} id={`${id}-${key}`} hint={hint}>
        <Input
          id={`${id}-${key}`}
          aria-describedby={hintId}
          value={entry[key] ?? ''}
          inputMode={numeric ? 'numeric' : undefined}
          disabled={disabled || (budget && !enabled)}
          onChange={(event) =>
            onUpdate({
              [key]: event.target.value,
              ...(key === 'inputModalitiesText' ? { inputModalitiesTouched: true } : {}),
              ...(key === 'outputModalitiesText' ? { outputModalitiesTouched: true } : {}),
              ...(budget ? { thinkingBudgetTouched: true } : {}),
            })
          }
        />
      </FormField>
    );
  };
  const checkbox = (
    key:
      | 'forceMapping'
      | 'isCompat'
      | 'supportConfigurationUpdate'
      | 'useMaxCompletionTokens'
      | 'thinkingZeroAllowed'
      | 'thinkingDynamicAllowed',
    budget = false
  ) => (
    <CheckboxField
      label={t(`providersPage.modelOptions.${key}`)}
      checked={entry[key] === true}
      disabled={disabled || (budget && !enabled)}
      onChange={(checked) =>
        onUpdate({ [key]: checked, ...(budget ? { thinkingBudgetTouched: true } : {}) })
      }
    />
  );
  return (
    <>
      {capabilities.maxContextLength ? (
        <FieldRow>
          {textField('displayName')}
          {textField('maxContextLength', true)}
        </FieldRow>
      ) : (
        textField('displayName')
      )}
      {providerBrand === 'vertex' ? (
        <OptionalBooleanField
          label={t('providersPage.nativeKey.openapi')}
          value={entry.openapi}
          disabled={disabled}
          onChange={(openapi) => onUpdate({ openapi })}
        />
      ) : null}
      {capabilities.modalities ? (
        <FieldRow>
          {textField('inputModalitiesText')}
          {textField('outputModalitiesText')}
        </FieldRow>
      ) : null}
      <SwitchList>
        {checkbox('forceMapping')}
        {capabilities.isCompat ? checkbox('isCompat') : null}
        {capabilities.configurationUpdate ? checkbox('supportConfigurationUpdate') : null}
        {capabilities.modalities ? checkbox('useMaxCompletionTokens') : null}
      </SwitchList>
      {supportsThinking ? (
        <fieldset className="flex min-w-0 flex-col gap-4 border-t border-line pt-4">
          <legend className="sr-only">{t('providersPage.form.thinkingConfig')}</legend>
          <FormField
            label={t('providersPage.modelOptions.thinkingMode')}
            id={`${id}-thinking-mode`}
            hint={
              entry.thinkingJson?.trim() ? (
                <>
                  {t('providersPage.modelOptions.thinkingHint')} <br />
                  {t('providersPage.form.thinkingExistingHint')}
                </>
              ) : (
                t('providersPage.modelOptions.thinkingHint')
              )
            }
          >
            <Select
              id={`${id}-thinking-mode`}
              ariaLabel={t('providersPage.modelOptions.thinkingMode')}
              value={enabled ? 'custom' : 'default'}
              disabled={disabled}
              options={[
                { value: 'default', label: t('providersPage.modelOptions.useDefault') },
                { value: 'custom', label: t('providersPage.modelOptions.custom') },
              ]}
              ariaDescribedBy={`${id}-thinking-mode-hint`}
              onChange={(mode) => onUpdate({ thinkingEnabled: mode === 'custom' })}
            />
          </FormField>
          <FieldRow>
            {textField('thinkingMin', true, true)}
            {textField('thinkingMax', true, true)}
          </FieldRow>
          <SwitchList>
            {checkbox('thinkingZeroAllowed', true)}
            {checkbox('thinkingDynamicAllowed', true)}
          </SwitchList>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 pointer-coarse:gap-y-5">
            {THINKING_LEVELS.map((level) => (
              <SelectionCheckbox
                key={level}
                checked={levels.includes(level)}
                disabled={disabled || !enabled}
                onChange={() =>
                  onUpdate({
                    thinkingEnabled: true,
                    thinkingLevelsTouched: true,
                    thinkingLevels: levels.includes(level)
                      ? levels.filter((item) => item !== level)
                      : THINKING_LEVELS.filter((item) => item === level || levels.includes(item)),
                  })
                }
                label={
                  <span className="flex flex-wrap items-baseline gap-x-1.5">
                    {t(`providersPage.form.thinkingLevels.${level}`)}
                    <code className="font-mono text-xs text-fg-3">{level}</code>
                  </span>
                }
              />
            ))}
          </div>
        </fieldset>
      ) : null}
    </>
  );
}
