import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { guardConfigConnection } from '@/services/api/configValue';
import { providersApi } from '@/services/api';
import { getErrorMessage } from '@/utils/helpers';
import { useAuthStore, useConfigStore } from '@/stores';
import {
  stripDisableAllModelsRule,
  withDisableAllModelsRule,
  withoutDisableAllModelsRule,
} from '@/components/providers/utils';
import type {
  Config,
  ProviderSource,
  ModelAlias,
  OpenAIProviderConfig,
  ProviderKeyConfig,
} from '@/types';
import {
  claudeToResource,
  codexToResource,
  geminiToResource,
  interactionsToResource,
  kimiToResource,
  metaToResource,
  openaiToResource,
  vertexToResource,
  xaiToResource,
} from './adapters';
import { PROVIDER_BRAND_ORDER, PROVIDER_DESCRIPTORS } from './descriptors';
import { buildRuntimePolicy } from './runtimePolicy';
import { buildModelOptions } from './modelOptions';
import { pickProviderBehavior } from './providerBehavior';
import type {
  KimiKeyInput,
  KimiRaw,
  ProviderBrand,
  ProviderEntryFormInput,
  ProviderGroup,
  ProviderResource,
  ProviderSnapshot,
  NativeSection,
} from './types';
import { getKimiProtocolUrls, KIMI_PROVIDER_NAME } from './kimi';
import { prepareKimiWrite, resolveKimiBundle } from './kimiBundle';
import { runMutationWithRecovery } from './partialMutation';

import { memberFields } from './nativeConnectionForm';
import type { MemberModes } from '@/services/api/nativeProviderGroups';
import type { NativeConnectionFormOutput } from './nativeConnectionForm';
import { buildNativeSections, isNativeFamily } from './nativeSections';
import type { NativeConnectionMember, NativeProviderFamily } from '@/services/api/providers';

export interface UseProviderWorkbenchResult {
  saveNativeConnection: (
    family: NativeProviderFamily,
    section: NativeSection | undefined,
    draft: NativeConnectionFormOutput
  ) => Promise<void>;
  deleteNativeConnection: (family: NativeProviderFamily, source: ProviderSource) => Promise<void>;
  setConnectionDisabled: (
    family: NativeProviderFamily,
    section: NativeSection,
    disabled: boolean
  ) => Promise<void>;
  connected: boolean;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage: string | null;
  snapshot: ProviderSnapshot | null;
  refetch: () => Promise<void>;

  createProvider: (brand: ProviderBrand, input: ProviderEntryFormInput) => Promise<void>;
  updateProvider: (resource: ProviderResource, input: ProviderEntryFormInput) => Promise<void>;
  deleteProvider: (resource: ProviderResource) => Promise<void>;
  toggleDisabled: (resource: ProviderResource, disabled: boolean) => Promise<void>;
  mutating: boolean;
}

/* -------------------------------------------------------------------------- */
/* form -> backend config 转换                                                 */
/* -------------------------------------------------------------------------- */

const parseTextList = (text: string): string[] =>
  text
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const headersFromEntries = (
  entries: Array<{ key: string; value: string }>
): Record<string, string> => {
  const out: Record<string, string> = {};
  entries.forEach((entry) => {
    const key = entry.key.trim();
    if (!key) return;
    out[key] = entry.value;
  });
  return out;
};

/**
 * `'*'` 是「该 provider 已停用」的编码，其唯一所有者是 `form.disabled`：
 * 载入时 `stripDisableAllModelsRule` 把它剥进该 flag，保存时仅凭该 flag 重新追加。
 * 因此这里必须过滤掉用户在文本里手打的 `'*'`——排除模型的编辑面永远不该能开关停用。
 * 导出仅为让 tests/providerExcludedModelsDisableRule.test.ts 钉住这个不变量。
 */
export const buildExcludedModels = (
  textValue: string,
  disabled: boolean,
  brand: ProviderBrand
): string[] | undefined => {
  const list = parseTextList(textValue);
  const filtered = list.filter((v) => v !== '*');
  if (brand === 'openaiCompatibility') {
    return filtered.length ? filtered : undefined;
  }
  if (disabled) {
    return withDisableAllModelsRule(filtered);
  }
  return filtered.length ? filtered : undefined;
};

