import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { Sheet } from '@/components/ui/Sheet';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { IconChevronDown } from '@/components/ui/icons';
import { ApiKeyStrengthMeter } from '@/features/config/components/blocks/ApiKeyStrengthMeter';
import type { KeyPolicy } from '@/services/api/clientKeys';
import type { ExternalProxy } from '@/services/api/externalProxies';
import { generateSecureApiKey } from '@/utils/apiKey';
import { getErrorMessage } from '@/utils/helpers';
import { isValidApiKeyCharset } from '@/utils/validation';
import {
  draftFromPolicy,
  EXTERNAL_SCOPES,
  isExternalAccount,
  isValidLimit,
  policyFromDraft,
  type AccountDraft,
  type ExternalScope,
  type PolicyDraft,
} from '../model';
import { LimitFields } from './LimitFields';
import { ruleSummary } from './ruleSummary';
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
  externalProxies: ExternalProxy[];
  onClose: () => void;
  onSave: (apiKey: string, policy: KeyPolicy) => Promise<void>;
}

const rulesOf = ({ weight, limits }: AccountDraft) => ({ weight, ...limits });
const hasInvalidLimit = ({ limits }: AccountDraft) =>
  Object.values(limits).some((value) => !isValidLimit(value));

/** Mount with a new key per opening, so the draft always starts from the stored policy. */
export function KeyEditor({
  open,
  apiKey,
  policy,
  name,
  existingKeys,
  accounts,
  externalProxies,
  onClose,
  onSave,
}: KeyEditorProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<PolicyDraft>(() => ({
    ...draftFromPolicy(policy, [
      ...accounts.map((account) => account.id),
      ...externalProxies.map((proxy) => proxy.account),
    ]),
    label: name,
  }));
  const [keyValue, setKeyValue] = useState(() => apiKey ?? generateSecureApiKey());
  const [openRules, setOpenRules] = useState<ReadonlySet<string>>(() => new Set());
  // Without a restriction the account list only holds rare extra rules, so it starts folded.
  const [listOpen, setListOpen] = useState(() =>
    accounts.some(({ id }) => ruleSummary(t, rulesOf(draft.accounts[id])) !== '')
  );
  const showList = draft.restrict || listOpen;
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateAccount = (id: string, patch: Partial<AccountDraft>) =>
    setDraft((current) => ({
      ...current,
      accounts: { ...current.accounts, [id]: { ...current.accounts[id], ...patch } },
    }));

  const toggleRules = (id: string) =>
    setOpenRules((current) => {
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
    if (typeof next === 'string') {
      const invalid = Object.keys(draft.accounts).filter((id) =>
        hasInvalidLimit(draft.accounts[id])
      );
      if (invalid.length > 0) {
        setListOpen(true);
        setOpenRules((current) => new Set([...current, ...invalid]));
      }
      return setError(t(`client_keys.error_${next}`));
    }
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
      .filter((id) => !known.has(id) && !isExternalAccount(id))
      .map((id): KeyAccountOption => ({
        id,
        name: id,
        provider: t('client_keys.account_missing'),
        disabled: true,
        usage: '',
      })),
  ];

  // Access to a deleted proxy stays visible too, so it can be removed on purpose.
  const externals = Object.keys(draft.accounts)
    .filter(isExternalAccount)
    .map((id) => {
      const proxy = externalProxies.find((candidate) => candidate.account === id);
      return {
        id,
        name: proxy?.name ?? id,
        detail: proxy
          ? [new URL(proxy.base_url).host, proxy.disabled ? t('client_keys.disabled') : '']
              .filter(Boolean)
              .join(' · ')
          : t('client_keys.account_missing'),
      };
    });

  const weightField = (id: string, name: string) => (
    <label className={styles.weightField}>
      {t('client_keys.weight')}
      <input
        className="input"
        type="number"
        min={0}
        max={100}
        step={1}
        placeholder="1"
        value={draft.accounts[id].weight}
        disabled={saving}
        aria-label={`${name}: ${t('client_keys.weight')}`}
        onChange={(event) => updateAccount(id, { weight: event.target.value })}
      />
    </label>
  );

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
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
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
          <h3>{t('client_keys.limits')}</h3>
          <p>{t('client_keys.limits_hint')}</p>
          <LimitFields
            explain
            groupLabel={t('client_keys.limits')}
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
          {!draft.restrict && (
            <button
              type="button"
              className={styles.listToggle}
              aria-expanded={listOpen}
              onClick={() => setListOpen((open) => !open)}
            >
              {t('client_keys.rules_per_account')}
              <IconChevronDown size={16} aria-hidden="true" />
            </button>
          )}
          {showList && (
            <>
              <p>{t('client_keys.accounts_hint')}</p>
              <ul className={styles.accountList}>
                {options.map((account) => {
                  const values = draft.accounts[account.id];
                  if (!values) return null;
                  const usable = !draft.restrict || values.selected;
                  const expanded = usable && openRules.has(account.id);
                  const title = (
                    <span className={styles.accountName}>
                      <span>{account.name}</span>
                      <small>
                        {[
                          account.provider,
                          account.disabled && known.has(account.id)
                            ? t('client_keys.disabled')
                            : '',
                          account.usage,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                      {usable && <small>{ruleSummary(t, rulesOf(values))}</small>}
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-expanded={expanded}
                            aria-label={`${account.name}: ${t('client_keys.rules')}`}
                            onClick={() => toggleRules(account.id)}
                          >
                            {t('client_keys.rules')}
                          </Button>
                        )}
                      </div>
                      {expanded && (
                        <div className={styles.accountRules}>
                          {weightField(account.id, account.name)}
                          <LimitFields
                            groupLabel={account.name}
                            values={values.limits}
                            disabled={saving}
                            onChange={(field, value) =>
                              updateAccount(account.id, {
                                limits: { ...values.limits, [field]: value },
                              })
                            }
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        {externals.length > 0 && (
          <section className={styles.editorSection}>
            <h3>{t('nav.external_proxies')}</h3>
            <p>{t('client_keys.external_hint')}</p>
            <ul className={styles.accountList}>
              {externals.map((proxy) => {
                const { selected, scope } = draft.accounts[proxy.id];
                return (
                  <li key={proxy.id} className={selected ? undefined : styles.accountOff}>
                    <div className={styles.accountRow}>
                      <SelectionCheckbox
                        checked={selected}
                        disabled={saving}
                        ariaLabel={proxy.name}
                        label={
                          <span className={styles.accountName}>
                            <span>{proxy.name}</span>
                            <small>{proxy.detail}</small>
                          </span>
                        }
                        onChange={(next) => updateAccount(proxy.id, { selected: next })}
                      />
                      {selected && (
                        <span className={styles.accountControls}>
                          <Select
                            size="sm"
                            value={scope}
                            disabled={saving}
                            ariaLabel={`${proxy.name}: ${t('client_keys.external_scope')}`}
                            options={EXTERNAL_SCOPES.map((value) => ({
                              value,
                              label: t(`client_keys.external_scope_${value}`),
                            }))}
                            onChange={(next) =>
                              updateAccount(proxy.id, { scope: next as ExternalScope })
                            }
                          />
                          {weightField(proxy.id, proxy.name)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
