import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import en from '@/i18n/locales/en.json';
import type { ProviderRecentUsageMap } from '@/components/providers/utils';
import {
  claudeToResource,
  geminiToResource,
  openaiToResource,
} from '@/features/providers/adapters';
import { ProviderPicker } from '@/features/providers/components/ProviderPicker';
import { ProviderRow } from '@/features/providers/components/ProviderRow';
import { PROVIDER_BRAND_ORDER } from '@/features/providers/descriptors';
import { FormDisclosure } from '@/features/providers/sheets/forms/FormSection';
import {
  buildProviderEntries,
  collectModels,
  findEntryToEdit,
  matchesResourceFilter,
  selectVisibleEntries,
} from '@/features/providers/resourceView';
import type { ProviderGroup, ProviderResource } from '@/features/providers/types';
import { buildProviderGroups } from '@/features/providers/useProviderWorkbench';
import { normalizeConfigResponse } from '@/services/api/transformers';

const i18n = createInstance();
await i18n.init({ lng: 'en', resources: { en: { translation: en } } });
const render = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n }, element));

const emptyUsage: ProviderRecentUsageMap = new Map();

const gemini = (overrides: Record<string, unknown>, index: number) =>
  geminiToResource({ apiKey: `AIzaSyFIXTURE${index}`, ...overrides }, index);

const alpha = gemini(
  {
    baseUrl: 'https://alpha.example.com',
    prefix: 'team',
    priority: 5,
    models: [{ name: 'gemini-pro' }],
    source: { group: { name: 'alpha' } },
  },
  0
);
const beta = gemini(
  {
    baseUrl: 'https://beta.example.com',
    priority: 1,
    models: [{ name: 'gemini-flash' }],
    source: { group: { name: 'beta' } },
  },
  1
);
const disabled = gemini({ excludedModels: ['*'], source: { group: { name: 'gamma' } } }, 2);

const group = (id: ProviderGroup['id'], resources: ProviderResource[] = []): ProviderGroup => ({
  id,
  resources,
});
const entriesOf = (...groups: ProviderGroup[]) => buildProviderEntries(groups, emptyUsage);

describe('provider list logic', () => {
  test('filter matches identity, endpoint and prefix case-insensitively', () => {
    expect(matchesResourceFilter(alpha, '')).toBe(true);
    expect(matchesResourceFilter(alpha, 'ALPHA.example')).toBe(true);
    expect(matchesResourceFilter(alpha, 'team')).toBe(true);
    expect(matchesResourceFilter(beta, 'team')).toBe(false);
  });

  test('visible entries apply text and model filters, then a stable sort', () => {
    const entries = entriesOf(group('gemini', [beta, alpha, disabled]));
    const query = { filter: '', selectedModels: new Set<string>(), sortBy: 'name', sortDir: 'asc' };
    const titles = (patch: object) =>
      selectVisibleEntries(entries, { ...query, ...patch } as never, emptyUsage).map(
        (entry) => entry.title
      );
    expect(titles({})).toEqual(['alpha', 'beta', 'gamma']);
    expect(titles({ sortDir: 'desc' })).toEqual(['gamma', 'beta', 'alpha']);
    expect(titles({ sortBy: 'priority', sortDir: 'desc' })).toEqual(['alpha', 'beta', 'gamma']);
    expect(titles({ selectedModels: new Set(['gemini-flash']) })).toEqual(['beta']);
    expect(titles({ filter: 'alpha', selectedModels: new Set(['gemini-flash']) })).toEqual([]);
    expect(titles({ filter: 'gemini' })).toHaveLength(3);
    expect(collectModels(entries)).toEqual(['gemini-flash', 'gemini-pro']);
  });

  test('provider types without entries add nothing to the list', () => {
    expect(buildProviderEntries(buildProviderGroups({}), emptyUsage)).toEqual([]);
  });

  test('a connection without a name is titled by its host, never by its credentials', () => {
    const config = normalizeConfigResponse({
      'api-keys': {
        claude: [
          { 'base-url': 'https://user:secret@relay.example/v1?key=token', keys: [] },
          { keys: [{ 'api-key': 'fixture' }] },
        ],
      },
    });
    const entries = buildProviderEntries(buildProviderGroups(config), emptyUsage);
    expect(entries.map((entry) => [entry.title, entry.endpoint])).toEqual([
      ['relay.example', 'https://relay.example/v1'],
      ['#2', null],
    ]);
  });

  test('models set on single keys count for their connection', () => {
    const config = normalizeConfigResponse({
      'api-keys': {
        codex: [{ keys: [{ 'api-key': 'a', models: [{ name: 'one' }] }, { 'api-key': 'b' }] }],
      },
    });
    const [entry] = buildProviderEntries(buildProviderGroups(config), emptyUsage);
    expect(entry.modelCount).toBe(1);
  });
});

