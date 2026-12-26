import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { IconDownload, IconPlus, IconSlidersHorizontal, IconX } from '@/components/ui/icons';
import { Select } from '@/components/ui/Select';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import {
  DISABLE_ALL_RULE,
  ExcludedModelsPicker,
  formatExcludedRulesText,
  parseExcludedRulesText,
  type ExcludedModelsCatalogState,
} from '@/components/excludedModels';
import { hasDisableAllModelsRule } from '@/components/providers/utils';
import {
  LiteralReplacementEditor,
  PatternReplacementEditor,
} from '@/components/providers/SensitiveReplacementEditor';
import type { GeminiKeyConfig, OpenAIProviderConfig, ProviderKeyConfig } from '@/types';
import type { ModelInfo } from '@/utils/models';
import { PROVIDER_DESCRIPTORS } from '../../descriptors';
import { removeModelAt } from '../../modelEntries';
import { syncDiscoveredModels } from '../../discoverySelection';
import type {
  ApiKeyEntryInput,
  ModelEntryInput,
  NativeSection,
  ProviderBrand,
  ProviderEntryFormInput,
  ProviderResource,
} from '../../types';
import { useConnectivityTest, type ConnectivityErrorMessages } from './useConnectivityTest';
import { useModelDiscovery } from './useModelDiscovery';
import { ModelDiscoveryPanel } from './ModelDiscoveryPanel';
import { ConnectivityStatusIcon } from './ConnectivityStatusIcon';
import { ApiKeyEntriesEditor } from './ApiKeyEntriesEditor';
import { CheckboxField, SwitchList } from './CheckboxField';
import { ModelEntriesEditor } from './ModelEntriesEditor';
import { DisclosureGroup, FormDisclosure, FormSection } from './FormSection';
import { MAX_CREDENTIAL_WEIGHT } from '@/utils/credentialWeight';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { FieldDescription } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import { Textarea } from '@/components/ayane/textarea';
import { IconButton } from '@/components/providers/IconButton';
import { Button } from '@/components/ui/Button';
import { FormError } from './FormError';
import { FieldRow, FormField } from './FormField';
import { SecretInput } from './SecretInput';
import { readRuntimePolicy, validateRuntimePolicy } from '../../runtimePolicy';
import { readModelOptions, validateModelOptions } from '../../modelOptions';
import { validateConnectionPool } from '../../validateConnectionPool';
import { ConnectionPoolEditor, OptionalBooleanField } from './NativeKeyFields';
import { RuntimePolicyEditor } from './RuntimePolicyEditor';
import { ProviderBehaviorEditor } from './ProviderBehaviorEditor';
import { pickProviderBehavior } from '../../providerBehavior';

import type { MemberField, MemberMode } from '@/services/api/nativeProviderGroups';
import type { NativeProviderFamily } from '@/services/api/providers';
import {
  readMemberForm,
  setMemberMode,
  buildSharedSettings,
  buildSubmittedMember,
  memberDisabled,
  nativeSwitchesDirty,
  memberProbeSettings,
  readSharedForm,
  type NativeConnectionFormOutput,
} from '../../nativeConnectionForm';

const DISABLE_ALL_RULES = [DISABLE_ALL_RULE];

interface CommonFormProps {
  resource: ProviderResource | null;
  mode: 'create' | 'edit';
  mutating: boolean;
  formId: string;
  onDirtyChange?: (dirty: boolean) => void;
}
interface NativeFormProps extends CommonFormProps {
  brand: NativeProviderFamily;
  nativeSection?: NativeSection | null;
  onNativeSubmit: (draft: NativeConnectionFormOutput) => Promise<void>;
}
interface StandardFormProps extends CommonFormProps {
  brand: Exclude<ProviderBrand, NativeProviderFamily>;
  onSubmit: (input: ProviderEntryFormInput) => Promise<void>;
}
const emptyHeader = () => ({ key: '', value: '' });
const emptyModel = (): ModelEntryInput => ({ name: '', alias: '' });
const emptyApiKeyEntry = (): ApiKeyEntryInput => ({
  apiKey: '',
  proxyUrl: '',
  weight: undefined,
});
const META_API_BASE_URL = 'https://api.meta.ai/v1';
const XAI_API_BASE_URL = 'https://api.x.ai/v1';

const stripDisableAllRule = (list?: string[]): string[] =>
  (list ?? []).filter((s) => s.trim() !== '*');

const formatJsonObject = (value?: Record<string, unknown>): string => {
  if (!value || Object.keys(value).length === 0) return '';
  return JSON.stringify(value, null, 2);
};

const isClaudeLikeBrand = (brand: ProviderBrand): boolean => brand === 'claude';

