import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { Sheet } from '@/components/ui/Sheet';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { ApiKeyStrengthMeter } from '@/features/config/components/blocks/ApiKeyStrengthMeter';
import type { KeyPolicy } from '@/services/api/clientKeys';
import { generateSecureApiKey } from '@/utils/apiKey';
import { getErrorMessage } from '@/utils/helpers';
import { isValidApiKeyCharset } from '@/utils/validation';
import {
  draftFromPolicy,
  LIMIT_FIELDS,
  policyFromDraft,
  type AccountDraft,
  type PolicyDraft,
} from '../model';
import { LimitFields } from './LimitFields';
import styles from '../ApiKeysPage.module.scss';

export interface KeyAccountOption {
  id: string;
  name: string;
  provider: string;
  disabled: boolean;
  /** Current usage, such as "5h 40% · weekly 12%". Empty when unknown. */
  usage: string;
}

interface KeyEditorProps {
  open: boolean;
  /** Null creates a new key. */
  apiKey: string | null;
  policy: KeyPolicy | null;
  name: string;
  existingKeys: string[];
  accounts: KeyAccountOption[];
  onClose: () => void;
  onSave: (apiKey: string, policy: KeyPolicy) => Promise<void>;
}

const hasRules = (account: AccountDraft) =>
  account.weight.trim() !== '' || LIMIT_FIELDS.some((field) => account.limits[field].trim() !== '');

/** Mount with a new key per opening, so the draft always starts from the stored policy. */
export function KeyEditor({
  open,
  apiKey,
  policy,
  name,
  existingKeys,
  accounts,
  onClose,
  onSave,
}: KeyEditorProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<PolicyDraft>(() => ({
    ...draftFromPolicy(
      policy,
      accounts.map((account) => account.id)
    ),
    label: name,
  }));
  const [keyValue, setKeyValue] = useState(() => apiKey ?? generateSecureApiKey());
  const [openLimits, setOpenLimits] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateAccount = (id: string, patch: Partial<AccountDraft>) =>
    setDraft((current) => ({
      ...current,
      accounts: { ...current.accounts, [id]: { ...current.accounts[id], ...patch } },
    }));

  const toggleLimits = (id: string) =>
    setOpenLimits((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const handleSave = async () => {
    const value = keyValue.trim();
    if (apiKey === null) {
      if (!value) return setError(t('config_management.visual.api_keys.error_empty'));
      if (!isValidApiKeyCharset(value)) {
        return setError(t('config_management.visual.api_keys.error_invalid'));
      }
      if (existingKeys.includes(value)) return setError(t('client_keys.error_duplicate'));
    }
    const next = policyFromDraft(draft);
    if (typeof next === 'string') return setError(t(`client_keys.error_${next}`));
    setError('');
    setSaving(true);
    try {
      await onSave(value, next);
      onClose();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause, t('client_keys.error_save')));
    } finally {
      setSaving(false);
    }
  };

  const known = new Set(accounts.map((account) => account.id));
  const options = [
    ...accounts,
    // Rules of deleted accounts stay visible, so they can be removed on purpose.
    ...Object.keys(draft.accounts)
      .filter((id) => !known.has(id))
      .map((id): KeyAccountOption => ({
        id,
        name: id,
        provider: t('client_keys.account_missing'),
        disabled: true,
        usage: '',
      })),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      closeDisabled={saving}
      title={apiKey === null ? t('client_keys.add') : t('client_keys.edit')}
      footer={
        <div className={styles.editorFooter}>
          {error && (
            <div className={styles.editorError} role="alert">
              {error}
            </div>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className={styles.editor}>
        <Input
          label={t('client_keys.label')}
          placeholder={t('config_management.visual.api_keys.name_placeholder')}
          value={draft.label}
          maxLength={100}
          disabled={saving}
          onChange={(event) => setDraft({ ...draft, label: event.target.value })}
        />

        {apiKey === null && (
          <div>
            <div className={styles.newKeyRow}>
              <Input
                label={t('config_management.visual.api_keys.input_label')}
                value={keyValue}
                autoComplete="off"
                spellCheck={false}
                disabled={saving}
                onChange={(event) => setKeyValue(event.target.value)}
              />
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => setKeyValue(generateSecureApiKey())}
              >
                {t('config_management.visual.api_keys.generate')}
              </Button>
            </div>
            <ApiKeyStrengthMeter value={keyValue} />
          </div>
        )}

        <section className={styles.editorSection}>
          <h3>{t('client_keys.global_limits')}</h3>
          <p>{t('client_keys.global_limits_hint')}</p>
          <LimitFields
            groupLabel={t('client_keys.global_limits')}
            values={draft.limits}
            disabled={saving}
            onChange={(field, value) =>
              setDraft({ ...draft, limits: { ...draft.limits, [field]: value } })
            }
          />
        </section>

        <section className={styles.editorSection}>
          <div className={styles.sectionHead}>
            <h3>{t('client_keys.accounts')}</h3>
            <ToggleSwitch
              checked={draft.restrict}
              disabled={saving}
              label={t('client_keys.restrict')}
              labelPosition="left"
              onChange={(restrict) => setDraft({ ...draft, restrict })}
            />
          </div>
          <p>{t('client_keys.accounts_hint')}</p>
          <ul className={styles.accountList}>
            {options.map((account) => {
              const values = draft.accounts[account.id];
              if (!values) return null;
              const usable = !draft.restrict || values.selected;
              const expanded = usable && openLimits.has(account.id);
              const title = (
                <span className={styles.accountName}>
                  <span>{account.name}</span>
                  <small>
                    {[
                      account.provider,
                      account.disabled && known.has(account.id) ? t('client_keys.disabled') : '',
                      account.usage,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              );
              return (
                <li key={account.id} className={usable ? undefined : styles.accountOff}>
                  <div className={styles.accountRow}>
                    {draft.restrict ? (
                      <SelectionCheckbox
                        checked={values.selected}
                        disabled={saving}
                        ariaLabel={account.name}
                        label={title}
                        onChange={(selected) => updateAccount(account.id, { selected })}
                      />
                    ) : (
                      title
                    )}
                    {usable && (
                      <span className={styles.accountControls}>
                        <label className={styles.weightField}>
                          {t('client_keys.weight')}
                          <input
                            className="input"
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            placeholder="1"
                            value={values.weight}
                            disabled={saving}
                            aria-label={`${account.name}: ${t('client_keys.weight')}`}
                            onChange={(event) =>
                              updateAccount(account.id, { weight: event.target.value })
                            }
                          />
                        </label>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={expanded}
                          onClick={() => toggleLimits(account.id)}
                        >
                          {t('client_keys.limits')}
                          {hasRules({ ...values, weight: '' }) && (
                            <span className={styles.dot} aria-hidden="true" />
                          )}
                        </Button>
                      </span>
                    )}
                  </div>
                  {expanded && (
                    <LimitFields
                      groupLabel={account.name}
                      values={values.limits}
                      disabled={saving}
                      onChange={(field, value) =>
                        updateAccount(account.id, { limits: { ...values.limits, [field]: value } })
                      }
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Sheet>
  );
}
