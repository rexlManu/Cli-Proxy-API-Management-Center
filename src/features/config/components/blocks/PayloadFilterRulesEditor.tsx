import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Select } from '@/components/ui/Select';
import type { PayloadFilterRule, PayloadModelEntry } from '@/types/visualConfig';
import { makeClientId } from '@/types/visualConfig';
import { AddButton, RemoveButton, Rule, RuleHeader, RulePart, ENTRY_ROW } from './BlockParts';
import { ExpandableInput } from './ExpandableInput';
import { StringListEditor } from './StringListEditor';
import { buildProtocolOptions } from './shared';

export const PayloadFilterRulesEditor = memo(function PayloadFilterRulesEditor({
  value,
  disabled,
  onChange,
}: {
  value: PayloadFilterRule[];
  disabled?: boolean;
  onChange: (next: PayloadFilterRule[]) => void;
}) {
  const { t } = useTranslation();
  const rules = value;
  const protocolOptions = useMemo(() => buildProtocolOptions(t, rules), [rules, t]);

  const addRule = () => onChange([...rules, { id: makeClientId(), models: [], params: [] }]);
  const removeRule = (ruleIndex: number) => onChange(rules.filter((_, i) => i !== ruleIndex));

  const updateRule = (ruleIndex: number, patch: Partial<PayloadFilterRule>) =>
    onChange(rules.map((rule, i) => (i === ruleIndex ? { ...rule, ...patch } : rule)));

  const addModel = (ruleIndex: number) => {
    const rule = rules[ruleIndex];
    const nextModel: PayloadModelEntry = { id: makeClientId(), name: '', protocol: undefined };
    updateRule(ruleIndex, { models: [...rule.models, nextModel] });
  };

  const removeModel = (ruleIndex: number, modelIndex: number) => {
    const rule = rules[ruleIndex];
    updateRule(ruleIndex, { models: rule.models.filter((_, i) => i !== modelIndex) });
  };

  const updateModel = (
    ruleIndex: number,
    modelIndex: number,
    patch: Partial<PayloadModelEntry>
  ) => {
    const rule = rules[ruleIndex];
    updateRule(ruleIndex, {
      models: rule.models.map((m, i) => (i === modelIndex ? { ...m, ...patch } : m)),
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {rules.map((rule, ruleIndex) => (
        <Rule key={rule.id}>
          <RuleHeader
            title={`${t('config_management.visual.payload_rules.rule')} ${ruleIndex + 1}`}
            tools={<RemoveButton onClick={() => removeRule(ruleIndex)} disabled={disabled} />}
          />

          <RulePart label={t('config_management.visual.payload_rules.models')}>
            {rule.models.map((model, modelIndex) => (
              <div
                key={model.id}
                className={cn(ENTRY_ROW, '@2xl:grid-cols-[minmax(0,1fr)_180px_auto]')}
              >
                <ExpandableInput
                  placeholder={t('config_management.visual.payload_rules.model_name')}
                  ariaLabel={t('config_management.visual.payload_rules.model_name')}
                  value={model.name}
                  onChange={(nextValue) => updateModel(ruleIndex, modelIndex, { name: nextValue })}
                  disabled={disabled}
                />
                <Select
                  value={model.protocol ?? ''}
                  options={protocolOptions}
                  disabled={disabled}
                  ariaLabel={t('config_management.visual.payload_rules.provider_type')}
                  onChange={(nextValue) =>
                    updateModel(ruleIndex, modelIndex, {
                      protocol: (nextValue || undefined) as PayloadModelEntry['protocol'],
                    })
                  }
                />
                <RemoveButton
                  onClick={() => removeModel(ruleIndex, modelIndex)}
                  disabled={disabled}
                />
              </div>
            ))}
            <AddButton onClick={() => addModel(ruleIndex)} disabled={disabled}>
              {t('config_management.visual.payload_rules.add_model')}
            </AddButton>
          </RulePart>

          <RulePart label={t('config_management.visual.payload_rules.remove_params')}>
            <StringListEditor
              value={rule.params}
              disabled={disabled}
              placeholder={t('config_management.visual.payload_rules.json_path_filter')}
              inputAriaLabel={t('config_management.visual.payload_rules.json_path_filter')}
              onChange={(params) => updateRule(ruleIndex, { params })}
            />
          </RulePart>
        </Rule>
      ))}

      {rules.length === 0 && (
        <p className="text-sm text-fg-3">{t('config_management.visual.payload_rules.no_rules')}</p>
      )}

      <AddButton onClick={addRule} disabled={disabled}>
        {t('config_management.visual.payload_rules.add_rule')}
      </AddButton>
    </div>
  );
});