const buildModelAliases = (
  models: ProviderEntryFormInput['models'] | undefined,
  includeImage = false
): ModelAlias[] =>
  (models ?? [])
    .map((m) => {
      const entry: ModelAlias = {
        sourceIndex: m.sourceIndex ?? null,
        name: m.name.trim(),
        alias: m.alias?.trim() || undefined,
        priority: m.priority,
        ...buildModelOptions(m),
      };
      if (includeImage) {
        entry.image = m.image === true;
      }
      return entry;
    })
    .filter((m) => m.name);

export const buildProviderKeyConfig = (
  brand: 'gemini' | 'interactions' | 'codex' | 'meta' | 'xai' | 'claude' | 'vertex',
  input: ProviderEntryFormInput,
  existing?: ProviderKeyConfig | null
): ProviderKeyConfig => {
  const headers = headersFromEntries(input.headers);
  const models = buildModelAliases(input.models);
  const excluded = buildExcludedModels(input.excludedModelsText, input.disabled, brand);
  const apiKeyChanged = input.apiKey.trim().length > 0;
  const next: ProviderKeyConfig = {
    source: existing?.source,
    apiKey: apiKeyChanged ? input.apiKey.trim() : (existing?.apiKey ?? ''),
    priority: input.priority,
    weight: input.weight,
    prefix: input.prefix.trim() || undefined,
    baseUrl: input.baseUrl.trim() || undefined,
    proxyUrl: input.proxyUrl.trim() || undefined,
    models: models.length ? models : undefined,
    headers: Object.keys(headers).length ? headers : undefined,
    excludedModels: excluded,
    disableCooling: input.disableCooling,
    ...(input.runtimePolicy
      ? buildRuntimePolicy(
          input.runtimePolicy,
          PROVIDER_DESCRIPTORS[brand].supportsRequestScopedErrors
        )
      : {}),
    authIndex: existing?.authIndex,
    ...pickProviderBehavior(input, brand),
    connectionPool: input.connectionPool,
    ...(brand === 'claude' ? { nativeToolSearch: input.nativeToolSearch } : {}),
    ...(brand === 'vertex'
      ? {
          interactions: input.interactions,
          openapi: input.openapi,
          openapiLocation: input.openapiLocation,
        }
      : {}),
  };
  if ((brand === 'codex' || brand === 'xai') && input.websockets !== undefined) {
    next.websockets = input.websockets;
  }
  if (brand === 'claude' && input.cloak) {
    next.cloak = {
      mode: input.cloak.mode.trim() || undefined,
      strictMode: input.cloak.strictMode,
      sensitiveWords: parseTextList(input.cloak.sensitiveWordsText),
      sensitiveWordsReplace: input.cloak.sensitiveWordsReplace,
      sensitivePatternsReplace: input.cloak.sensitivePatternsReplace,
      // An unchecked default is not an override unless this key already has one.
      cacheUserId:
        input.cloak.cacheUserId || existing?.cloak?.cacheUserId !== undefined
          ? input.cloak.cacheUserId
          : undefined,
    };
  }
  if (brand === 'claude') {
    next.fingerprintProfile = input.fingerprintProfile?.trim() || undefined;
  }
  return next;
};

/** Patch only edits made in this session onto persisted values, not the form's display defaults. */
function applyDraftDelta<T extends object>(baseline: T, initial: T, edited: T): T {
  const result = { ...baseline };
  for (const key of Object.keys(edited) as (keyof T)[]) {
    if (
      initial[key] !== edited[key] &&
      JSON.stringify(initial[key]) !== JSON.stringify(edited[key])
    ) {
      result[key] = edited[key];
    }
  }
  return result;
}

