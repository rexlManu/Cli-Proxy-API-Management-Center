import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { FieldError, FieldGroup } from '@/components/ayane/field';
import { Input as NumberInput } from '@/components/ayane/input';
import { InputGroupButton } from '@/components/ayane/input-group';
import { ToggleGroup, ToggleGroupItem } from '@/components/ayane/toggle-group';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { Modal } from '@/components/ui/Modal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { IconChevronDown } from '@/components/ui/icons';
import { ApiKeyStrengthMeter } from '@/features/config/components/blocks/ApiKeyStrengthMeter';
import type { KeyPolicy } from '@/services/api/clientKeys';
import type { ExternalProxy } from '@/services/api/externalProxies';
import { generateSecureApiKey } from '@/utils/apiKey';
import { maskApiKey } from '@/utils/format';
import { getErrorMessage } from '@/utils/helpers';
import { isValidApiKeyCharset } from '@/utils/validation';
import {
  draftFromPolicy,
  EXTERNAL_SCOPES,
  isExternalAccount,
  isValidLimit,
  policyFromDraft,
  type AccountDraft,
  type PolicyDraft,
} from '../model';
import { LimitFields } from './LimitFields';
import { ruleSummary } from './ruleSummary';

export interface KeyAccountOption {
  id: string;
  name: string;
  /** Provider key for the logo. Left out for accounts that no longer exist. */
  type?: string;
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

/** A titled part of the form, set apart by a hairline. */
function EditorSection({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 border-t border-line pt-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3 id={id} className="text-base">
            {title}
          </h3>
          {action}
        </div>
        <p className="text-xs text-pretty text-fg-3">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/** Name and facts of an account or proxy. */
function RowText({ name, lines }: { name: string; lines: string[] }) {
  return (
    <span className="flex min-w-0 flex-col wrap-anywhere">
      <span className="font-medium">{name}</span>
      {lines.filter(Boolean).map((line) => (
        <span key={line} className="text-xs text-fg-3 tabular-nums">
          {line}
        </span>
      ))}
    </span>
  );
}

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
    <label className="flex items-center gap-2 text-xs font-medium text-fg-2">
      {t('client_keys.weight')}
      <NumberInput
        type="number"
        min={0}
        max={100}
        step={1}
        placeholder="1"
        value={draft.accounts[id].weight}
        disabled={saving}
        aria-label={`${name}: ${t('client_keys.weight')}`}
        className="w-16 tabular-nums"
        onChange={(event) => updateAccount(id, { weight: event.target.value })}
      />
    </label>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={760}
      closeDisabled={saving}
      title={apiKey === null ? t('client_keys.add') : t('client_keys.edit')}
      description={apiKey === null ? undefined : maskApiKey(apiKey)}
      footer={
        <>
          {error ? (
            <FieldError className="min-w-0 flex-1 self-center wrap-anywhere max-sm:order-last">
              {error}
            </FieldError>
          ) : null}
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <FieldGroup>
          <Input
            label={t('client_keys.label')}
            placeholder={t('config_management.visual.api_keys.name_placeholder')}
            value={draft.label}
            maxLength={100}
            autoFocus
            disabled={saving}
            onChange={(event) => setDraft({ ...draft, label: event.target.value })}
          />

          {apiKey === null ? (
            <div className="flex flex-col gap-2">
              <Input
                label={t('config_management.visual.api_keys.input_label')}
                value={keyValue}
                autoComplete="off"
                spellCheck={false}
                disabled={saving}
                onChange={(event) => setKeyValue(event.target.value)}
                rightElement={
                  <InputGroupButton
                    disabled={saving}
                    onClick={() => setKeyValue(generateSecureApiKey())}
                  >
                    {t('config_management.visual.api_keys.generate')}
                  </InputGroupButton>
                }
              />
              <ApiKeyStrengthMeter value={keyValue} />
            </div>
          ) : null}
        </FieldGroup>

        <EditorSection title={t('client_keys.limits')} hint={t('client_keys.limits_hint')}>
          <LimitFields
            explain
            groupLabel={t('client_keys.limits')}
            values={draft.limits}
            disabled={saving}
            onChange={(field, value) =>
              setDraft({ ...draft, limits: { ...draft.limits, [field]: value } })
            }
          />
        </EditorSection>

        <EditorSection
          title={t('client_keys.accounts')}
          hint={t('client_keys.accounts_hint')}
          action={
            <ToggleSwitch
              checked={draft.restrict}
              disabled={saving}
              label={t('client_keys.restrict')}
              labelPosition="left"
              onChange={(restrict) => setDraft({ ...draft, restrict })}
            />
          }
        >
          {!draft.restrict ? (
            <Button
              variant="secondary"
              aria-expanded={listOpen}
              className="self-start"
              onClick={() => setListOpen((open) => !open)}
            >
              {t('client_keys.rules_per_account')}
              <IconChevronDown className={listOpen ? 'rotate-180' : undefined} />
            </Button>
          ) : null}
          {showList ? (
            <ul className="flex flex-col divide-y divide-line ay-row">
              {options.map((account) => {
                const values = draft.accounts[account.id];
                if (!values) return null;
                const usable = !draft.restrict || values.selected;
                const expanded = usable && openRules.has(account.id);
                const title = (
                  <span
                    className={cn(
                      'flex min-w-0 items-center gap-2.5',
                      usable ? 'text-fg-1' : 'text-fg-3'
                    )}
                  >
                    {account.type ? (
                      <ProviderLogo provider={account.type} />
                    ) : (
                      <span className="size-5 shrink-0" />
                    )}
                    <RowText
                      name={account.name}
                      lines={[
                        [
                          account.provider,
                          account.disabled && known.has(account.id)
                            ? t('client_keys.disabled')
                            : '',
                          account.usage,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                        usable ? ruleSummary(t, rulesOf(values)) : '',
                      ]}
                    />
                  </span>
                );
                return (
                  <li key={account.id}>
                    <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
                      {draft.restrict ? (
                        <SelectionCheckbox
                          checked={values.selected}
                          disabled={saving}
                          ariaLabel={account.name}
                          label={title}
                          className="flex-1 pointer-coarse:min-h-10"
                          onChange={(selected) => updateAccount(account.id, { selected })}
                        />
                      ) : (
                        title
                      )}
                      {usable ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={expanded}
                          aria-label={`${account.name}: ${t('client_keys.rules')}`}
                          onClick={() => toggleRules(account.id)}
                        >
                          {t('client_keys.rules')}
                          <IconChevronDown className={expanded ? 'rotate-180' : undefined} />
                        </Button>
                      ) : null}
                    </div>
                    {expanded ? (
                      <div className="flex flex-col items-start gap-4 border-t border-line p-3 *:w-full">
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
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </EditorSection>

        {externals.length > 0 ? (
          <EditorSection title={t('nav.external_proxies')} hint={t('client_keys.external_hint')}>
            <ul className="flex flex-col divide-y divide-line ay-row">
              {externals.map((proxy) => {
                const { selected, scopes } = draft.accounts[proxy.id];
                return (
                  <li
                    key={proxy.id}
                    className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2"
                  >
                    <SelectionCheckbox
                      checked={selected}
                      disabled={saving}
                      ariaLabel={proxy.name}
                      className="flex-1 basis-48 pointer-coarse:min-h-10"
                      label={
                        <span className={selected ? 'text-fg-1' : 'text-fg-3'}>
                          <RowText name={proxy.name} lines={[proxy.detail]} />
                        </span>
                      }
                      onChange={(next) => updateAccount(proxy.id, { selected: next })}
                    />
                    {selected ? (
                      <span className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
                        <ToggleGroup
                          multiple
                          variant="default"
                          value={scopes}
                          disabled={saving}
                          aria-label={`${proxy.name}: ${t('client_keys.external_scope')}`}
                          onValueChange={(next) => {
                            // Without any part the proxy is off, and ticking it again starts with all.
                            updateAccount(
                              proxy.id,
                              next.length > 0
                                ? {
                                    scopes: EXTERNAL_SCOPES.filter((value) => next.includes(value)),
                                  }
                                : { selected: false, scopes: [...EXTERNAL_SCOPES] }
                            );
                          }}
                        >
                          {EXTERNAL_SCOPES.map((value) => (
                            <ToggleGroupItem key={value} value={value}>
                              {t(`client_keys.external_scope_${value}`)}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                        {weightField(proxy.id, proxy.name)}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </EditorSection>
        ) : null}
      </div>
    </Modal>
  );
}
