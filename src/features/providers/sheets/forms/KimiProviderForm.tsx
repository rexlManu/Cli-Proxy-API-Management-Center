import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IconChevronDown,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconX,
} from '@/components/ui/icons';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Select } from '@/components/ui/Select';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { hasDisableAllModelsRule } from '@/components/providers/utils';
import type { ModelAlias } from '@/types';
import { maskApiKey } from '@/utils/format';
import { MAX_CREDENTIAL_WEIGHT } from '@/utils/credentialWeight';
import { syncDiscoveredModels } from '../../discoverySelection';
import {
  getKimiProtocolUrls,
  KIMI_ENDPOINTS,
  KIMI_PROTOCOLS,
  resolveKimiBaseUrl,
} from '../../kimi';
import { kimiConflictMessage } from '../../kimiBundle';
import { removeModelAt } from '../../modelEntries';
import { readModelOptions, validateModelOptions } from '../../modelOptions';
import { isPartialMutationError } from '../../partialMutation';
import { pickProviderBehavior } from '../../providerBehavior';
import { readRuntimePolicy, validateRuntimePolicy } from '../../runtimePolicy';
import type {
  KimiKeyInput,
  KimiProtocol,
  KimiRaw,
  ModelEntryInput,
  ProviderBrand,
  ProviderEntryFormInput,
  ProviderResource,
} from '../../types';
import { FormDisclosure } from './FormSection';
import { ModelDiscoveryPanel } from './ModelDiscoveryPanel';
import { ModelEntriesEditor } from './ModelEntriesEditor';
import { ProviderBehaviorEditor } from './ProviderBehaviorEditor';
import { RuntimePolicyEditor } from './RuntimePolicyEditor';
import { useModelDiscovery } from './useModelDiscovery';
import styles from './sharedForm.module.scss';

const NO_CONFLICTS: KimiProtocol[] = [];
const NO_HEADERS: Array<{ key: string; value: string }> = [];

const brandOf = (protocol: KimiProtocol): ProviderBrand =>
  protocol === 'openai' ? 'openaiCompatibility' : protocol;

const emptyModel = (): ModelEntryInput => ({ name: '', alias: '' });

const emptyKey = (protocol: KimiProtocol): KimiKeyInput => ({
  protocol,
  apiKey: '',
  existingApiKey: '',
  baseUrl: KIMI_ENDPOINTS[0].baseUrl,
  proxyUrl: '',
  prefix: '',
  disabled: false,
  runtimePolicy: readRuntimePolicy(),
  models: [emptyModel()],
});

const modelsFromConfig = (models: ModelAlias[] | undefined): ModelEntryInput[] =>
  models?.length
    ? models.map((model) => ({
        sourceIndex: model.sourceIndex,
        name: model.name ?? '',
        alias: model.alias ?? '',
        priority: model.priority,
        image: model.image === true,
        thinkingJson: model.thinking ? JSON.stringify(model.thinking, null, 2) : '',
        ...readModelOptions(model),
      }))
    : [emptyModel()];

function keyFromRaw(raw: KimiRaw, protocol: KimiProtocol): KimiKeyInput | null {
  const config = raw[protocol][0]?.config;
  if (!config) return null;
  const common = {
    ...emptyKey(protocol),
    baseUrl: resolveKimiBaseUrl(config.baseUrl),
    prefix: config.prefix ?? '',
    disableCooling: config.disableCooling,
    runtimePolicy: readRuntimePolicy(config),
    ...pickProviderBehavior(config, brandOf(protocol)),
    priority: config.priority,
    models: modelsFromConfig(config.models),
  };
  if ('apiKeyEntries' in config) {
    const entry = config.apiKeyEntries[0];
    return {
      ...common,
      existingApiKey: entry?.apiKey ?? '',
      proxyUrl: entry?.proxyUrl ?? '',
      weight: entry?.weight,
      disabled: config.disabled === true,
    };
  }
  return {
    ...common,
    existingApiKey: config.apiKey ?? '',
    proxyUrl: config.proxyUrl ?? '',
    weight: config.weight,
    disabled: hasDisableAllModelsRule(config.excludedModels),
  };
}

interface KimiKeyCardProps {
  entry: KimiKeyInput;
  id: string;
  /** Protocols this key can switch to, including its own. */
  protocols: KimiProtocol[];
  canRemove: boolean;
  mutating: boolean;
  onChange: (entry: KimiKeyInput) => void;
  onRemove: () => void;
}