function buildNativeMemberConfig(
  family: NativeProviderFamily,
  row: NativeConnectionFormOutput['keys'][number],
  existing?: ProviderKeyConfig
) {
  const edited = buildProviderKeyConfig(family, row.input, existing);
  if (!row.initialInput) return { config: edited };
  const initial = buildProviderKeyConfig(family, row.initialInput, existing);
  const config = applyDraftDelta(existing ?? { apiKey: '' }, initial, edited);
  if (initial.cloak && edited.cloak && config.cloak !== existing?.cloak) {
    config.cloak = applyDraftDelta(existing?.cloak ?? {}, initial.cloak, edited.cloak);
  }
  // Runtime policy is one intent: an explicit value equal to the inherited effective
  // value still has to be written. Keep the converted policy and inherit flags together.
  if (
    row.input.runtimePolicy &&
    JSON.stringify(row.input.runtimePolicy) !== JSON.stringify(row.initialInput.runtimePolicy)
  ) {
    Object.assign(
      config,
      buildRuntimePolicy(
        row.input.runtimePolicy,
        PROVIDER_DESCRIPTORS[family].supportsRequestScopedErrors
      )
    );
  }
  // The effective-value diff alone cannot express pinning the same value, an
  // explicit empty collection, or removing an override. Carry only edited intents.
  const fieldModes: Partial<MemberModes> = {};
  for (const field of memberFields) {
    const mode = row.input.memberModes?.[field];
    if (!mode) continue;
    const key = field === 'excludedModelsText' ? 'excludedModels' : field;
    if (
      mode === row.initialInput.memberModes?.[field] &&
      JSON.stringify(edited[key]) === JSON.stringify(initial[key])
    )
      continue;
    fieldModes[field] = mode;
    Object.assign(config, { [key]: edited[key] });
  }
  return { config, fieldModes };
}

/** Include opaque keys that are intentionally absent from the native editor. */
export function buildNativeConnectionMembers(
  family: NativeProviderFamily,
  section: NativeSection | undefined,
  rows: NativeConnectionFormOutput['keys']
): NativeConnectionMember[] {
  const indexOf = (resource: ProviderResource) =>
    (resource.raw as ProviderKeyConfig).source?.keyIndex;
  const visible = new Set(section?.members.map(indexOf));
  const members: NativeConnectionMember[] = [];
  let cursor = 0;
  const keepHiddenBefore = (end: number) => {
    for (; cursor < end; cursor++) {
      if (!visible.has(cursor)) members.push({ originalKeyIndex: cursor });
    }
  };
  for (const row of rows) {
    const existing = row.resource ? (row.resource.raw as ProviderKeyConfig) : undefined;
    const originalKeyIndex = existing?.source?.keyIndex;
    keepHiddenBefore(originalKeyIndex ?? section?.keyCount ?? 0);
    members.push({
      ...(row.unchanged && originalKeyIndex !== undefined
        ? { originalKeyIndex }
        : { originalKeyIndex, ...buildNativeMemberConfig(family, row, existing) }),
      ...(row.disabled !== undefined ? { disabled: row.disabled } : {}),
    });
  }
  keepHiddenBefore(section?.keyCount ?? 0);
  return members;
}

export const buildOpenAIConfig = (
  input: ProviderEntryFormInput,
  existing?: OpenAIProviderConfig | null
): OpenAIProviderConfig => {
  const headers = headersFromEntries(input.headers);
  const models = buildModelAliases(input.models, true);
  const apiKeyEntries =
    input.apiKeyEntries
      ?.map((entry) => ({
        apiKey: entry.apiKey.trim() || entry.existingApiKey?.trim() || '',
        sourceIndex: entry.sourceIndex,
        proxyUrl: entry.proxyUrl.trim() || undefined,
        weight: entry.weight,
        authIndex: entry.authIndex?.trim() || undefined,
      }))
      .filter((entry) => entry.apiKey) ?? [];

  return {
    ...(existing ?? {}),
    name: input.name.trim(),
    baseUrl: input.baseUrl.trim(),
    prefix: input.prefix.trim() || undefined,
    apiKeyEntries,
    disabled: input.disabled,
    ...pickProviderBehavior(input, 'openaiCompatibility'),
    disableCooling: input.disableCooling,
    ...(input.runtimePolicy ? buildRuntimePolicy(input.runtimePolicy) : {}),
    headers: Object.keys(headers).length ? headers : undefined,
    models: models.length ? models : undefined,
    priority: input.priority,
  };
};

const kimiApiKey = (entry: KimiKeyInput): string =>
  entry.apiKey.trim() || entry.existingApiKey?.trim() || '';

/** Fields every Kimi entry shares, whatever its protocol. */
const kimiCommonFields = (entry: KimiKeyInput) => ({
  prefix: entry.prefix.trim() || undefined,
  priority: entry.priority,
  disableCooling: entry.disableCooling,
  ...(entry.runtimePolicy ? buildRuntimePolicy(entry.runtimePolicy) : {}),
});

