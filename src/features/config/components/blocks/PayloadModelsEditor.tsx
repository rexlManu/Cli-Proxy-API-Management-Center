import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { FieldError } from '@/components/ayane/field';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import type {
  PayloadHeaderEntry,
  PayloadModelEntry,
  PayloadParamEntry,
  PayloadParamValueType,
} from '@/types/visualConfig';
import { makeClientId } from '@/types/visualConfig';
import {
  getPayloadParamValidationError,
  VISUAL_CONFIG_PAYLOAD_VALUE_TYPE_OPTIONS,
} from '@/hooks/useVisualConfig';
import { FieldShell } from '../fields/FieldPrimitives';
import { AddButton, CodeArea, RemoveButton, RulePart, ENTRY_ROW } from './BlockParts';
import { ExpandableInput } from './ExpandableInput';
import { StringListEditor } from './StringListEditor';
import { buildProtocolOptions, getValidationMessage } from './shared';

function hasPayloadModelAdvancedSettings(model: PayloadModelEntry) {
  return Boolean(
    model.fromProtocol ||
    (model.headers?.length ?? 0) > 0 ||
    (model.match?.length ?? 0) > 0 ||
    (model.notMatch?.length ?? 0) > 0 ||
    (model.exist?.length ?? 0) > 0 ||
    (model.notExist?.length ?? 0) > 0
  );
}