function buildInitialForm(
  brand: ProviderBrand,
  resource: ProviderResource | null,
  mode: 'create' | 'edit'
): ProviderEntryFormInput {
  if (mode === 'create' || !resource) {
    return {
      apiKey: '',
      name: '',
      baseUrl: brand === 'meta' ? META_API_BASE_URL : brand === 'xai' ? XAI_API_BASE_URL : '',
      proxyUrl: '',
      prefix: '',
      disabled: false,
      disableCooling: undefined,
      runtimePolicy: readRuntimePolicy(),
      priority: undefined,
      weight: undefined,
      models: [emptyModel()],
      headers: [emptyHeader()],
      excludedModelsText: '',
      websockets: brand === 'codex' || brand === 'xai' ? false : undefined,
      cloak: isClaudeLikeBrand(brand)
        ? {
            mode: '',
            strictMode: false,
            sensitiveWordsText: '',
            sensitiveWordsReplace: {},
            sensitivePatternsReplace: [],
            cacheUserId: false,
          }
        : undefined,
      fingerprintProfile: isClaudeLikeBrand(brand) ? '' : undefined,
      testModel:
        brand === 'openaiCompatibility' ||
        brand === 'codex' ||
        brand === 'meta' ||
        brand === 'xai' ||
        isClaudeLikeBrand(brand) ||
        brand === 'gemini' ||
        brand === 'interactions'
          ? ''
          : undefined,
      apiKeyEntries: brand === 'openaiCompatibility' ? [emptyApiKeyEntry()] : undefined,
    };
  }

  const raw = resource.raw;
  if (brand === 'openaiCompatibility') {
    const cfg = raw as OpenAIProviderConfig;
    return {
      apiKey: '',
      name: cfg.name ?? '',
      baseUrl: cfg.baseUrl ?? '',
      proxyUrl: '',
      prefix: cfg.prefix ?? '',
      disabled: cfg.disabled === true,
      disableCooling: cfg.disableCooling,
      runtimePolicy: readRuntimePolicy(cfg),
      ...pickProviderBehavior(cfg, brand),
      priority: cfg.priority,
      models: cfg.models?.length
        ? cfg.models.map((m) => ({
            sourceIndex: m.sourceIndex,
            name: m.name,
            alias: m.alias ?? '',
            priority: m.priority,
            image: m.image === true,
            thinkingJson: formatJsonObject(m.thinking),
            ...readModelOptions(m),
          }))
        : [emptyModel()],
      headers: cfg.headers
        ? Object.entries(cfg.headers).map(([k, v]) => ({ key: k, value: String(v) }))
        : [emptyHeader()],
      excludedModelsText: '',
      testModel: '',
      apiKeyEntries: cfg.apiKeyEntries?.length
        ? cfg.apiKeyEntries.map((entry) => ({
            apiKey: '',
            existingApiKey: entry.apiKey,
            savedProxyUrl: entry.proxyUrl,
            sourceIndex: entry.sourceIndex,
            proxyUrl: entry.proxyUrl ?? '',
            weight: entry.weight,
            authIndex: entry.authIndex,
          }))
        : [emptyApiKeyEntry()],
    };
  }

  const cfg = raw as GeminiKeyConfig & ProviderKeyConfig;
  const disabled = hasDisableAllModelsRule(cfg.excludedModels);
  const excludedList = stripDisableAllRule(cfg.excludedModels);
  return {
    // Keep the API key blank in edit mode. Pre-filling the real key makes this
    // password field a browser-autofill target (the saved management key can
    // overwrite it) and defeats the "leave empty = keep unchanged" contract; an
    // empty field is preserved on save via buildProviderKeyConfig's existing fallback.
    apiKey: '',
    name: '',
    baseUrl: cfg.baseUrl ?? '',
    proxyUrl: cfg.proxyUrl ?? '',
    prefix: cfg.prefix ?? '',
    disabled,
    disableCooling: cfg.disableCooling,
    runtimePolicy: readRuntimePolicy(cfg),
    ...pickProviderBehavior(cfg, brand),
    priority: cfg.priority,
    weight: cfg.weight,
    connectionPool: cfg.connectionPool,
    nativeToolSearch: cfg.nativeToolSearch,
    interactions: cfg.interactions,
    openapi: cfg.openapi,
    openapiLocation: cfg.openapiLocation,
    models: cfg.models?.length
      ? cfg.models.map((m) => ({
          sourceIndex: m.sourceIndex,
          name: m.name,
          alias: m.alias ?? '',
          priority: m.priority,
          thinkingJson: formatJsonObject(m.thinking),
          ...readModelOptions(m),
        }))
      : [emptyModel()],
    headers: cfg.headers
      ? Object.entries(cfg.headers).map(([k, v]) => ({ key: k, value: String(v) }))
      : [emptyHeader()],
    excludedModelsText: excludedList.join('\n'),
    websockets:
      brand === 'codex' || brand === 'xai'
        ? (cfg as ProviderKeyConfig).websockets === true
        : undefined,
    cloak: isClaudeLikeBrand(brand)
      ? {
          mode: (cfg as ProviderKeyConfig).cloak?.mode ?? '',
          strictMode: (cfg as ProviderKeyConfig).cloak?.strictMode === true,
          sensitiveWordsText: (cfg as ProviderKeyConfig).cloak?.sensitiveWords?.join('\n') ?? '',
          sensitiveWordsReplace: cfg.cloak?.sensitiveWordsReplace ?? {},
          sensitivePatternsReplace: cfg.cloak?.sensitivePatternsReplace ?? [],
          cacheUserId: (cfg as ProviderKeyConfig).cloak?.cacheUserId === true,
        }
      : undefined,
    fingerprintProfile: isClaudeLikeBrand(brand)
      ? ((cfg as ProviderKeyConfig).fingerprintProfile ?? '')
      : undefined,
    testModel:
      brand === 'codex' ||
      brand === 'meta' ||
      brand === 'xai' ||
      isClaudeLikeBrand(brand) ||
      brand === 'gemini' ||
      brand === 'interactions'
        ? ''
        : undefined,
  };
}

type Scope = 'shared' | 'member' | 'standard';
interface ProviderFieldsProps {
  brand: ProviderBrand;
  resource: ProviderResource | null;
  mode: 'create' | 'edit';
  mutating: boolean;
  form: ProviderEntryFormInput;
  setForm: Dispatch<SetStateAction<ProviderEntryFormInput>>;
  scope: Scope;
  keyList?: ReactNode;
  probeModels?: ProviderEntryFormInput['models'];
  probeApiKey?: string;
  probeBaseUrl?: string;
  probeProxyUrl?: string;
  probeHeaders?: ProviderEntryFormInput['headers'];
}