const buildKimiOpenAIConfig = (
  entry: KimiKeyInput,
  existing?: OpenAIProviderConfig
): OpenAIProviderConfig => {
  const models = buildModelAliases(entry.models, true);
  const apiKey = kimiApiKey(entry);
  return {
    ...(existing ?? {}),
    ...pickProviderBehavior(entry, 'openaiCompatibility'),
    ...kimiCommonFields(entry),
    name: KIMI_PROVIDER_NAME,
    baseUrl: getKimiProtocolUrls(entry.baseUrl).openai,
    disabled: entry.disabled,
    apiKeyEntries: apiKey
      ? [
          {
            ...(existing?.apiKeyEntries?.[0] ?? {}),
            apiKey,
            proxyUrl: entry.proxyUrl.trim() || undefined,
            weight: entry.weight,
          },
        ]
      : [],
    models: models.length ? models : undefined,
  };
};

const buildKimiKeyConfig = (
  entry: KimiKeyInput,
  protocol: 'claude' | 'codex',
  existing?: ProviderKeyConfig
): ProviderKeyConfig => {
  const models = buildModelAliases(entry.models);
  return {
    ...(existing ?? {}),
    ...pickProviderBehavior(entry, protocol),
    ...kimiCommonFields(entry),
    apiKey: kimiApiKey(entry),
    baseUrl: getKimiProtocolUrls(entry.baseUrl)[protocol],
    proxyUrl: entry.proxyUrl.trim() || undefined,
    weight: entry.weight,
    excludedModels: entry.disabled
      ? withDisableAllModelsRule(stripDisableAllModelsRule(existing?.excludedModels))
      : withoutDisableAllModelsRule(existing?.excludedModels),
    models: models.length ? models : undefined,
  };
};

const KIMI_KEY_WRITERS = {
  codex: {
    create: (config: ProviderKeyConfig) => providersApi.createCodexConfig(config),
    update: (current: ProviderKeyConfig, next: ProviderKeyConfig) =>
      providersApi.updateCodexConfig(current.apiKey, current.baseUrl, next),
    remove: (current: ProviderKeyConfig) =>
      providersApi.deleteCodexConfig(current.apiKey, current.baseUrl, current.source),
  },
  claude: {
    create: (config: ProviderKeyConfig) => providersApi.createClaudeConfig(config),
    update: (current: ProviderKeyConfig, next: ProviderKeyConfig) =>
      providersApi.updateClaudeConfig(current.apiKey, current.baseUrl, next),
    remove: (current: ProviderKeyConfig) =>
      providersApi.deleteClaudeConfig(current.apiKey, current.baseUrl, current.source),
  },
};
const KIMI_KEY_PROTOCOLS = ['codex', 'claude'] as const;

/** One config write per protocol, in order, and none after the connection changed. */
async function saveKimi(entries: KimiKeyInput[], raw: KimiRaw, assertConnection: () => void) {
  const entryOf = (protocol: KimiKeyInput['protocol']) =>
    entries.find((entry) => entry.protocol === protocol && kimiApiKey(entry));

  for (const protocol of KIMI_KEY_PROTOCOLS) {
    const entry = entryOf(protocol);
    const current = raw[protocol][0]?.config;
    if (!entry && !current) continue;
    const writer = KIMI_KEY_WRITERS[protocol];
    assertConnection();
    if (!entry) await writer.remove(current);
    else if (!current) await writer.create(buildKimiKeyConfig(entry, protocol));
    else {
      const next = buildKimiKeyConfig(entry, protocol, current);
      await writer.update(current, { ...next, source: current.source });
    }
  }

  const entry = entryOf('openai');
  const current = raw.openai[0];
  if (!entry && !current) return;
  assertConnection();
  if (!entry) await providersApi.deleteOpenAIProvider(current.index, current.config.source);
  else if (!current) await providersApi.createOpenAIProvider(buildKimiOpenAIConfig(entry));
  else {
    await providersApi.updateOpenAIProvider(
      current.config.name,
      current.index,
      buildKimiOpenAIConfig(entry, current.config)
    );
  }
}

