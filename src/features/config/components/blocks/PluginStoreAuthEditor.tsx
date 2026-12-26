import { memo, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/components/ayane/field';
import { Input } from '@/components/ui/Input';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { Select } from '@/components/ui/Select';
import { FieldLabel } from '@/components/ui/FieldLabel';
import type {
  PluginStoreAuthApplyTo,
  PluginStoreAuthRule,
  PluginStoreAuthType,
} from '@/types/visualConfig';
import { makeClientId } from '@/types/visualConfig';
import { FieldGrid } from '../fields/FieldPrimitives';
import { AddButton, RemoveButton, Rule, RuleHeader } from './BlockParts';
import { ExpandableInput } from './ExpandableInput';

const PLUGIN_STORE_AUTH_TYPE_OPTIONS: Array<{ value: PluginStoreAuthType; labelKey: string }> = [
  { value: 'bearer', labelKey: 'config_management.visual.sections.system.store_auth_type_bearer' },
  {
    value: 'github-token',
    labelKey: 'config_management.visual.sections.system.store_auth_type_github_token',
  },
  { value: 'basic', labelKey: 'config_management.visual.sections.system.store_auth_type_basic' },
  { value: 'header', labelKey: 'config_management.visual.sections.system.store_auth_type_header' },
  { value: 'none', labelKey: 'config_management.visual.sections.system.store_auth_type_none' },
];

const PLUGIN_STORE_AUTH_APPLY_TO_OPTIONS: Array<{
  value: PluginStoreAuthApplyTo;
  labelKey: string;
}> = [
  {
    value: 'registry',
    labelKey: 'config_management.visual.sections.system.store_auth_apply_registry',
  },
  {
    value: 'metadata',
    labelKey: 'config_management.visual.sections.system.store_auth_apply_metadata',
  },
  {
    value: 'artifact',
    labelKey: 'config_management.visual.sections.system.store_auth_apply_artifact',
  },
];

const createPluginStoreAuthRule = (): PluginStoreAuthRule => ({
  id: makeClientId(),
  match: '',
  applyTo: [],
  type: 'bearer',
  tokenEnv: '',
  usernameEnv: '',
  passwordEnv: '',
  headerName: '',
  headerValueEnv: '',
  allowInsecure: false,
});

export const PluginStoreAuthEditor = memo(function PluginStoreAuthEditor({
  value,
  disabled,
  onChange,
}: {
  value: PluginStoreAuthRule[];
  disabled?: boolean;
  onChange: (next: PluginStoreAuthRule[]) => void;
}) {
  const { t } = useTranslation();
  const id = useId();

  const updateRule = (id: string, patch: Partial<PluginStoreAuthRule>) => {
    onChange(value.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  };
  const addRule = () => onChange([...value, createPluginStoreAuthRule()]);
  const removeRule = (id: string) => onChange(value.filter((rule) => rule.id !== id));
  const toggleApplyTo = (rule: PluginStoreAuthRule, kind: PluginStoreAuthApplyTo) => {
    const nextApplyTo = rule.applyTo.includes(kind)
      ? rule.applyTo.filter((item) => item !== kind)
      : [...rule.applyTo, kind];
    updateRule(rule.id, { applyTo: nextApplyTo });
  };

  return (
    <div className="flex flex-col gap-2">
      {value.length === 0 ? (
        <p className="text-sm text-fg-3">
          {t('config_management.visual.sections.system.store_auth_empty')}
        </p>
      ) : null}
      {value.map((rule) => {
        const usesToken = rule.type === 'bearer' || rule.type === 'github-token';
        const usesBasic = rule.type === 'basic';
        const usesHeader = rule.type === 'header';
        return (
          <Rule key={rule.id}>
            <RuleHeader
              title={rule.match || t('config_management.visual.sections.system.store_auth_rule')}
              tools={<RemoveButton onClick={() => removeRule(rule.id)} disabled={disabled} />}
            />
            <FieldGroup className="gap-3">
              <FieldGrid>
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium text-fg-2">
                    {t('config_management.visual.sections.system.store_auth_match')}
                  </span>
                  <ExpandableInput
                    value={rule.match}
                    placeholder="https://api.github.com/repos/owner/repo/releases/"
                    disabled={disabled}
                    onChange={(match) => updateRule(rule.id, { match })}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium text-fg-2">
                    {t('config_management.visual.sections.system.store_auth_type')}
                  </span>
                  <Select
                    value={rule.type}
                    options={PLUGIN_STORE_AUTH_TYPE_OPTIONS.map((option) => ({
                      value: option.value,
                      label: t(option.labelKey),
                    }))}
                    disabled={disabled}
                    onChange={(type) => updateRule(rule.id, { type: type as PluginStoreAuthType })}
                  />
                </label>
              </FieldGrid>

              {/* 复选框组：以「应用到」命名；「都不选 = 全部」收进组名后的 InfoTip。 */}
              <div
                className="flex flex-col gap-1.5"
                role="group"
                aria-labelledby={`${id}-${rule.id}-apply-to`}
                aria-describedby={`${id}-${rule.id}-apply-to-hint`}
              >
                <FieldLabel
                  id={`${id}-${rule.id}-apply-to`}
                  label={t('config_management.visual.sections.system.store_auth_apply_to')}
                  hint={t('config_management.visual.sections.system.store_auth_apply_to_hint')}
                  hintId={`${id}-${rule.id}-apply-to-hint`}
                />
                <div className="flex flex-wrap gap-x-5">
                  {PLUGIN_STORE_AUTH_APPLY_TO_OPTIONS.map((option) => (
                    <SelectionCheckbox
                      key={option.value}
                      className="min-h-8 pointer-coarse:min-h-10"
                      label={t(option.labelKey)}
                      checked={rule.applyTo.includes(option.value)}
                      disabled={disabled}
                      onChange={() => toggleApplyTo(rule, option.value)}
                    />
                  ))}
                </div>
              </div>

              {usesToken ? (
                <Input
                  label={t('config_management.visual.sections.system.store_auth_token_env')}
                  value={rule.tokenEnv}
                  placeholder="CLIPROXY_PLUGIN_STORE_TOKEN"
                  disabled={disabled}
                  onChange={(event) => updateRule(rule.id, { tokenEnv: event.target.value })}
                />
              ) : null}

              {usesBasic ? (
                <FieldGrid>
                  <Input
                    label={t('config_management.visual.sections.system.store_auth_username_env')}
                    value={rule.usernameEnv}
                    disabled={disabled}
                    onChange={(event) => updateRule(rule.id, { usernameEnv: event.target.value })}
                  />
                  <Input
                    label={t('config_management.visual.sections.system.store_auth_password_env')}
                    value={rule.passwordEnv}
                    disabled={disabled}
                    onChange={(event) => updateRule(rule.id, { passwordEnv: event.target.value })}
                  />
                </FieldGrid>
              ) : null}

              {usesHeader ? (
                <FieldGrid>
                  <Input
                    label={t('config_management.visual.sections.system.store_auth_header_name')}
                    value={rule.headerName}
                    placeholder="X-Plugin-Token"
                    disabled={disabled}
                    onChange={(event) => updateRule(rule.id, { headerName: event.target.value })}
                  />
                  <Input
                    label={t(
                      'config_management.visual.sections.system.store_auth_header_value_env'
                    )}
                    value={rule.headerValueEnv}
                    disabled={disabled}
                    onChange={(event) =>
                      updateRule(rule.id, { headerValueEnv: event.target.value })
                    }
                  />
                </FieldGrid>
              ) : null}

              <SelectionCheckbox
                className="min-h-8 self-start pointer-coarse:min-h-10"
                label={t('config_management.visual.sections.system.store_auth_allow_insecure')}
                checked={rule.allowInsecure}
                disabled={disabled}
                onChange={(allowInsecure) => updateRule(rule.id, { allowInsecure })}
              />
            </FieldGroup>
          </Rule>
        );
      })}
      <AddButton onClick={addRule} disabled={disabled}>
        {t('config_management.visual.sections.system.store_auth_add')}
      </AddButton>
    </div>
  );
});
