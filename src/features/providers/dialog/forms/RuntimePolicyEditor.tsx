import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ayane/input';
import type { RuntimePolicyDraft } from '../../runtimePolicy';
import { ErrorRulesEditor } from './ErrorRulesEditor';
import { FormField } from './FormField';
import { FormDisclosure } from './FormSection';

export interface RuntimePolicyEditorProps {
  value: RuntimePolicyDraft;
  onChange: (value: RuntimePolicyDraft) => void;
  disabled: boolean;
  supportsErrors?: boolean;
}

export function RuntimePolicyEditor({
  value,
  onChange,
  disabled,
  supportsErrors = true,
}: RuntimePolicyEditorProps) {
  const { t } = useTranslation();
  const id = useId();
  const key = 'providersPage.runtimePolicy';

  return (
    <FormDisclosure label={t(`${key}.title`)}>
      {/* The section's inherit/override explanation rides on its first field: an InfoTip
              cannot sit in the Collapsible summary (a button inside a button). */}
      <FormField label={t(`${key}.cooling`)} id={`${id}-cooling`} hint={t(`${key}.description`)}>
        <Select
          id={`${id}-cooling`}
          ariaLabel={t(`${key}.cooling`)}
          ariaDescribedBy={`${id}-cooling-hint`}
          value={value.cooling}
          disabled={disabled}
          options={[
            { value: 'inherit', label: t(`${key}.inherit`) },
            { value: 'enabled', label: t(`${key}.coolingEnabled`) },
            { value: 'disabled', label: t(`${key}.coolingDisabled`) },
          ]}
          onChange={(cooling) =>
            onChange({ ...value, cooling: cooling as RuntimePolicyDraft['cooling'] })
          }
        />
      </FormField>
      <FormField label={t(`${key}.retry`)} id={`${id}-retry`} hint={t(`${key}.retryHint`)}>
        <Input
          id={`${id}-retry`}
          type="text"
          value={value.retry}
          disabled={disabled}
          placeholder={t(`${key}.inherit`)}
          aria-describedby={`${id}-retry-hint`}
          onChange={(event) => onChange({ ...value, retry: event.target.value })}
        />
      </FormField>
      {supportsErrors && (
        <>
          <FormField
            label={t(`${key}.errorsMode`)}
            id={`${id}-errors-mode`}
            hint={
              <>
                {/* The space keeps the two sentences apart in the accessible description. */}
                {t(`${key}.errorsHint`)} <br />
                {t('providersPage.errorRules.hint')}
              </>
            }
          >
            <Select
              id={`${id}-errors-mode`}
              ariaLabel={t(`${key}.errorsMode`)}
              value={value.errorsMode}
              disabled={disabled}
              ariaDescribedBy={`${id}-errors-hint`}
              options={[
                { value: 'inherit', label: t(`${key}.inherit`) },
                { value: 'override', label: t(`${key}.override`) },
              ]}
              onChange={(errorsMode) =>
                onChange({ ...value, errorsMode: errorsMode as RuntimePolicyDraft['errorsMode'] })
              }
            />
          </FormField>
          {value.errorsMode === 'override' && (
            <ErrorRulesEditor
              rules={value.errorRules}
              onChange={(errorRules) => onChange({ ...value, errorRules })}
              disabled={disabled}
              showOrderHint={false}
            />
          )}
        </>
      )}
    </FormDisclosure>
  );
}