function validate(
  form: ProviderEntryFormInput,
  initialForm: ProviderEntryFormInput,
  brand: ProviderBrand,
  mode: 'create' | 'edit',
  scope: Scope,
  t: TFunction
): string | null {
  const descriptor = PROVIDER_DESCRIPTORS[brand];
  const poolError = validateConnectionPool(form.connectionPool, initialForm.connectionPool);
  if (poolError) return t(poolError);
  const modelError = validateModelOptions(form.models);
  if (modelError) return t(modelError);
  if (form.runtimePolicy) {
    const policyError = validateRuntimePolicy(
      form.runtimePolicy,
      descriptor.supportsRequestScopedErrors
    );
    if (policyError) return t(policyError);
  }
  if (descriptor.supportsName && !form.name.trim()) {
    return t('providersPage.form.validation.nameRequired');
  }
  if (scope !== 'shared' && descriptor.supportsApiKey && mode === 'create' && !form.apiKey.trim()) {
    return t('providersPage.form.validation.apiKeyRequired');
  }
  if (scope !== 'member' && descriptor.baseUrlRequired && !form.baseUrl.trim()) {
    return t('providersPage.form.validation.baseUrlRequired');
  }
  const weights = [
    ...(brand === 'openaiCompatibility'
      ? (form.apiKeyEntries ?? []).map((entry) => entry.weight)
      : []),
    ...(brand !== 'openaiCompatibility' ? [form.weight] : []),
  ];
  if (weights.some((weight) => weight !== undefined && !Number.isSafeInteger(weight))) {
    return t('providersPage.form.validation.weightInteger');
  }
  if (weights.some((weight) => weight !== undefined && weight > MAX_CREDENTIAL_WEIGHT)) {
    return t('providersPage.form.validation.weightMax', { max: MAX_CREDENTIAL_WEIGHT });
  }
  return null;
}
function ProviderFields({
  brand,
  resource,
  mode,
  mutating,
  form,
  setForm,
  scope,
  keyList,
  probeModels = form.models,
  probeApiKey,
  probeBaseUrl,
  probeProxyUrl,
  probeHeaders,
}: ProviderFieldsProps) {
  const { t } = useTranslation();
  const descriptor = PROVIDER_DESCRIPTORS[brand];
  const fid = useId();
  const fallbackApiKey = useMemo(() => {
    if (mode !== 'edit' || !resource) return '';
    if (brand === 'openaiCompatibility') return '';
    return (resource.raw as { apiKey?: string } | undefined)?.apiKey ?? '';
  }, [brand, mode, resource]);

  const fallbackAuthIndex = useMemo(() => {
    if (mode !== 'edit' || !resource) return '';
    return (resource.raw as { authIndex?: string } | undefined)?.authIndex ?? '';
  }, [mode, resource]);

  const connectivityMessages = useMemo<ConnectivityErrorMessages>(
    () => ({
      baseUrlRequired: t('providersPage.connectivity.baseUrlRequired'),
      endpointInvalid: t('providersPage.connectivity.endpointInvalid'),
      apiKeyRequired: t('providersPage.connectivity.apiKeyRequired'),
      modelRequired: t('providersPage.connectivity.modelRequired'),
      timeout: (seconds: number) => t('providersPage.connectivity.timeout', { seconds }),
      requestFailed: t('providersPage.connectivity.requestFailed'),
    }),
    [t]
  );

  const connectivity = useConnectivityTest(
    {
      brand,
      baseUrl: probeBaseUrl ?? form.baseUrl,
      proxyUrl: probeProxyUrl ?? form.proxyUrl,
      savedProxyUrl: resource?.proxyUrl ?? undefined,
      testModel: form.testModel,
      models: probeModels,
      formHeaders: probeHeaders ?? form.headers,
      apiKeyEntries: form.apiKeyEntries,
      apiKey: probeApiKey ?? form.apiKey,
      fallbackApiKey,
      authIndex: fallbackAuthIndex,
    },
    connectivityMessages
  );

  const discovery = useModelDiscovery({
    brand,
    baseUrl: probeBaseUrl ?? form.baseUrl,
    proxyUrl: probeProxyUrl ?? form.proxyUrl,
    savedProxyUrl: resource?.proxyUrl ?? undefined,
    formHeaders: probeHeaders ?? form.headers,
    apiKeyEntries: form.apiKeyEntries,
    apiKey: probeApiKey ?? form.apiKey,
    fallbackApiKey,
    authIndex: fallbackAuthIndex,
  });
  const [discoveryOpen, setDiscoveryOpen] = useState(false);

  const existingModelNames = useMemo(() => {
    const set = new Set<string>();
    form.models.forEach((m) => {
      const name = (m.name ?? '').trim();
      if (name) set.add(name);
    });
    return set;
  }, [form.models]);

  const testModelOptions = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    probeModels.forEach((m) => {
      const name = (m.name ?? '').trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      names.push(name);
    });
    const firstName = names[0];
    const autoLabel = firstName
      ? t('providersPage.form.testModelAutoWith', { name: firstName })
      : t('providersPage.form.testModelAutoEmpty');
    const opts: Array<{ value: string; label: string }> = [{ value: '', label: autoLabel }];
    names.forEach((n) => opts.push({ value: n, label: n }));
    const tm = (form.testModel ?? '').trim();
    if (tm && !seen.has(tm)) {
      opts.push({
        value: tm,
        label: t('providersPage.form.testModelCustom', { name: tm }),
      });
    }
    return opts;
  }, [probeModels, form.testModel, t]);

  const openDiscovery = () => {
    setDiscoveryOpen(true);
    if (!discovery.loading && !discovery.hasFetched) {
      void discovery.fetch();
    }
  };

  const closeDiscovery = () => {
    setDiscoveryOpen(false);
  };

  const applyDiscoveredModels = (picked: ModelInfo[], catalog: ModelInfo[]) => {
    setForm((prev) => ({ ...prev, models: syncDiscoveredModels(prev.models, picked, catalog) }));
  };

  const updateField = <K extends keyof ProviderEntryFormInput>(
    key: K,
    value: ProviderEntryFormInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateCloak = <K extends keyof NonNullable<ProviderEntryFormInput['cloak']>>(
    key: K,
    value: NonNullable<ProviderEntryFormInput['cloak']>[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      cloak: {
        ...(prev.cloak ?? {
          mode: '',
          strictMode: false,
          sensitiveWordsText: '',
          sensitiveWordsReplace: {},
          sensitivePatternsReplace: [],
          cacheUserId: false,
        }),
        [key]: value,
      },
    }));
  };

  /* ------------------ entries helpers ------------------ */

  const headersList = useMemo(
    () => (form.headers.length ? form.headers : [emptyHeader()]),
    [form.headers]
  );
  const modelsList = useMemo(
    () => (form.models.length ? form.models : [emptyModel()]),
    [form.models]
  );
  const apiKeyEntries = useMemo(
    () =>
      form.apiKeyEntries && form.apiKeyEntries.length ? form.apiKeyEntries : [emptyApiKeyEntry()],
    [form.apiKeyEntries]
  );

  const excludedRules = useMemo(
    () => parseExcludedRulesText(form.excludedModelsText),
    [form.excludedModelsText]
  );
  /**
   * 候选目录 = discovery 发现的模型 ∪ 表单里已配置的模型名。
   *
   * 两者都可能为空——`vertex` 支持排除模型却不在 MODEL_DISCOVERY_BRANDS 里，永远没有
   * discovery；其余 brand 在用户手动跑一次发现之前也没有。因此**无目录是常态**，
   * picker 必须能在没有目录时退化成纯规则编辑器。
   */
  const excludedCandidates = useMemo(() => {
    const byKey = new Map<string, { id: string; displayName?: string }>();
    discovery.models.forEach((model) => {
      const id = model.name?.trim();
      if (id) byKey.set(id.toLowerCase(), { id, displayName: model.alias || model.displayName });
    });
    form.models.forEach((model) => {
      const id = model.name?.trim();
      if (id && !byKey.has(id.toLowerCase())) byKey.set(id.toLowerCase(), { id });
    });
    return [...byKey.values()].sort((left, right) =>
      left.id.localeCompare(right.id, undefined, { sensitivity: 'base' })
    );
  }, [discovery.models, form.models]);
  const excludedCatalogState: ExcludedModelsCatalogState = discovery.loading
    ? 'loading'
    : discovery.error
      ? 'error'
      : excludedCandidates.length === 0
        ? 'unavailable'
        : 'ready';
  const actualApiKeyEntries = form.apiKeyEntries ?? [];
  const supportsModelImage = brand === 'openaiCompatibility';
  const singleConnectivity =
    brand === 'codex' || brand === 'meta' || brand === 'xai'
      ? { status: connectivity.codexStatus, run: connectivity.runCodex }
      : brand === 'gemini' || brand === 'interactions'
        ? { status: connectivity.geminiStatus, run: connectivity.runGemini }
        : isClaudeLikeBrand(brand)
          ? { status: connectivity.claudeStatus, run: connectivity.runClaude }
          : null;

  const updateModelEntry = (idx: number, patch: Partial<ModelEntryInput>) => {
    updateField(
      'models',
      modelsList.map((it, i) => (i === idx ? { ...it, ...patch } : it))
    );
  };

  const removeModelEntry = (idx: number) => {
    updateField('models', removeModelAt(modelsList, idx));
  };

  const routingCount = [
    form.prefix,
    form.priority,
    form.weight,
    form.proxyUrl,
    form.fingerprintProfile,
    form.websockets,
  ].filter(Boolean).length;
  const filledApiKeyEntries = apiKeyEntries.filter(
    (e) => e.apiKey.trim() || e.existingApiKey?.trim()
  ).length;

  const memberField = (field: MemberField, label: string, editor: ReactNode, inputId?: string) => {
    const mode = form.memberModes?.[field];
    if (!mode) return editor;
    const modes: MemberMode[] =
      field === 'priority' ? ['inherit', 'override'] : ['inherit', 'empty', 'override'];
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <Select
          id={mode === 'override' ? undefined : inputId}
          ariaLabel={t('providersPage.nativeKey.valueSource', { field: label })}
          disabled={mutating}
          value={mode}
          options={modes.map((value) => ({
            value,
            label:
              value === 'empty'
                ? t('providersPage.nativeKey.empty')
                : t(`providersPage.runtimePolicy.${value}`),
          }))}
          onChange={(value) => setForm((prev) => setMemberMode(prev, field, value as MemberMode))}
        />
        {mode === 'override' && editor}
      </div>
    );
  };

  return (
    <>
      {scope !== 'member' && (
        <div className="flex min-w-0 flex-col gap-4 empty:hidden">
          {scope === 'shared' || descriptor.supportsName ? (
            <FormField label={t('providersPage.form.name')} id={`${fid}-name`}>
              <Input
                id={`${fid}-name`}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                disabled={mutating}
              />
            </FormField>
          ) : null}

          {descriptor.supportsBaseUrl ? (
            <FormField label={t('providersPage.form.baseUrl')} id={`${fid}-baseUrl`}>
              <Input
                id={`${fid}-baseUrl`}
                value={form.baseUrl}
                onChange={(e) => updateField('baseUrl', e.target.value)}
                placeholder="https://api.example.com"
                aria-required={descriptor.baseUrlRequired || undefined}
                disabled={mutating}
              />
            </FormField>
          ) : null}
        </div>
      )}

      {keyList}
      {descriptor.supportsApiKeyEntries && form.apiKeyEntries ? (
        <FormSection
          title={t('providersPage.form.apiKeyEntriesSection')}
          count={filledApiKeyEntries > 1 ? filledApiKeyEntries : undefined}
        >
          <ApiKeyEntriesEditor
            entries={apiKeyEntries}
            removeDisabled={actualApiKeyEntries.length === 0}
            mutating={mutating}
            statuses={connectivity.openaiStatuses}
            isTestingAny={connectivity.isTestingAny}
            onUpdate={(idx, patch) =>
              updateField(
                'apiKeyEntries',
                apiKeyEntries.map((it, i) => (i === idx ? { ...it, ...patch } : it))
              )
            }
            onAdd={() => {
              const next = [...actualApiKeyEntries, emptyApiKeyEntry()];
              updateField('apiKeyEntries', next);
              return next.length - 1;
            }}
            onRemove={(idx) =>
              updateField(
                'apiKeyEntries',
                actualApiKeyEntries.filter((_, i) => i !== idx)
              )
            }
            onTest={(idx) => void connectivity.runOpenAIKey(idx)}
            onTestAll={() => void connectivity.runOpenAIAllKeys()}
          />
        </FormSection>
      ) : null}

      {descriptor.supportsTestModel ? (
        <FormField
          label={t('providersPage.form.testModel')}
          id={`${fid}-testModel`}
          hint={t('providersPage.form.testModelHint')}
        >
          <div className="flex gap-2">
            <Select
              id={`${fid}-testModel`}
              value={form.testModel ?? ''}
              options={testModelOptions}
              onChange={(value) => updateField('testModel', value)}
              disabled={mutating}
              ariaLabel={t('providersPage.form.testModel')}
              ariaDescribedBy={`${fid}-testModel-hint`}
            />
            {singleConnectivity ? (
              <Button
                variant="secondary"
                disabled={mutating || connectivity.isTestingAny}
                loading={singleConnectivity.status.state === 'loading'}
                onClick={() => void singleConnectivity.run()}
              >
                {t('providersPage.connectivity.test')}
              </Button>
            ) : null}
          </div>
          {singleConnectivity?.status.state === 'success' ? (
            <div className="flex items-center gap-1.5 text-xs text-fg-2" role="status">
              <ConnectivityStatusIcon state="success" />
              {t('providersPage.connectivity.success')}
            </div>
          ) : null}
          {singleConnectivity?.status.state === 'error' ? (
            <FormError role="status">{singleConnectivity.status.message}</FormError>
          ) : null}
        </FormField>
      ) : null}

      <DisclosureGroup>
        {descriptor.supportsModels ? (
          <FormDisclosure
            label={t('providersPage.form.modelsSection')}
            count={existingModelNames.size || undefined}
            defaultOpen={mode === 'create' && brand === 'openaiCompatibility'}
          >
            {memberField(
              'models',
              t('providersPage.form.modelsSection'),
              <div className="flex min-w-0 flex-col gap-3">
                {discovery.available ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-start"
                    onClick={openDiscovery}
                    disabled={mutating}
                  >
                    <IconDownload />
                    {t('providersPage.discovery.openButton')}
                  </Button>
                ) : null}
                {discovery.available && discoveryOpen ? (
                  <ModelDiscoveryPanel
                    loading={discovery.loading}
                    error={discovery.error}
                    models={discovery.models}
                    hasFetched={discovery.hasFetched}
                    existingNames={existingModelNames}
                    mutating={mutating}
                    onApply={applyDiscoveredModels}
                    onReload={() => void discovery.fetch()}
                    onClose={closeDiscovery}
                  />
                ) : null}
                <ModelEntriesEditor
                  providerBrand={brand}
                  models={modelsList}
                  supportsImage={supportsModelImage}
                  supportsThinking
                  mutating={mutating}
                  removeDisabled={false}
                  onUpdate={updateModelEntry}
                  onAdd={() => updateField('models', [...modelsList, emptyModel()])}
                  onRemove={removeModelEntry}
                />
              </div>
            )}
          </FormDisclosure>
        ) : null}

        <FormDisclosure
          label={t('providersPage.form.sections.routing')}
          count={routingCount || undefined}
        >
          {descriptor.supportsPrefix ? (
            <FieldRow>
              <FormField label={t('providersPage.form.prefix')} id={`${fid}-prefix`}>
                {memberField(
                  'prefix',
                  t('providersPage.form.prefix'),
                  <Input
                    id={`${fid}-prefix`}
                    value={form.prefix}
                    onChange={(e) => updateField('prefix', e.target.value)}
                    disabled={mutating}
                  />,
                  `${fid}-prefix`
                )}
              </FormField>
              {descriptor.supportsPriority ? (
                <FormField label={t('providersPage.form.priority')} id={`${fid}-prio`}>
                  {memberField(
                    'priority',
                    t('providersPage.form.priority'),
                    <Input
                      id={`${fid}-prio`}
                      type="number"
                      value={form.priority ?? ''}
                      onChange={(e) =>
                        updateField(
                          'priority',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      disabled={mutating}
                    />,
                    `${fid}-prio`
                  )}
                </FormField>
              ) : null}
            </FieldRow>
          ) : null}

          {scope !== 'shared' && brand !== 'openaiCompatibility' ? (
            <FormField
              label={t('providersPage.form.weight')}
              id={`${fid}-weight`}
              hint={t('providersPage.form.weightHint')}
            >
              <Input
                id={`${fid}-weight`}
                type="number"
                step="1"
                max={MAX_CREDENTIAL_WEIGHT}
                value={form.weight ?? ''}
                placeholder="1"
                aria-describedby={`${fid}-weight-hint`}
                onChange={(e) =>
                  updateField('weight', e.target.value === '' ? undefined : Number(e.target.value))
                }
                disabled={mutating}
              />
            </FormField>
          ) : null}

          {scope !== 'shared' && isClaudeLikeBrand(brand) ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <FieldLabel
                id={`${fid}-fingerprint-profile-label`}
                label={t('providersPage.form.fingerprintProfile')}
                hint={t('providersPage.form.fingerprintProfileHint')}
                hintId={`${fid}-fingerprint-profile-hint`}
              />
              <Select
                id={`${fid}-fingerprint-profile`}
                value={form.fingerprintProfile ?? ''}
                options={[
                  {
                    value: '',
                    label: t('providersPage.form.fingerprintProfileDefault'),
                  },
                  {
                    value: 'claude-code-cli',
                    label: t('providersPage.form.fingerprintProfileClaudeCodeCli'),
                  },
                ]}
                onChange={(value) => updateField('fingerprintProfile', value)}
                disabled={mutating}
                ariaLabelledBy={`${fid}-fingerprint-profile-label`}
                ariaDescribedBy={`${fid}-fingerprint-profile-hint`}
              />
            </div>
          ) : null}

          <SwitchList>
            {scope !== 'shared' && descriptor.supportsWebsockets ? (
              <CheckboxField
                label={t('providersPage.form.websockets')}
                checked={form.websockets ?? false}
                disabled={mutating}
                onChange={(checked) => updateField('websockets', checked)}
              />
            ) : null}
          </SwitchList>
          {descriptor.supportsProxyUrl ? (
            <FormField label={t('providersPage.form.proxyUrl')} id={`${fid}-proxy`}>
              {memberField(
                'proxyUrl',
                t('providersPage.form.proxyUrl'),
                <Input
                  id={`${fid}-proxy`}
                  value={form.proxyUrl}
                  onChange={(e) => updateField('proxyUrl', e.target.value)}
                  placeholder="http://127.0.0.1:7890"
                  disabled={mutating}
                />,
                `${fid}-proxy`
              )}
            </FormField>
          ) : null}
        </FormDisclosure>

        {descriptor.supportsHeaders ? (
          <FormDisclosure
            label={t('providersPage.form.headersSection')}
            count={headersList.filter((entry) => entry.key.trim()).length || undefined}
          >
            {memberField(
              'headers',
              t('providersPage.form.headersSection'),
              <div className="flex min-w-0 flex-col gap-3">
                {headersList.map((entry, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]"
                  >
                    <Input
                      placeholder="X-Custom-Header"
                      aria-label={t('providersPage.form.headerName')}
                      value={entry.key}
                      onChange={(e) =>
                        updateField(
                          'headers',
                          headersList.map((it, i) =>
                            i === idx ? { ...it, key: e.target.value } : it
                          )
                        )
                      }
                      disabled={mutating}
                    />
                    <Input
                      className="max-sm:row-start-2"
                      placeholder="value"
                      aria-label={t('providersPage.form.headerValue')}
                      value={entry.value}
                      onChange={(e) =>
                        updateField(
                          'headers',
                          headersList.map((it, i) =>
                            i === idx ? { ...it, value: e.target.value } : it
                          )
                        )
                      }
                      disabled={mutating}
                    />
                    <IconButton
                      label={t('providersPage.actions.delete')}
                      disabled={mutating || headersList.length <= 1}
                      onClick={() =>
                        updateField(
                          'headers',
                          headersList.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <IconX />
                    </IconButton>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  className="self-start"
                  disabled={mutating}
                  onClick={() => updateField('headers', [...headersList, emptyHeader()])}
                >
                  <IconPlus />
                  {t('providersPage.form.addHeader')}
                </Button>
              </div>
            )}
          </FormDisclosure>
        ) : null}

        {descriptor.supportsExcludedModels ? (
          <FormDisclosure
            label={t('providersPage.form.excludedSection')}
            count={excludedRules.length || undefined}
          >
            {memberField(
              'excludedModelsText',
              t('providersPage.form.excludedSection'),
              <ExcludedModelsPicker
                value={excludedRules}
                onChange={(next) =>
                  updateField('excludedModelsText', formatExcludedRulesText(next))
                }
                candidates={excludedCandidates}
                catalogState={excludedCatalogState}
                onRetryCatalog={discovery.available ? () => void discovery.fetch() : undefined}
                disabled={mutating}
                // `'*'` = 该 provider 已停用，唯一所有者是上面的停用开关。
                // 传进来后 picker 双向过滤它，用户手打 `*` 也会被拦下并解释原因。
                reservedRules={DISABLE_ALL_RULES}
                reservedRuleMessage={t('providersPage.form.excludedDisabledNote')}
              />
            )}
          </FormDisclosure>
        ) : null}

        {scope !== 'shared' && descriptor.supportsCloak && form.cloak ? (
          <FormDisclosure label={t('providersPage.form.cloakSection')}>
            <FormField label={t('providersPage.form.cloakMode')} id={`${fid}-cloak-mode`}>
              <Input
                id={`${fid}-cloak-mode`}
                value={form.cloak.mode}
                onChange={(e) => updateCloak('mode', e.target.value)}
                placeholder="auto / always / never"
                disabled={mutating}
              />
            </FormField>
            <SwitchList>
              <CheckboxField
                label={t('providersPage.form.cloakStrict')}
                checked={form.cloak.strictMode}
                disabled={mutating}
                onChange={(checked) => updateCloak('strictMode', checked)}
              />
              <CheckboxField
                label={t('providersPage.form.cloakCacheUserId')}
                hint={t('providersPage.form.cloakCacheUserIdHint')}
                checked={form.cloak.cacheUserId}
                disabled={mutating}
                onChange={(checked) => updateCloak('cacheUserId', checked)}
              />
            </SwitchList>
            <FormField
              label={t('providersPage.form.cloakSensitiveWords')}
              id={`${fid}-cloak-words`}
            >
              <Textarea
                id={`${fid}-cloak-words`}
                rows={3}
                value={form.cloak.sensitiveWordsText}
                onChange={(e) => updateCloak('sensitiveWordsText', e.target.value)}
                disabled={mutating}
              />
            </FormField>
            <div
              className="flex min-w-0 flex-col gap-2"
              role="group"
              aria-labelledby={`${fid}-cloak-literal-label`}
            >
              <FieldLabel
                id={`${fid}-cloak-literal-label`}
                label={t('sensitive_replacements.literal_title')}
                hint={t('sensitive_replacements.literal_hint')}
                hintId={`${fid}-cloak-literal-hint`}
              />
              <LiteralReplacementEditor
                value={form.cloak.sensitiveWordsReplace}
                onChange={(value) => updateCloak('sensitiveWordsReplace', value)}
                disabled={mutating}
                describedBy={`${fid}-cloak-literal-hint`}
              />
            </div>
            <div
              className="flex min-w-0 flex-col gap-2"
              role="group"
              aria-labelledby={`${fid}-cloak-pattern-label`}
            >
              <FieldLabel
                id={`${fid}-cloak-pattern-label`}
                label={t('sensitive_replacements.pattern_title')}
              />
              {/* Evaluation order and silently dropped patterns: visible, not an InfoTip. */}
              <FieldDescription id={`${fid}-cloak-pattern-hint`}>
                {t('sensitive_replacements.pattern_hint')}
              </FieldDescription>
              <PatternReplacementEditor
                value={form.cloak.sensitivePatternsReplace}
                onChange={(value) => updateCloak('sensitivePatternsReplace', value)}
                disabled={mutating}
                describedBy={`${fid}-cloak-pattern-hint`}
              />
            </div>
          </FormDisclosure>
        ) : null}

        {brand !== 'openaiCompatibility' && (
          <ConnectionPoolEditor
            value={form.connectionPool}
            onChange={(pool) => updateField('connectionPool', pool)}
            disabled={mutating}
          />
        )}
        {scope !== 'shared' && (brand === 'claude' || brand === 'vertex') ? (
          <FormDisclosure label={t('providersPage.nativeKey.routing')}>
            {(brand === 'claude'
              ? (['nativeToolSearch'] as const)
              : (['interactions', 'openapi'] as const)
            ).map((key) => (
              <OptionalBooleanField
                key={key}
                label={t(`providersPage.nativeKey.${key}`)}
                value={form[key]}
                disabled={mutating}
                onChange={(value) => updateField(key, value)}
              />
            ))}
            {brand === 'vertex' && (
              <FormField label={t('providersPage.nativeKey.location')} id={`${fid}-location`}>
                <Input
                  id={`${fid}-location`}
                  disabled={mutating}
                  value={form.openapiLocation ?? ''}
                  onChange={(e) => updateField('openapiLocation', e.target.value)}
                />
              </FormField>
            )}
          </FormDisclosure>
        ) : null}
        {scope !== 'shared' && (
          <ProviderBehaviorEditor
            brand={brand}
            value={form}
            onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
            disabled={mutating}
          />
        )}
        <RuntimePolicyEditor
          value={form.runtimePolicy ?? readRuntimePolicy()}
          onChange={(value) => updateField('runtimePolicy', value)}
          disabled={mutating}
          supportsErrors={descriptor.supportsRequestScopedErrors}
        />
      </DisclosureGroup>
    </>
  );
}

function EnabledSwitch({
  enabled,
  disabled,
  hint,
  onChange,
}: {
  enabled: boolean;
  disabled: boolean;
  hint?: string;
  onChange: (enabled: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3 text-xs text-fg-3 tabular-nums">
      <ToggleSwitch
        checked={enabled}
        disabled={disabled}
        label={t('providersPage.form.enabled')}
        onChange={onChange}
      />
      {hint && <span>{hint}</span>}
    </div>
  );
}

/** Keep row identity independent of both list position and user-entered secrets. */
interface NativeRow {
  id: number;
  resource: ProviderResource | null;
  initial: ProviderEntryFormInput;
  input: ProviderEntryFormInput;
  /** On/off chosen for this key; undefined follows the group switch or the saved state. */
  disabled?: boolean;
}
function createRow(
  brand: NativeProviderFamily,
  resource: ProviderResource | null,
  id: number
): NativeRow {
  const initial = readMemberForm(
    buildInitialForm(brand, resource, resource ? 'edit' : 'create'),
    resource
  );
  return { id, resource, initial, input: initial };
}
function untouched(row: NativeRow) {
  return (
    row.initial === row.input ||
    JSON.stringify({ ...row.input, testModel: '' }) ===
      JSON.stringify({ ...row.initial, testModel: '' })
  );
}

function MemberRow({
  row,
  index,
  brand,
  mutating,
  shared,
  disabled,
  showSwitch,
  update,
  setDisabled,
  remove,
}: {
  row: NativeRow;
  index: number;
  brand: NativeProviderFamily;
  mutating: boolean;
  shared: ProviderEntryFormInput;
  disabled: boolean;
  /** A single key follows the connection's own switch. */
  showSwitch: boolean;
  update: Dispatch<SetStateAction<ProviderEntryFormInput>>;
  setDisabled: (disabled: boolean) => void;
  remove: () => void;
}) {
  const { t } = useTranslation();
  const [advanced, setAdvanced] = useState(false);
  const id = useId();
  const label = t('providersPage.form.apiKeyEntry', { index: index + 1 });
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <label
          htmlFor={id}
          className={showSwitch ? 'w-4 shrink-0 text-xs text-fg-3 tabular-nums' : 'sr-only'}
        >
          <span className="sr-only">{label}</span>
          {/* The number only matters to tell several keys apart. */}
          {showSwitch ? <span aria-hidden="true">{index + 1}</span> : null}
        </label>
        {/* An unused key fades its input. The switch and actions stay clear. */}
        <div className={cn('min-w-0 flex-1', disabled && 'opacity-60')}>
          <SecretInput
            id={id}
            value={row.input.apiKey}
            disabled={mutating}
            name={label}
            placeholder={
              row.resource
                ? `${row.resource.apiKeyPreview ?? ''} · ${t('providersPage.form.apiKeyEditPlaceholder')}`
                : t('providersPage.form.apiKeyCreatePlaceholder')
            }
            onChange={(apiKey) => update((prev) => ({ ...prev, apiKey }))}
          />
        </div>
        {showSwitch && (
          <ToggleSwitch
            checked={!disabled}
            disabled={mutating}
            ariaLabel={`${t('providersPage.form.enabled')} (${label})`}
            onChange={(enabled) => setDisabled(!enabled)}
          />
        )}
        <div className="flex">
          <IconButton
            label={`${t('providersPage.form.sections.advanced')} · ${label}`}
            title={t('providersPage.form.sections.advanced')}
            aria-expanded={advanced}
            aria-controls={`${id}-options`}
            onClick={() => setAdvanced((open) => !open)}
          >
            <IconSlidersHorizontal />
          </IconButton>
          <IconButton
            label={`${t('providersPage.actions.delete')} ${label}`}
            disabled={mutating}
            onClick={remove}
          >
            <IconX />
          </IconButton>
        </div>
      </div>
      <div id={`${id}-options`} hidden={!advanced}>
        {(advanced || (!row.resource && index === 0)) && (
          <div className="mt-3 mb-2 flex min-w-0 flex-col gap-4 border-l border-line-2 pl-4">
            <FieldDescription>{t('providersPage.nativeKey.inheritHint')}</FieldDescription>
            <ProviderFields
              brand={brand}
              scope="member"
              resource={row.resource}
              form={row.input}
              probeBaseUrl={shared.baseUrl}
              {...memberProbeSettings(shared, row)}
              setForm={update}
              mode={row.resource ? 'edit' : 'create'}
              mutating={mutating}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function NativeConnectionForm({
  brand,
  nativeSection,
  mode,
  mutating,
  formId,
  onDirtyChange,
  onNativeSubmit,
}: NativeFormProps) {
  const { t } = useTranslation();
  const [group] = useState(() => nativeSection?.source.group ?? {});
  const [initial] = useState(() => {
    const defaults = buildInitialForm(brand, null, 'create');
    const shared = readSharedForm(group, defaults);
    if (mode === 'create') shared.baseUrl = defaults.baseUrl;
    return shared;
  });
  const [form, setForm] = useState(initial);
  const [initialRows] = useState(() =>
    nativeSection
      ? nativeSection.members.map((r, i) => createRow(brand, r, i))
      : [createRow(brand, null, 0)]
  );
  const [rows, setRows] = useState(initialRows);
  const nextId = useRef(rows.length);
  const [error, setError] = useState('');
  // Group switch intent; undefined until touched. Per-key intents live on the rows.
  const [allDisabled, setAllDisabled] = useState<boolean | undefined>();
  const rowDisabled = (row: NativeRow) => memberDisabled(row, initial.disabled, allDisabled);
  const groupDisabled = rows.length ? rows.every(rowDisabled) : (allDisabled ?? initial.disabled);
  const dirty =
    JSON.stringify(form) !== JSON.stringify(initial) ||
    rows.length !== initialRows.length ||
    nativeSwitchesDirty(rows, initial.disabled, allDisabled) ||
    rows.some((r, i) => r.id !== initialRows[i]?.id || !untouched(r));
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const keyList = (
    <FormSection
      title={t('providersPage.form.apiKeyEntriesSection')}
      count={rows.length > 1 ? rows.length : undefined}
    >
      <div className="flex min-w-0 flex-col gap-3">
        {rows.map((row, index) => (
          <MemberRow
            key={row.id}
            row={row}
            index={index}
            brand={brand}
            shared={form}
            mutating={mutating}
            disabled={rowDisabled(row)}
            showSwitch={rows.length > 1}
            setDisabled={(value) =>
              setRows((current) =>
                current.map((r) => (r.id === row.id ? { ...r, disabled: value } : r))
              )
            }
            remove={() => setRows((current) => current.filter((r) => r.id !== row.id))}
            update={(action) =>
              setRows((current) =>
                current.map((r) => {
                  if (r.id !== row.id) return r;
                  const input = typeof action === 'function' ? action(r.input) : action;
                  const restoringExclusions =
                    input.memberModes?.excludedModelsText === 'inherit' &&
                    r.input.memberModes?.excludedModelsText !== 'inherit';
                  return { ...r, input, disabled: restoringExclusions ? undefined : r.disabled };
                })
              )
            }
          />
        ))}
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={mutating}
          onClick={() => {
            const row = createRow(brand, null, nextId.current++);
            setRows((current) => [...current, row]);
          }}
        >
          <IconPlus />
          {t('providersPage.form.addApiKeyEntry')}
        </Button>
      </div>
    </FormSection>
  );
  return (
    <form
      id={formId}
      className="flex min-w-0 flex-col gap-5"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (mutating) return;
        const issue = validate(form, initial, brand, mode, 'shared', t);
        if (issue) {
          setError(issue);
          return;
        }
        const keys: NativeConnectionFormOutput['keys'] = [];
        for (const [i, row] of rows.entries()) {
          const unchanged = untouched(row);
          if (!row.resource && unchanged && rows.length === 1 && mode === 'create') continue;
          const error =
            (!row.resource || !unchanged) &&
            validate(row.input, row.initial, brand, row.resource ? 'edit' : 'create', 'member', t);
          if (error) {
            setError(`${t('providersPage.form.apiKeyEntry', { index: i + 1 })}: ${error}`);
            return;
          }
          keys.push(buildSubmittedMember(row, unchanged, initial.disabled, allDisabled));
        }
        try {
          setError('');
          await onNativeSubmit({
            group: buildSharedSettings(brand, group, initial, form),
            allDisabled,
            keys,
          });
        } catch (err) {
          setError(err instanceof Error ? t(err.message) : String(err));
        }
      }}
    >
      <EnabledSwitch
        enabled={!groupDisabled}
        disabled={mutating}
        hint={
          rows.length > 1
            ? t('providersPage.connections.keysActive', {
                active: rows.filter((row) => !rowDisabled(row)).length,
                count: rows.length,
              })
            : undefined
        }
        onChange={(enabled) => {
          setAllDisabled(!enabled);
          // The connection switch is authoritative: it resets any per-key choices.
          setRows((current) => current.map((r) => ({ ...r, disabled: undefined })));
        }}
      />
      <ProviderFields
        brand={brand}
        scope="shared"
        resource={rows[0]?.resource ?? null}
        mode={mode}
        form={form}
        {...memberProbeSettings(form, rows[0])}
        setForm={setForm}
        mutating={mutating}
        keyList={keyList}
      />
      {error && <FormError>{error}</FormError>}
    </form>
  );
}

function StandardProviderForm({
  brand,
  resource,
  mode,
  formId,
  mutating,
  onDirtyChange,
  onSubmit,
}: StandardFormProps) {
  const { t } = useTranslation();
  const [initial] = useState(() => buildInitialForm(brand, resource, mode));
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(initial) !== JSON.stringify(form);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [onDirtyChange, dirty]);
  return (
    <form
      id={formId}
      className="flex min-w-0 flex-col gap-5"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (mutating) return;
        const issue = validate(form, initial, brand, mode, 'standard', t);
        if (issue) {
          setError(issue);
          return;
        }
        try {
          setError('');
          await onSubmit(form);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }}
    >
      <EnabledSwitch
        enabled={!form.disabled}
        disabled={mutating}
        onChange={(enabled) => setForm((prev) => ({ ...prev, disabled: !enabled }))}
      />
      <ProviderFields
        scope="standard"
        brand={brand}
        mode={mode}
        resource={resource}
        form={form}
        setForm={setForm}
        mutating={mutating}
      />
      {error && <FormError>{error}</FormError>}
    </form>
  );
}

export function BaseProviderForm(props: NativeFormProps | StandardFormProps) {
  return 'onNativeSubmit' in props ? (
    <NativeConnectionForm {...props} />
  ) : (
    <StandardProviderForm {...props} />
  );
}
