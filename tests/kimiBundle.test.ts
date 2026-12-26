import { describe, expect, spyOn, test } from 'bun:test';
import { createInstance } from 'i18next';
import en from '@/i18n/locales/en.json';
import { normalizeConfigResponse } from '@/services/api/transformers';
import { KIMI_ANTHROPIC_BASE_URL, KIMI_OPENAI_BASE_URL } from '@/features/providers/kimi';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { apiClient } from '@/services/api/client';
import { providersApi } from '@/services/api/providers';
import {
  buildProviderGroups,
  useProviderWorkbench,
} from '@/features/providers/useProviderWorkbench';
import { prepareKimiWrite, resolveKimiBundle } from '@/features/providers/kimiBundle';

const kimiConfig = (codexKeys: string[][]) =>
  normalizeConfigResponse({
    'api-keys': {
      codex: codexKeys.map((keys) => ({
        'base-url': KIMI_OPENAI_BASE_URL,
        keys: keys.map((key) => ({ 'api-key': key })),
      })),
      claude: [{ 'base-url': KIMI_ANTHROPIC_BASE_URL, keys: [{ 'api-key': 'claude-fixture' }] }],
    },
  });

const i18n = createInstance();
await i18n.init({ lng: 'en', resources: { en: { translation: en } } });

describe('Kimi bundle', () => {
  test('leaves entries it cannot edit under their own provider type', () => {
    const config = normalizeConfigResponse({
      'api-keys': {
        'openai-compatibility': [
          {
            name: 'kimi',
            'base-url': KIMI_OPENAI_BASE_URL,
            keys: [{ 'api-key': 'first' }, { 'api-key': 'second' }],
          },
        ],
      },
    });
    expect(resolveKimiBundle(config).bundle.openai).toEqual([]);
    const groups = buildProviderGroups(config);
    expect(groups.find((group) => group.id === 'openaiCompatibility')?.resources).toHaveLength(1);
    expect(groups.find((group) => group.id === 'kimi')?.resources).toEqual([]);
  });

  test('shows a claimed entry once, as Kimi', () => {
    const groups = buildProviderGroups(kimiConfig([['only']]));
    expect(groups.find((group) => group.id === 'kimi')?.resources).toHaveLength(1);
    for (const id of ['codex', 'claude']) {
      expect(groups.find((group) => group.id === id)?.nativeSections).toEqual([]);
    }
  });

  test('rejects submissions containing an ambiguous protocol, including mixed submissions', () => {
    const config = kimiConfig([['first'], ['second']]);
    const groups = buildProviderGroups(config);
    expect(groups.find((group) => group.id === 'kimi')?.ambiguousProtocols).toEqual(['codex']);
    expect(groups.find((group) => group.id === 'codex')?.nativeSections).toHaveLength(2);
    expect(() => prepareKimiWrite(config, [{ protocol: 'codex' }], i18n.t)).toThrow(
      'Several entries use'
    );
    expect(() =>
      prepareKimiWrite(config, [{ protocol: 'claude' }, { protocol: 'codex' }], i18n.t)
    ).toThrow(en.providersPage.kimi.protocols.codex);
    // A different protocol can still be added; ambiguous native groups are not mutation targets.
    const raw = prepareKimiWrite(config, [{ protocol: 'openai' }, { protocol: 'claude' }], i18n.t);
    expect(raw.codex).toEqual([]);
    expect(raw.claude).toHaveLength(1);
    expect(raw.openai).toEqual([]);
  });

  test('counts only eligible singleton groups, not keys from native connection pools', () => {
    const entries = [{ protocol: 'codex' }] as const;
    const pool = ['pooled-a', 'pooled-b'];
    expect(prepareKimiWrite(kimiConfig([pool]), entries, i18n.t).codex).toEqual([]);
    const raw = prepareKimiWrite(kimiConfig([pool, ['singleton']]), entries, i18n.t);
    expect(raw.codex.map(({ config }) => config.apiKey)).toEqual(['singleton']);
  });
});

test.each(['save', 'delete', 'toggle'] as const)(
  'Kimi %s stops before the next protocol when the connection revision changes',
  async (operation) => {
    let workbench!: ReturnType<typeof useProviderWorkbench>;
    function Harness() {
      workbench = useProviderWorkbench();
      return null;
    }
    renderToStaticMarkup(createElement(Harness));
    const resource = buildProviderGroups(kimiConfig([['codex-fixture']])).find(
      (group) => group.id === 'kimi'
    )!.resources[0];
    const form = {
      apiKey: 'fixture',
      name: '',
      baseUrl: '',
      prefix: '',
      proxyUrl: '',
      disabled: false,
      models: [],
      headers: [],
      excludedModelsText: '',
    };
    let revision = 1;
    const session = spyOn(apiClient, 'getConnectionRevision').mockImplementation(() => revision);
    const [first, second] = (
      {
        save: ['createCodexConfig', 'createClaudeConfig'],
        delete: ['deleteCodexConfig', 'deleteClaudeConfig'],
        toggle: ['updateCodexConfig', 'updateClaudeConfig'],
      } as const
    )[operation];
    const firstWrite = spyOn(providersApi, first).mockImplementation(async () => {
      revision++;
      return { groups: [], groupIndex: 0, group: {} };
    });
    const nextWrite = spyOn(providersApi, second).mockRejectedValue(new Error('unexpected write'));
    try {
      const action =
        operation === 'save'
          ? workbench.createProvider('kimi', {
              ...form,
              kimiKeys: [
                { ...form, protocol: 'codex' },
                { ...form, protocol: 'claude' },
              ],
            })
          : operation === 'delete'
            ? workbench.deleteProvider(resource)
            : workbench.toggleDisabled(resource, true);
      await expect(action).rejects.toMatchObject({ name: 'AbortError' });
      expect(firstWrite).toHaveBeenCalledTimes(1);
      expect(nextWrite).not.toHaveBeenCalled();
    } finally {
      session.mockRestore();
      firstWrite.mockRestore();
      nextWrite.mockRestore();
    }
  }
);
