import { afterEach, describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildProviderEntries } from '@/features/providers/resourceView';
import {
  buildProviderGroups,
  useProviderWorkbench,
} from '@/features/providers/useProviderWorkbench';
import { apiClient } from '@/services/api/client';
import { normalizeConfigResponse } from '@/services/api/transformers';
import { useConfigStore } from '@/stores';

/** Endpoints that used to have a sponsor form of their own, which hid their config entries. */
const FORMER_SPONSORS = [
  ['apikeyFun', 'https://ai.api.tm'],
  ['apikeyFun', 'https://slb.api.tm'],
  ['fennoAI', 'https://api.fenno.ai'],
  ['qiniuCloud', 'https://api.qnaigc.com'],
  ['qiniuCloud', 'https://api.modelink.ai'],
  ['aiCodeMirror', 'https://api.aicodemirror.ai'],
  ['aiCodeMirror', 'https://api.claudecode.net.cn'],
  ['modelgo', 'https://api.modelgo.ai'],
  ['code0', 'https://code0.ai'],
  ['claudeApi', 'https://gw.claudeapi.com'],
] as const;

type Families = Record<string, Record<string, unknown>[]>;

/** One entry per protocol, the way the sponsor forms saved them, plus fields the panel ignores. */
const sponsorConfig = (name: string, root: string): Families => {
  const group = (baseUrl: string, key: string) => ({
    'base-url': baseUrl,
    'future-field': { keep: true },
    models: [{ name: 'upstream', alias: 'local', future: 1 }],
    keys: [{ 'api-key': key, 'proxy-url': 'direct', future: 'key' }],
  });
  return {
    claude: [group(root, 'claude-key')],
    codex: [group(`${root}/v1`, 'codex-key')],
    gemini: [group(root, 'gemini-key')],
    'openai-compatibility': [{ name, ...group(`${root}/v1`, 'openai-key') }],
  };
};
const BRANDS = {
  claude: 'claude',
  codex: 'codex',
  gemini: 'gemini',
  openaiCompatibility: 'openai-compatibility',
} as const;

const originals = {
  get: apiClient.get,
  getRaw: apiClient.getRaw,
  put: apiClient.put,
  captureConnection: apiClient.captureConnection,
};
afterEach(() => {
  Object.assign(apiClient, originals);
  useConfigStore.getState().clearCache();
});

function setup(initial: Families) {
  let families = structuredClone(initial);
  const data = () => ({ 'api-keys': structuredClone(families) });
  Object.assign(apiClient, {
    captureConnection: () => apiClient,
    get: async () => data(),
    getRaw: async () => ({ data: data(), headers: { etag: '"v"' } }),
    put: async (url: string, value: Record<string, unknown>[]) => {
      families = { ...families, [url.split('/').pop()!]: structuredClone(value) };
    },
  });
  let workbench!: ReturnType<typeof useProviderWorkbench>;
  const Harness = () => {
    workbench = useProviderWorkbench();
    return null;
  };
  renderToStaticMarkup(createElement(Harness));
  const entry = (brand: string) =>
    buildProviderEntries(buildProviderGroups(normalizeConfigResponse(data())), new Map()).find(
      (candidate) => candidate.brand === brand
    )!;
  return { workbench, entry, families: () => families };
}

describe('entries of removed sponsors', () => {
  test.each(FORMER_SPONSORS)('%s at %s is listed under its normal types', (name, root) => {
    const config = normalizeConfigResponse({ 'api-keys': sponsorConfig(name, root) });
    const entries = buildProviderEntries(buildProviderGroups(config), new Map());
    expect(entries.map((entry) => entry.brand).sort()).toEqual([
      'claude',
      'codex',
      'gemini',
      'openaiCompatibility',
    ]);
    for (const entry of entries) {
      expect(entry).toMatchObject({ keyCount: 1, modelCount: 1, enabled: true });
      expect(entry.endpoint).toStartWith(root);
      // The full config entry stays attached, so the normal editors can change it.
      expect(Boolean(entry.section) !== Boolean(entry.resource)).toBe(true);
    }
  });

  test('several entries of one former sponsor all stay visible', () => {
    const [name, root] = FORMER_SPONSORS[0];
    const { codex } = sponsorConfig(name, root);
    const pool = { ...codex[0], keys: [{ 'api-key': 'a' }, { 'api-key': 'b' }] };
    const config = normalizeConfigResponse({ 'api-keys': { codex: [...codex, pool, ...codex] } });
    const entries = buildProviderEntries(buildProviderGroups(config), new Map());
    expect(entries.map((entry) => entry.keyCount)).toEqual([1, 2, 1]);
  });

  for (const [brand, family] of Object.entries(BRANDS)) {
    const [name, root] = FORMER_SPONSORS[2];
    const original = sponsorConfig(name, root);

    test(`${brand}: switching off and on again restores the exact entry`, async () => {
      const { workbench, entry, families } = setup(original);
      const toggle = async (disabled: boolean) => {
        const { section, resource } = entry(brand);
        if (section) await workbench.setConnectionDisabled(brand as 'claude', section, disabled);
        else await workbench.toggleDisabled(resource!, disabled);
      };
      await toggle(true);
      expect(entry(brand).enabled).toBe(false);
      await toggle(false);
      expect(entry(brand).enabled).toBe(true);
      const [restored] = families()[family];
      // Compatible providers keep an explicit "disabled: false".
      if (brand === 'openaiCompatibility') expect(restored.disabled).toBe(false);
      delete restored.disabled;
      expect(restored).toEqual(original[family][0]);
    });

    test(`${brand}: editing changes one field and keeps unknown ones`, async () => {
      const { workbench, entry, families } = setup(original);
      const { section, resource } = entry(brand);
      const input = {
        apiKey: '',
        name: 'renamed',
        baseUrl: `${root}/v1`,
        proxyUrl: '',
        prefix: '',
        disabled: false,
        models: [{ sourceIndex: 0, name: 'upstream', alias: 'local' }],
        headers: [],
        excludedModelsText: '',
        apiKeyEntries: [
          { sourceIndex: 0, apiKey: '', existingApiKey: 'openai-key', proxyUrl: 'direct' },
        ],
      };
      if (section) {
        await workbench.saveNativeConnection(brand as 'claude', section, {
          group: { ...section.source.group, name: 'renamed' },
          keys: section.members.map((member) => ({ resource: member, input, unchanged: true })),
        });
      } else {
        await workbench.updateProvider(resource!, input);
      }
      expect(families()[family][0]).toMatchObject({ ...original[family][0], name: 'renamed' });
    });

    test(`${brand}: deleting removes this entry and nothing else`, async () => {
      const { workbench, entry, families } = setup(original);
      const { section, resource } = entry(brand);
      if (section) await workbench.deleteNativeConnection(brand as 'claude', section.source);
      else await workbench.deleteProvider(resource!);
      expect(families()).toEqual({ ...original, [family]: [] });
    });
  }
});
