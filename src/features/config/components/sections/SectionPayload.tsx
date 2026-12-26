import { useCallback, useMemo, useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getPayloadReplaceValidationError,
  hasPayloadParamValidationErrors,
} from '@/hooks/useVisualConfig';
import type { PayloadFilterRule, PayloadReplaceRule, PayloadRule } from '@/types/visualConfig';
import type { ConfigSectionProps } from '../../types';
import { SettingsSection } from '../SettingsSection';
import { FieldAnchor, SettingDisclosure, SettingDisclosures } from '../fields/FieldPrimitives';
import { PayloadFilterRulesEditor } from '../blocks/PayloadFilterRulesEditor';
import { PayloadReplaceRulesEditor } from '../blocks/PayloadReplaceRulesEditor';
import { PayloadRulesEditor } from '../blocks/PayloadRulesEditor';

type ValidatedGroup =
  | 'payloadDefaultRules'
  | 'payloadDefaultRawRules'
  | 'payloadOverrideRules'
  | 'payloadOverrideRawRules'
  | 'payloadReplaceRules';

/** 06 Payload 配置：默认值 / 原始 JSON / 覆盖 / 替换 / 过滤 六个规则组。 */
export function SectionPayload({ values, disabled, onChange }: ConfigSectionProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<Partial<Record<ValidatedGroup, boolean>>>({});

  // 校验错误按组计算：只展开出错的那一组，不牵连其它抽屉。
  const groupErrors = useMemo<Record<ValidatedGroup, boolean>>(
    () => ({
      payloadDefaultRules: hasPayloadParamValidationErrors(values.payloadDefaultRules),
      payloadDefaultRawRules: hasPayloadParamValidationErrors(values.payloadDefaultRawRules),
      payloadOverrideRules: hasPayloadParamValidationErrors(values.payloadOverrideRules),
      payloadOverrideRawRules: hasPayloadParamValidationErrors(values.payloadOverrideRawRules),
      payloadReplaceRules: values.payloadReplaceRules.some((rule) =>
        Boolean(getPayloadReplaceValidationError(rule))
      ),
    }),
    [
      values.payloadDefaultRules,
      values.payloadDefaultRawRules,
      values.payloadOverrideRules,
      values.payloadOverrideRawRules,
      values.payloadReplaceRules,
    ]
  );

  // 受控展开且不带 key：错误出现时把该组带到眼前，错误消失后不重挂载、不在用户手下收起。
  const groupProps = (group: ValidatedGroup) => ({
    open: Boolean(opened[group]) || groupErrors[group],
    onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => {
      const next = event.currentTarget.open;
      setOpened((current) => (current[group] === next ? current : { ...current, [group]: next }));
    },
  });

  const handlePayloadDefaultRulesChange = useCallback(
    (payloadDefaultRules: PayloadRule[]) => onChange({ payloadDefaultRules }),
    [onChange]
  );
  const handlePayloadDefaultRawRulesChange = useCallback(
    (payloadDefaultRawRules: PayloadRule[]) => onChange({ payloadDefaultRawRules }),
    [onChange]
  );
  const handlePayloadOverrideRulesChange = useCallback(
    (payloadOverrideRules: PayloadRule[]) => onChange({ payloadOverrideRules }),
    [onChange]
  );
  const handlePayloadOverrideRawRulesChange = useCallback(
    (payloadOverrideRawRules: PayloadRule[]) => onChange({ payloadOverrideRawRules }),
    [onChange]
  );
  const handlePayloadFilterRulesChange = useCallback(
    (payloadFilterRules: PayloadFilterRule[]) => onChange({ payloadFilterRules }),
    [onChange]
  );

  const handlePayloadReplaceRulesChange = useCallback(
    (payloadReplaceRules: PayloadReplaceRule[]) => onChange({ payloadReplaceRules }),
    [onChange]
  );

  return (
    <SettingsSection id="payload">
      <SettingDisclosures>
        <FieldAnchor fieldId="payloadDefaultRules">
          <SettingDisclosure
            label={t('config_management.visual.sections.payload.default_rules')}
            {...groupProps('payloadDefaultRules')}
          >
            <div className="p-4">
              <PayloadRulesEditor
                value={values.payloadDefaultRules}
                disabled={disabled}
                onChange={handlePayloadDefaultRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>

        <FieldAnchor fieldId="payloadDefaultRawRules">
          <SettingDisclosure
            label={t('config_management.visual.sections.payload.default_raw_rules')}
            {...groupProps('payloadDefaultRawRules')}
          >
            <div className="p-4">
              <PayloadRulesEditor
                value={values.payloadDefaultRawRules}
                disabled={disabled}
                rawJsonValues
                onChange={handlePayloadDefaultRawRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>

        <FieldAnchor fieldId="payloadOverrideRules">
          <SettingDisclosure
            label={t('config_management.visual.sections.payload.override_rules')}
            {...groupProps('payloadOverrideRules')}
          >
            <div className="p-4">
              <PayloadRulesEditor
                value={values.payloadOverrideRules}
                disabled={disabled}
                protocolFirst
                onChange={handlePayloadOverrideRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>

        <FieldAnchor fieldId="payloadOverrideRawRules">
          <SettingDisclosure
            label={t('config_management.visual.sections.payload.override_raw_rules')}
            {...groupProps('payloadOverrideRawRules')}
          >
            <div className="p-4">
              <PayloadRulesEditor
                value={values.payloadOverrideRawRules}
                disabled={disabled}
                protocolFirst
                rawJsonValues
                onChange={handlePayloadOverrideRawRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>

        <FieldAnchor fieldId="payloadReplaceRules">
          <SettingDisclosure
            label={t('config_management.visual.payload_replace.title')}
            {...groupProps('payloadReplaceRules')}
          >
            <div className="p-4">
              <PayloadReplaceRulesEditor
                value={values.payloadReplaceRules}
                disabled={disabled}
                onChange={handlePayloadReplaceRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>

        <FieldAnchor fieldId="payloadFilterRules">
          <SettingDisclosure label={t('config_management.visual.sections.payload.filter_rules')}>
            <div className="p-4">
              <PayloadFilterRulesEditor
                value={values.payloadFilterRules}
                disabled={disabled}
                onChange={handlePayloadFilterRulesChange}
              />
            </div>
          </SettingDisclosure>
        </FieldAnchor>
      </SettingDisclosures>
    </SettingsSection>
  );
}