async function toggleKimi(raw: KimiRaw, disabled: boolean, assertConnection: () => void) {
  for (const protocol of KIMI_KEY_PROTOCOLS) {
    for (const { config } of raw[protocol]) {
      assertConnection();
      await KIMI_KEY_WRITERS[protocol].update(config, {
        ...config,
        excludedModels: disabled
          ? withDisableAllModelsRule(config.excludedModels)
          : withoutDisableAllModelsRule(config.excludedModels),
      });
    }
  }
  for (const { index, config } of raw.openai) {
    assertConnection();
    await providersApi.updateOpenAIProviderDisabled(index, disabled, config.source);
  }
}

export const buildProviderGroups = (config: Config): ProviderGroup[] => {
  const { bundle, ambiguousProtocols } = resolveKimiBundle(config);
  const claimed = new Set<ProviderKeyConfig | OpenAIProviderConfig>(
    [...bundle.openai, ...bundle.codex, ...bundle.claude].map((row) => row.config)
  );
  // Every entry belongs to its own provider type, except the few the Kimi form edits.
  const list = <T extends ProviderKeyConfig | OpenAIProviderConfig>(
    items: T[] | undefined,
    toResource: (item: T, index: number) => ProviderResource
  ) => (items ?? []).flatMap((item, index) => (claimed.has(item) ? [] : [toResource(item, index)]));

  const kimi = kimiToResource(bundle);
  const resources: Record<ProviderBrand, ProviderResource[]> = {
    gemini: list(config.geminiApiKeys, geminiToResource),
    interactions: list(config.interactionsApiKeys, interactionsToResource),
    codex: list(config.codexApiKeys, codexToResource),
    meta: list(config.metaApiKeys, metaToResource),
    xai: list(config.xaiApiKeys, xaiToResource),
    claude: list(config.claudeApiKeys, claudeToResource),
    vertex: list(config.vertexApiKeys, vertexToResource),
    openaiCompatibility: list(config.openaiCompatibility, openaiToResource),
    kimi: kimi ? [kimi] : [],
  };
  const kimiSections = {
    codex: bundle.codex.map((row) => row.config.source?.groupIndex),
    claude: bundle.claude.map((row) => row.config.source?.groupIndex),
  };

  return PROVIDER_BRAND_ORDER.map((brand) => ({
    id: brand,
    resources: resources[brand],
    ...(isNativeFamily(brand)
      ? {
          nativeSections: buildNativeSections(
            config,
            brand,
            resources[brand],
            brand === 'codex' || brand === 'claude' ? kimiSections[brand] : []
          ),
        }
      : {}),
    ...(brand === 'kimi' ? { ambiguousProtocols } : {}),
  }));
};

/* -------------------------------------------------------------------------- */
/* hook                                                                       */
/* -------------------------------------------------------------------------- */