export const PayloadModelsEditor = memo(function PayloadModelsEditor({
  value,
  disabled,
  protocolFirst = false,
  onChange,
}: {
  value: PayloadModelEntry[];
  disabled?: boolean;
  protocolFirst?: boolean;
  onChange: (next: PayloadModelEntry[]) => void;
}) {
  const { t } = useTranslation();
  const rule = { models: value };
  const protocolOptions = useMemo(() => buildProtocolOptions(t, [{ models: value }]), [value, t]);
  const updateRule = (patch: { models: PayloadModelEntry[] }) => onChange(patch.models);
  const fromProtocolOptions = useMemo(
    () => [
      {
        value: '',
        label: t('config_management.visual.payload_rules.provider_default'),
      },
      {
        value: 'openai',
        label: t('config_management.visual.payload_rules.provider_openai'),
      },
      {
        value: 'responses',
        label: t('config_management.visual.payload_rules.provider_responses'),
      },
      {
        value: 'gemini',
        label: t('config_management.visual.payload_rules.provider_gemini'),
      },
      {
        value: 'claude',
        label: t('config_management.visual.payload_rules.provider_claude'),
      },
    ],
    [t]
  );
  const payloadValueTypeOptions = useMemo(
    () =>
      VISUAL_CONFIG_PAYLOAD_VALUE_TYPE_OPTIONS.map((option) => ({
        value: option.value,
        label: t(option.labelKey, { defaultValue: option.defaultLabel }),
      })),
    [t]
  );
  const booleanValueOptions = useMemo(
    () => [
      { value: 'true', label: t('config_management.visual.payload_rules.boolean_true') },
      { value: 'false', label: t('config_management.visual.payload_rules.boolean_false') },
    ],
    [t]
  );
  const [modelAdvancedOverrides, setModelAdvancedOverrides] = useState<Record<string, boolean>>({});

  const addModel = () => {
    const nextModel: PayloadModelEntry = { id: makeClientId(), name: '', protocol: undefined };
    updateRule({ models: [...rule.models, nextModel] });
  };

  const removeModel = (modelIndex: number) => {
    updateRule({ models: rule.models.filter((_, i) => i !== modelIndex) });
  };

  const updateModel = (modelIndex: number, patch: Partial<PayloadModelEntry>) => {
    updateRule({
      models: rule.models.map((m, i) => (i === modelIndex ? { ...m, ...patch } : m)),
    });
  };

  const toggleModelAdvanced = (modelId: string, defaultExpanded: boolean) => {
    setModelAdvancedOverrides((current) => ({
      ...current,
      [modelId]: !(current[modelId] ?? defaultExpanded),
    }));
  };

  const addHeader = (modelIndex: number) => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      headers: [...(model.headers ?? []), { id: makeClientId(), name: '', value: '' }],
    });
  };

  const updateHeader = (
    modelIndex: number,
    headerIndex: number,
    patch: Partial<PayloadHeaderEntry>
  ) => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      headers: (model.headers ?? []).map((header, i) =>
        i === headerIndex ? { ...header, ...patch } : header
      ),
    });
  };

  const removeHeader = (modelIndex: number, headerIndex: number) => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      headers: (model.headers ?? []).filter((_, i) => i !== headerIndex),
    });
  };

  const addCondition = (modelIndex: number, key: 'match' | 'notMatch') => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      [key]: [
        ...(model[key] ?? []),
        { id: makeClientId(), path: '', valueType: 'string', value: '' },
      ],
    });
  };

  const updateCondition = (
    modelIndex: number,
    key: 'match' | 'notMatch',
    conditionIndex: number,
    patch: Partial<PayloadParamEntry>
  ) => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      [key]: (model[key] ?? []).map((condition, i) =>
        i === conditionIndex ? { ...condition, ...patch } : condition
      ),
    });
  };

  const removeCondition = (
    modelIndex: number,
    key: 'match' | 'notMatch',
    conditionIndex: number
  ) => {
    const model = rule.models[modelIndex];
    updateModel(modelIndex, {
      [key]: (model[key] ?? []).filter((_, i) => i !== conditionIndex),
    });
  };

  const getValuePlaceholder = (valueType: PayloadParamValueType) => {
    switch (valueType) {
      case 'string':
        return t('config_management.visual.payload_rules.value_string');
      case 'number':
        return t('config_management.visual.payload_rules.value_number');
      case 'boolean':
        return t('config_management.visual.payload_rules.value_boolean');
      case 'json':
        return t('config_management.visual.payload_rules.value_json');
      default:
        return t('config_management.visual.payload_rules.value_default');
    }
  };

  const renderConditionValueEditor = (
    modelIndex: number,
    key: 'match' | 'notMatch',
    conditionIndex: number,
    condition: PayloadParamEntry
  ) => {
    if (condition.valueType === 'boolean') {
      return (
        <Select
          value={
            condition.value.toLowerCase() === 'true' || condition.value.toLowerCase() === 'false'
              ? condition.value.toLowerCase()
              : ''
          }
          options={booleanValueOptions}
          placeholder={t('config_management.visual.payload_rules.value_boolean')}
          disabled={disabled}
          ariaLabel={t('config_management.visual.payload_rules.condition_value')}
          onChange={(nextValue) =>
            updateCondition(modelIndex, key, conditionIndex, { value: nextValue })
          }
        />
      );
    }

    if (condition.valueType === 'json') {
      return (
        <CodeArea
          className="min-h-18"
          placeholder={getValuePlaceholder(condition.valueType)}
          aria-label={t('config_management.visual.payload_rules.condition_value')}
          value={condition.value}
          onChange={(e) =>
            updateCondition(modelIndex, key, conditionIndex, {
              value: e.target.value,
            })
          }
          disabled={disabled}
        />
      );
    }

    return (
      <ExpandableInput
        placeholder={getValuePlaceholder(condition.valueType)}
        ariaLabel={t('config_management.visual.payload_rules.condition_value')}
        value={condition.value}
        onChange={(nextValue) =>
          updateCondition(modelIndex, key, conditionIndex, { value: nextValue })
        }
        disabled={disabled}
      />
    );
  };

  return (
    <RulePart label={t('config_management.visual.payload_rules.models')}>
      {(rule.models.length ? rule.models : []).map((model, modelIndex) => {
        const hasAdvancedSettings = hasPayloadModelAdvancedSettings(model);
        const advancedExpanded = modelAdvancedOverrides[model.id] ?? hasAdvancedSettings;
        const protocolSelect = (
          <Select
            value={model.protocol ?? ''}
            options={protocolOptions}
            disabled={disabled}
            ariaLabel={t('config_management.visual.payload_rules.provider_type')}
            onChange={(nextValue) =>
              updateModel(modelIndex, {
                protocol: (nextValue || undefined) as PayloadModelEntry['protocol'],
              })
            }
          />
        );

        return (
          <div key={model.id} className="flex flex-col gap-2">
            <div
              className={cn(
                'grid items-start gap-2',
                protocolFirst
                  ? '@2xl:grid-cols-[180px_minmax(0,1fr)_auto]'
                  : '@2xl:grid-cols-[minmax(0,1fr)_180px_auto]'
              )}
            >
              {protocolFirst ? protocolSelect : null}
              <ExpandableInput
                placeholder={t('config_management.visual.payload_rules.model_name')}
                ariaLabel={t('config_management.visual.payload_rules.model_name')}
                value={model.name}
                onChange={(nextValue) => updateModel(modelIndex, { name: nextValue })}
                disabled={disabled}
              />
              {protocolFirst ? null : protocolSelect}
              <div className="flex items-center justify-between gap-1">
                <Button
                  variant="ghost"
                  aria-expanded={advancedExpanded}
                  onClick={() => toggleModelAdvanced(model.id, hasAdvancedSettings)}
                  disabled={disabled}
                >
                  {advancedExpanded
                    ? t('config_management.visual.payload_rules.hide_advanced')
                    : t('config_management.visual.payload_rules.advanced')}
                </Button>
                <RemoveButton onClick={() => removeModel(modelIndex)} disabled={disabled} />
              </div>
            </div>

            {advancedExpanded ? (
              <div className="flex flex-col gap-4 border-l border-line-2 py-1 pl-3">
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3">
                  <FieldShell label={t('config_management.visual.payload_rules.from_protocol')}>
                    <Select
                      value={model.fromProtocol ?? ''}
                      options={fromProtocolOptions}
                      disabled={disabled}
                      ariaLabel={t('config_management.visual.payload_rules.from_protocol')}
                      onChange={(nextValue) =>
                        updateModel(modelIndex, {
                          fromProtocol: (nextValue ||
                            undefined) as PayloadModelEntry['fromProtocol'],
                        })
                      }
                    />
                  </FieldShell>
                </div>

                <RulePart label={t('config_management.visual.payload_rules.headers')}>
                  {(model.headers ?? []).map((header, headerIndex) => (
                    <div
                      key={header.id}
                      className={cn(ENTRY_ROW, '@2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]')}
                    >
                      <ExpandableInput
                        placeholder={t('config_management.visual.payload_rules.header_name')}
                        ariaLabel={t('config_management.visual.payload_rules.header_name')}
                        value={header.name}
                        onChange={(nextValue) =>
                          updateHeader(modelIndex, headerIndex, {
                            name: nextValue,
                          })
                        }
                        disabled={disabled}
                      />
                      <ExpandableInput
                        placeholder={t('config_management.visual.payload_rules.header_value')}
                        ariaLabel={t('config_management.visual.payload_rules.header_value')}
                        value={header.value}
                        onChange={(nextValue) =>
                          updateHeader(modelIndex, headerIndex, {
                            value: nextValue,
                          })
                        }
                        disabled={disabled}
                      />
                      <RemoveButton
                        onClick={() => removeHeader(modelIndex, headerIndex)}
                        disabled={disabled}
                      />
                    </div>
                  ))}
                  <AddButton onClick={() => addHeader(modelIndex)} disabled={disabled}>
                    {t('config_management.visual.payload_rules.add_header')}
                  </AddButton>
                </RulePart>

                {(['match', 'notMatch'] as const).map((conditionKey) => (
                  <RulePart
                    key={conditionKey}
                    label={t(`config_management.visual.payload_rules.${conditionKey}`)}
                  >
                    {(model[conditionKey] ?? []).map((condition, conditionIndex) => {
                      const conditionError = getValidationMessage(
                        t,
                        getPayloadParamValidationError(condition)
                      );

                      return (
                        <div key={condition.id} className="flex flex-col gap-1.5">
                          <div
                            className={cn(
                              ENTRY_ROW,
                              '@2xl:grid-cols-[minmax(0,1fr)_128px_minmax(0,1fr)_auto]'
                            )}
                          >
                            <ExpandableInput
                              placeholder={t(
                                'config_management.visual.payload_rules.condition_path'
                              )}
                              ariaLabel={t('config_management.visual.payload_rules.condition_path')}
                              value={condition.path}
                              onChange={(nextValue) =>
                                updateCondition(modelIndex, conditionKey, conditionIndex, {
                                  path: nextValue,
                                })
                              }
                              disabled={disabled}
                            />
                            <Select
                              value={condition.valueType}
                              options={payloadValueTypeOptions}
                              disabled={disabled}
                              ariaLabel={t('config_management.visual.payload_rules.param_type')}
                              onChange={(nextValue) =>
                                updateCondition(modelIndex, conditionKey, conditionIndex, {
                                  valueType: nextValue as PayloadParamValueType,
                                  value:
                                    nextValue === 'boolean'
                                      ? 'true'
                                      : nextValue === 'json' && condition.value.trim() === ''
                                        ? '{}'
                                        : condition.value,
                                })
                              }
                            />
                            {renderConditionValueEditor(
                              modelIndex,
                              conditionKey,
                              conditionIndex,
                              condition
                            )}
                            <RemoveButton
                              onClick={() =>
                                removeCondition(modelIndex, conditionKey, conditionIndex)
                              }
                              disabled={disabled}
                            />
                          </div>
                          {conditionError ? <FieldError>{conditionError}</FieldError> : null}
                        </div>
                      );
                    })}
                    <AddButton
                      onClick={() => addCondition(modelIndex, conditionKey)}
                      disabled={disabled}
                    >
                      {t('config_management.visual.payload_rules.add_condition')}
                    </AddButton>
                  </RulePart>
                ))}

                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3">
                  <RulePart label={t('config_management.visual.payload_rules.exist')}>
                    <StringListEditor
                      value={model.exist ?? []}
                      disabled={disabled}
                      placeholder={t('config_management.visual.payload_rules.condition_path')}
                      inputAriaLabel={t('config_management.visual.payload_rules.condition_path')}
                      onChange={(exist) => updateModel(modelIndex, { exist })}
                    />
                  </RulePart>
                  <RulePart label={t('config_management.visual.payload_rules.notExist')}>
                    <StringListEditor
                      value={model.notExist ?? []}
                      disabled={disabled}
                      placeholder={t('config_management.visual.payload_rules.condition_path')}
                      inputAriaLabel={t('config_management.visual.payload_rules.condition_path')}
                      onChange={(notExist) => updateModel(modelIndex, { notExist })}
                    />
                  </RulePart>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      <AddButton onClick={() => addModel()} disabled={disabled}>
        {t('config_management.visual.payload_rules.add_model')}
      </AddButton>
    </RulePart>
  );
});