function KimiKeyCard({
  entry,
  id,
  protocols,
  canRemove,
  mutating,
  onChange,
  onRemove,
}: KimiKeyCardProps) {
  const { t } = useTranslation();
  const [showApiKey, setShowApiKey] = useState(false);
  const [expanded, setExpanded] = useState(() => !entry.existingApiKey?.trim());
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const endpointUrl = getKimiProtocolUrls(entry.baseUrl)[entry.protocol];
  const protocolLabel = t(`providersPage.kimi.protocols.${entry.protocol}`);
  const savedKey = entry.apiKey.trim() || entry.existingApiKey?.trim() || '';
  const models = entry.models.length ? entry.models : [emptyModel()];
  const modelNames = new Set(models.map((model) => model.name.trim()).filter(Boolean));

  const openaiEntries = useMemo(
    () => [
      { apiKey: entry.apiKey, existingApiKey: entry.existingApiKey, proxyUrl: entry.proxyUrl },
    ],
    [entry.apiKey, entry.existingApiKey, entry.proxyUrl]
  );
  const discovery = useModelDiscovery({
    brand: brandOf(entry.protocol),
    baseUrl: endpointUrl,
    proxyUrl: entry.proxyUrl,
    formHeaders: NO_HEADERS,
    apiKey: entry.apiKey,
    fallbackApiKey: entry.existingApiKey,
    apiKeyEntries: entry.protocol === 'openai' ? openaiEntries : undefined,
  });

  const update = (patch: Partial<KimiKeyInput>) => onChange({ ...entry, ...patch });
  const apiKeyToggleLabel = t(
    showApiKey ? 'providersPage.form.hideApiKey' : 'providersPage.form.showApiKey'
  );
  const numberField = (field: 'priority' | 'weight') => ({
    id: `${id}-${field}`,
    type: 'number',
    className: styles.input,
    value: entry[field] ?? '',
    disabled: mutating,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      update({ [field]: event.target.value === '' ? undefined : Number(event.target.value) }),
  });

  return (
    <div className={styles.entryCard}>
      <div className={styles.entryCardHeader}>
        <button
          type="button"
          className={styles.entryCardToggle}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <span>{protocolLabel}</span>
          <span className={styles.entrySummary}>
            <span className={styles.entrySummaryKey}>
              {savedKey ? maskApiKey(savedKey) : t('providersPage.status.notConfigured')}
            </span>
          </span>
          <IconChevronDown
            className={`${styles.entryCardChevron} ${expanded ? styles.entryCardChevronOpen : ''}`}
            size={15}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          className={styles.removeBtn}
          onClick={onRemove}
          disabled={mutating || !canRemove}
          aria-label={`${t('providersPage.actions.delete')} ${protocolLabel}`}
          title={t('providersPage.actions.delete')}
        >
          <IconX size={14} />
        </button>
      </div>

      {expanded ? (
        <div className={styles.entryCardBody}>
          <div className={styles.enabledRow}>
            <ToggleSwitch
              checked={!entry.disabled}
              disabled={mutating}
              label={t('providersPage.form.enabled')}
              onChange={(enabled) => update({ disabled: !enabled })}
            />
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-protocol`}>
                {t('providersPage.kimi.protocol')}
              </label>
              <Select
                id={`${id}-protocol`}
                value={entry.protocol}
                options={protocols.map((protocol) => ({
                  value: protocol,
                  label: t(`providersPage.kimi.protocols.${protocol}`),
                }))}
                onChange={(value) =>
                  update({ protocol: value as KimiProtocol, models: [emptyModel()] })
                }
                disabled={mutating}
                ariaLabel={t('providersPage.kimi.protocol')}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-endpoint`}>
                {t('providersPage.form.baseUrl')}
              </label>
              <Select
                id={`${id}-endpoint`}
                value={resolveKimiBaseUrl(entry.baseUrl)}
                options={KIMI_ENDPOINTS.map((endpoint) => ({
                  value: endpoint.baseUrl,
                  label: `${t(`providersPage.kimi.endpoints.${endpoint.id}`)} · ${
                    new URL(endpoint.baseUrl).host
                  }`,
                }))}
                onChange={(baseUrl) => update({ baseUrl })}
                disabled={mutating}
                ariaLabel={t('providersPage.form.baseUrl')}
                ariaDescribedBy={`${id}-endpoint-url`}
              />
              <span id={`${id}-endpoint-url`} className={styles.fieldNote}>
                {endpointUrl}
              </span>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-api-key`}>
              {t('providersPage.form.apiKey')}
            </label>
            <div className={styles.passwordField}>
              <input
                id={`${id}-api-key`}
                className={`${styles.input} ${styles.passwordInput}`}
                type={showApiKey ? 'text' : 'password'}
                value={entry.apiKey}
                onChange={(event) => update({ apiKey: event.target.value })}
                autoComplete="new-password"
                data-1p-ignore="true"
                data-lpignore="true"
                data-bwignore="true"
                placeholder={t(
                  entry.existingApiKey
                    ? 'providersPage.form.apiKeyEditPlaceholder'
                    : 'providersPage.form.apiKeyCreatePlaceholder'
                )}
                disabled={mutating}
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowApiKey((value) => !value)}
                disabled={mutating}
                aria-label={apiKeyToggleLabel}
                title={apiKeyToggleLabel}
              >
                {showApiKey ? <IconEyeOff size={15} /> : <IconEye size={15} />}
              </button>
            </div>
          </div>

          <div className={styles.disclosureGroup}>
            <FormDisclosure
              label={t('providersPage.form.modelsSection')}
              count={modelNames.size || undefined}
            >
              <div className={styles.entriesList}>
                <div className={styles.entriesToolbar}>
                  <button
                    type="button"
                    className={styles.connectivityBtn}
                    onClick={() => {
                      setDiscoveryOpen(true);
                      if (!discovery.loading && !discovery.hasFetched) void discovery.fetch();
                    }}
                    disabled={mutating}
                  >
                    <IconDownload size={13} />
                    <span>{t('providersPage.discovery.openButton')}</span>
                  </button>
                </div>
                {discoveryOpen ? (
                  <ModelDiscoveryPanel
                    loading={discovery.loading}
                    error={discovery.error}
                    models={discovery.models}
                    hasFetched={discovery.hasFetched}
                    existingNames={modelNames}
                    mutating={mutating}
                    onApply={(picked, catalog) =>
                      update({ models: syncDiscoveredModels(models, picked, catalog) })
                    }
                    onReload={() => void discovery.fetch()}
                    onClose={() => setDiscoveryOpen(false)}
                  />
                ) : null}
                <ModelEntriesEditor
                  providerBrand={brandOf(entry.protocol)}
                  models={models}
                  supportsImage={entry.protocol === 'openai'}
                  supportsThinking
                  mutating={mutating}
                  removeDisabled={false}
                  onUpdate={(index, patch) =>
                    update({
                      models: models.map((item, i) => (i === index ? { ...item, ...patch } : item)),
                    })
                  }
                  onAdd={() => update({ models: [...models, emptyModel()] })}
                  onRemove={(index) => update({ models: removeModelAt(models, index) })}
                />
              </div>
            </FormDisclosure>

            <FormDisclosure label={t('providersPage.form.sections.routing')}>
              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={`${id}-prefix`}>
                    {t('providersPage.form.prefix')}
                  </label>
                  <input
                    id={`${id}-prefix`}
                    className={styles.input}
                    value={entry.prefix}
                    onChange={(event) => update({ prefix: event.target.value })}
                    disabled={mutating}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={`${id}-priority`}>
                    {t('providersPage.form.priority')}
                  </label>
                  <input {...numberField('priority')} />
                </div>
              </div>
              <div className={styles.field}>
                <FieldLabel
                  className={styles.labelLine}
                  labelClassName={styles.label}
                  htmlFor={`${id}-weight`}
                  label={t('providersPage.form.weight')}
                  hint={t('providersPage.form.weightHint')}
                  hintId={`${id}-weight-hint`}
                />
                <input
                  {...numberField('weight')}
                  aria-describedby={`${id}-weight-hint`}
                  step="1"
                  max={MAX_CREDENTIAL_WEIGHT}
                  placeholder="1"
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor={`${id}-proxy`}>
                  {t('providersPage.form.proxyUrl')}
                </label>
                <input
                  id={`${id}-proxy`}
                  className={styles.input}
                  value={entry.proxyUrl}
                  onChange={(event) => update({ proxyUrl: event.target.value })}
                  placeholder="http://127.0.0.1:7890"
                  disabled={mutating}
                />
              </div>
            </FormDisclosure>

            <ProviderBehaviorEditor
              brand={brandOf(entry.protocol)}
              value={entry}
              onChange={update}
              disabled={mutating}
            />
            <RuntimePolicyEditor
              value={entry.runtimePolicy ?? readRuntimePolicy()}
              onChange={(runtimePolicy) => update({ runtimePolicy })}
              disabled={mutating}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface KimiProviderFormProps {
  /** Protocols whose config entries belong to several groups and are edited there. */
  ambiguousProtocols?: KimiProtocol[];
  resource: ProviderResource | null;
  mode: 'create' | 'edit';
  mutating: boolean;
  formId: string;
  onSubmit: (input: ProviderEntryFormInput) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
}

/** Kimi answers several protocols, so one form keeps one key per protocol. */
export function KimiProviderForm({
  ambiguousProtocols = NO_CONFLICTS,
  resource,
  mode,
  mutating,
  formId,
  onSubmit,
  onDirtyChange,
}: KimiProviderFormProps) {
  const { t } = useTranslation();
  const available = KIMI_PROTOCOLS.filter((protocol) => !ambiguousProtocols.includes(protocol));
  const [initial] = useState<KimiKeyInput[]>(() => {
    const raw = mode === 'edit' && resource ? (resource.raw as KimiRaw) : null;
    const saved = raw ? KIMI_PROTOCOLS.flatMap((protocol) => keyFromRaw(raw, protocol) ?? []) : [];
    return saved.length ? saved : [emptyKey(available[0] ?? KIMI_PROTOCOLS[0])];
  });
  // Rows keep their identity, so switching the protocol does not fold the card.
  const [rows, setRows] = useState(() => initial.map((entry, id) => ({ id, entry })));
  const nextId = useRef(rows.length);
  const entries = rows.map((row) => row.entry);
  const [error, setError] = useState<string | null>(null);
  const unused = available.filter((protocol) =>
    entries.every((entry) => entry.protocol !== protocol)
  );

  const dirty = JSON.stringify(entries) !== JSON.stringify(initial);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const conflictWarning = ambiguousProtocols.length
    ? kimiConflictMessage(t, ambiguousProtocols)
    : null;

  const validate = (): string | null => {
    if (entries.some(({ protocol }) => ambiguousProtocols.includes(protocol))) {
      return conflictWarning;
    }
    // Saving an existing Kimi entry without any key removes it.
    if (!entries.length && mode === 'create') return t('providersPage.connectivity.apiKeyRequired');
    for (const entry of entries) {
      if (!entry.apiKey.trim() && !entry.existingApiKey?.trim()) {
        return t('providersPage.connectivity.apiKeyRequired');
      }
      const issue =
        validateModelOptions(entry.models) ??
        (entry.runtimePolicy ? validateRuntimePolicy(entry.runtimePolicy) : null);
      if (issue) return t(issue);
      if (entry.weight !== undefined && !Number.isSafeInteger(entry.weight)) {
        return t('providersPage.form.validation.weightInteger');
      }
      if (entry.weight !== undefined && entry.weight > MAX_CREDENTIAL_WEIGHT) {
        return t('providersPage.form.validation.weightMax', { max: MAX_CREDENTIAL_WEIGHT });
      }
    }
    return null;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const issue = validate();
    setError(issue);
    if (issue) return;
    try {
      await onSubmit({
        apiKey: '',
        name: '',
        baseUrl: '',
        proxyUrl: '',
        prefix: '',
        disabled: false,
        models: [],
        headers: [],
        excludedModelsText: '',
        kimiKeys: entries,
      });
    } catch (cause: unknown) {
      setError(
        isPartialMutationError(cause)
          ? t('providersPage.kimi.partialMutationWarning')
          : cause instanceof Error
            ? cause.message
            : String(cause)
      );
    }
  };

  if (!available.length) {
    return (
      <form id={formId} className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.errorBox} role="alert">
          {conflictWarning}
        </div>
      </form>
    );
  }

  return (
    <form id={formId} className={styles.form} onSubmit={handleSubmit} noValidate>
      {conflictWarning && (
        <div className={styles.errorBox} role="note">
          {conflictWarning}
        </div>
      )}
      <div className={styles.entriesList}>
        {rows.map(({ id, entry }) => (
          <KimiKeyCard
            key={id}
            id={`${formId}-key-${id}`}
            entry={entry}
            protocols={KIMI_PROTOCOLS.filter(
              (protocol) => protocol === entry.protocol || unused.includes(protocol)
            )}
            canRemove={mode === 'edit' || entries.length > 1}
            mutating={mutating}
            onChange={(next) =>
              setRows((current) =>
                current.map((row) => (row.id === id ? { ...row, entry: next } : row))
              )
            }
            onRemove={() => setRows((current) => current.filter((row) => row.id !== id))}
          />
        ))}
        {unused.length > 0 && (
          <button
            type="button"
            className={styles.addBtn}
            disabled={mutating}
            onClick={() => {
              const row = { id: nextId.current++, entry: emptyKey(unused[0]) };
              setRows((current) => [...current, row]);
            }}
          >
            <IconPlus size={13} />
            <span>{t('providersPage.form.addApiKeyEntry')}</span>
          </button>
        )}
      </div>
      {error ? (
        <div className={styles.errorBox} role="alert">
          {error}
        </div>
      ) : null}
    </form>
  );
}