export function useProviderWorkbench(): UseProviderWorkbenchResult {
  const { t } = useTranslation();
  const connectionStatus = useAuthStore((s) => s.connectionStatus);
  const config = useConfigStore((s) => s.config);
  const fetchConfig = useConfigStore((s) => s.fetchConfig);
  const updateConfigValue = useConfigStore((s) => s.updateConfigValue);
  const isCacheValid = useConfigStore((s) => s.isCacheValid);

  const [isPending, setIsPending] = useState<boolean>(() => !isCacheValid());
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mutating, setMutating] = useState<boolean>(false);
  const [fetchedAt, setFetchedAt] = useState<string>(() => new Date().toISOString());

  const hasFetchedRef = useRef(false);

  const connected = connectionStatus === 'connected';

  const refetch = useCallback(async () => {
    setIsFetching(true);
    setErrorMessage(null);
    try {
      // Rows and their group sources must come from the same /config snapshot.
      await fetchConfig(true);
      setFetchedAt(new Date().toISOString());
    } catch (err) {
      setErrorMessage(getErrorMessage(err) || 'Failed to load providers');
    } finally {
      setIsPending(false);
      setIsFetching(false);
    }
  }, [fetchConfig]);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    if (!connected) return;
    hasFetchedRef.current = true;
    refetch().catch(() => {});
  }, [connected, refetch]);

  /* ------------------- snapshot 计算 ------------------- */

  const snapshot = useMemo<ProviderSnapshot | null>(() => {
    if (!config) return null;
    return {
      fetchedAt,
      groups: buildProviderGroups(config),
    };
  }, [config, fetchedAt]);

  /* ------------------- mutations ------------------- */

  const persistKimi = useCallback(
    async (input: ProviderEntryFormInput) => {
      const entries = (input.kimiKeys ?? []).filter((entry) => kimiApiKey(entry));
      const raw = prepareKimiWrite(config, entries, t);
      await runMutationWithRecovery((assert) => saveKimi(entries, raw, assert), refetch);
    },
    [config, refetch, t]
  );

  const createProvider = useCallback(
    async (brand: ProviderBrand, input: ProviderEntryFormInput) => {
      const assertConnection = guardConfigConnection();
      setMutating(true);
      try {
        if (brand === 'openaiCompatibility') {
          await providersApi.createOpenAIProvider(buildOpenAIConfig(input));
        } else if (brand === 'kimi') {
          await persistKimi(input);
        }
        assertConnection();
        await refetch();
        assertConnection();
      } finally {
        setMutating(false);
      }
    },
    [persistKimi, refetch]
  );

  const updateProvider = useCallback(
    async (resource: ProviderResource, input: ProviderEntryFormInput) => {
      const assertConnection = guardConfigConnection();
      setMutating(true);
      try {
        const brand = resource.brand;
        const selector = resource.selector;
        if (brand === 'openaiCompatibility' && selector.brand === 'openaiCompatibility') {
          await providersApi.updateOpenAIProvider(
            selector.name,
            selector.index,
            buildOpenAIConfig(input, resource.raw as OpenAIProviderConfig)
          );
        } else if (brand === 'kimi') {
          await persistKimi(input);
        }
        assertConnection();
        await refetch();
        assertConnection();
      } finally {
        setMutating(false);
      }
    },
    [persistKimi, refetch]
  );

  const deleteProvider = useCallback(
    async (resource: ProviderResource) => {
      const assertConnection = guardConfigConnection();
      setMutating(true);
      try {
        const sel = resource.selector;
        if (sel.brand === 'openaiCompatibility') {
          await providersApi.deleteOpenAIProvider(
            sel.index,
            (resource.raw as OpenAIProviderConfig).source
          );
          const next = (config?.openaiCompatibility ?? []).filter(
            (item, index) => (item.sourceIndex ?? index) !== sel.index
          );
          updateConfigValue('openai-compatibility', next);
        } else if (sel.brand === 'kimi') {
          await runMutationWithRecovery(
            (assert) => saveKimi([], resource.raw as KimiRaw, assert),
            refetch
          );
        }
        assertConnection();
        await refetch();
        assertConnection();
      } finally {
        setMutating(false);
      }
    },
    [config, refetch, updateConfigValue]
  );

  const toggleDisabled = useCallback(
    async (resource: ProviderResource, disabled: boolean) => {
      const assertConnection = guardConfigConnection();
      setMutating(true);
      try {
        const brand = resource.brand;
        const selector = resource.selector;
        if (brand === 'openaiCompatibility' && selector.brand === 'openaiCompatibility') {
          await providersApi.updateOpenAIProviderDisabled(
            selector.index,
            disabled,
            (resource.raw as OpenAIProviderConfig).source
          );
        } else if (brand === 'kimi') {
          await runMutationWithRecovery(
            (assert) => toggleKimi(resource.raw as KimiRaw, disabled, assert),
            refetch
          );
        }
        assertConnection();
        await refetch();
        assertConnection();
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const mutateConnection = useCallback(
    async (write: () => Promise<unknown>) => {
      const assertConnection = guardConfigConnection();
      setMutating(true);
      try {
        await write();
        assertConnection();
        await refetch();
        assertConnection();
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  return {
    connected,
    saveNativeConnection: (family, section, draft) =>
      mutateConnection(() =>
        providersApi.saveNativeConnection(
          family,
          section?.source,
          draft.group,
          buildNativeConnectionMembers(family, section, draft.keys),
          draft.allDisabled
        )
      ),
    setConnectionDisabled: (family, section, disabled) =>
      mutateConnection(() => providersApi.setNativeGroupDisabled(family, section.source, disabled)),
    deleteNativeConnection: (family, source) =>
      mutateConnection(() => providersApi.deleteNativeGroup(family, source)),
    isPending,
    isFetching,
    isError: Boolean(errorMessage),
    errorMessage,
    snapshot,
    refetch,
    createProvider,
    updateProvider,
    deleteProvider,
    toggleDisabled,
    mutating,
  };
}
