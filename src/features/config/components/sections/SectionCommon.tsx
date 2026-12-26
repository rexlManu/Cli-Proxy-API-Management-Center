import { useTranslation } from 'react-i18next';
import type { ConfigSectionProps } from '../../types';
import { getValidationMessage } from '../blocks/shared';
import { SettingsSection } from '../SettingsSection';
import { SettingList } from '../fields/FieldPrimitives';
import {
  DebugToggle,
  HostField,
  LoggingToFileToggle,
  PortField,
  ProxyUrlField,
} from '../fields/sharedFields';

/** 「常用」：几个高频字段的别名视图，渲染源与正典分区共享（sharedFields）。 */
export function SectionCommon({
  values,
  validationErrors,
  disabled,
  onChange,
}: ConfigSectionProps) {
  const { t } = useTranslation();
  const portError = getValidationMessage(t, validationErrors?.port);
  const fieldProps = { values, disabled, onChange };

  return (
    <SettingsSection id="common">
      <SettingList>
        <HostField {...fieldProps} />
        <PortField {...fieldProps} error={portError} />
        <ProxyUrlField {...fieldProps} />
        <DebugToggle {...fieldProps} />
        <LoggingToFileToggle {...fieldProps} />
      </SettingList>
    </SettingsSection>
  );
}