describe('provider row', () => {
  const row = (resource: ProviderResource, patch: object = {}) =>
    render(
      createElement(ProviderRow, {
        entry: { ...entriesOf(group(resource.brand, [resource]))[0], ...patch },
        disableMutations: false,
        onEdit: () => {},
        onDetails: () => {},
        onDelete: () => {},
        onToggle: () => {},
      })
    );
  const router = openaiToResource(
    {
      name: 'router',
      baseUrl: 'https://router.example.com/v1',
      apiKeyEntries: [{ apiKey: 'sk-one' }, { apiKey: 'sk-two' }],
      models: [{ name: 'm' }],
    },
    0
  );

  test('shows name, type, endpoint, keys, models, switch and one named menu', () => {
    const html = row(router);
    expect(html).toMatch(/<div role="listitem" aria-labelledby="([^"]+)"[\s\S]*<button id="\1"/);
    for (const text of ['router', 'OpenAI Compatible', 'https://router.example.com/v1']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('2 keys');
    expect(html).toContain('1 model<');
    expect(html).toContain(' checked=""');
    expect(html.match(/aria-haspopup="menu"/g)).toHaveLength(1);
  });

  test('a disabled entry only turns its switch off', () => {
    const html = row(openaiToResource({ ...(router.raw as object), disabled: true } as never, 0));
    expect(html).not.toContain(' checked=""');
    expect(html).toContain('2 keys');
  });

  test('claude without a base URL shows the official endpoint', () => {
    expect(row(claudeToResource({ apiKey: 'sk-ant-fixture' }, 0))).toContain(
      'https://api.anthropic.com'
    );
  });

  test('only a clearly failing entry reports its request health', () => {
    const health = (totalSuccess: number, totalFailure: number) => ({
      usage: {
        success: totalSuccess,
        failure: totalFailure,
        statusData: {
          blocks: [],
          blockDetails: [],
          totalSuccess,
          totalFailure,
          successRate: (100 * totalSuccess) / (totalSuccess + totalFailure),
        },
      },
    });
    expect(row(router, health(99, 1))).not.toContain('failed');
    expect(row(router, health(3, 7))).toContain('7 of 10 recent requests failed');
  });
});

describe('provider picker', () => {
  test('offers every provider type once, without links or recommendations', () => {
    const html = render(createElement(ProviderPicker, { onPick: () => {} }));
    expect(html.match(/<button/g)).toHaveLength(PROVIDER_BRAND_ORDER.length);
    for (const brand of PROVIDER_BRAND_ORDER) {
      expect(html).toContain(en.providersPage.providerNames[brand]);
    }
    expect(html).not.toContain('<a ');
  });

  test('Kimi keeps one bundle, every other type can have several entries', () => {
    const config = normalizeConfigResponse({
      'api-keys': {
        claude: [
          { 'base-url': 'https://api.moonshot.ai/anthropic', keys: [{ 'api-key': 'kimi' }] },
          { name: 'mine', keys: [{ 'api-key': 'claude' }] },
        ],
      },
    });
    const entries = buildProviderEntries(buildProviderGroups(config), emptyUsage);
    expect(entries.map((entry) => entry.title)).toEqual(['mine', 'Kimi']);
    expect(findEntryToEdit(entries, 'kimi')?.title).toBe('Kimi');
    expect(findEntryToEdit(entries, 'claude')).toBeUndefined();
    expect(findEntryToEdit([], 'kimi')).toBeUndefined();
  });
});

describe('form disclosure', () => {
  test('keeps collapsed content in the DOM and summarises with a count', () => {
    const html = render(createElement(FormDisclosure, { label: 'Models', count: 3 }, 'inner'));
    expect(html).toMatch(/^<details/);
    expect(html).not.toContain(' open=""');
    expect(html).toContain('>Models</span>');
    expect(html).toContain('>3</span>');
    expect(html).toContain('inner');
    expect(
      render(createElement(FormDisclosure, { label: 'Keys', defaultOpen: true }, 'x'))
    ).toContain(' open=""');
  });
});
