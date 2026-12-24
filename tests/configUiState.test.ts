import { describe, expect, test } from 'bun:test';
import {
  COMMON_FIELD_IDS,
  CONFIG_SECTION_IDS,
  CONFIG_TAB_IDS,
  FIELD_VALUE_KEYS,
} from '@/features/config/constants';
import {
  CONFIG_FIELD_SEARCH_INDEX,
  findConfigFieldById,
  searchConfigFields,
} from '@/features/config/searchIndex';
import {
  countSectionErrors,
  readSavedMode,
  readSavedSection,
  resolveDirtyTabs,
  resolveFieldEntries,
  resolveStatus,
  summarizeNames,
  type ConfigStatusInput,
} from '@/features/config/uiState';
import type { VisualConfigValidationErrors } from '@/types/visualConfig';
import { LANGUAGE_ORDER } from '@/utils/constants';

const statusInput = (overrides: Partial<ConfigStatusInput> = {}): ConfigStatusInput => ({
  disconnected: false,
  loading: false,
  loadFailed: false,
  yamlError: false,
  validationBlocked: false,
  saving: false,
  dirty: false,
  ...overrides,
});

describe('resolveStatus', () => {
  test('follows the legacy precedence chain top-down', () => {
    // disconnected > loading > load_failed > yaml_error > validation_blocked > saving > dirty > synced
    expect(resolveStatus(statusInput({ disconnected: true, loading: true })).key).toBe(
      'disconnected'
    );
    expect(resolveStatus(statusInput({ loading: true, loadFailed: true })).key).toBe('loading');
    expect(resolveStatus(statusInput({ loadFailed: true, yamlError: true })).key).toBe(
      'load_failed'
    );
    expect(resolveStatus(statusInput({ yamlError: true, validationBlocked: true })).key).toBe(
      'yaml_error'
    );
    expect(resolveStatus(statusInput({ validationBlocked: true, saving: true })).key).toBe(
      'validation_blocked'
    );
    expect(resolveStatus(statusInput({ saving: true, dirty: true })).key).toBe('saving');
    expect(resolveStatus(statusInput({ dirty: true })).key).toBe('dirty');
    expect(resolveStatus(statusInput()).key).toBe('synced');
  });

  test('every status resolves label keys that exist in en', async () => {
    const json = (await Bun.file('src/i18n/locales/en.json').json()) as Record<string, unknown>;
    const resolveKey = (path: string): unknown =>
      path.split('.').reduce<unknown>((node, part) => {
        if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
        return undefined;
      }, json);
    const inputs: Partial<ConfigStatusInput>[] = [
      { disconnected: true },
      { loading: true },
      { loadFailed: true },
      { yamlError: true },
      { validationBlocked: true },
      { saving: true },
      { dirty: true },
      {},
    ];
    for (const overrides of inputs) {
      const status = resolveStatus(statusInput(overrides));
      expect(typeof resolveKey(status.labelKey)).toBe('string');
    }
  });
});

describe('countSectionErrors', () => {
  test('buckets field errors by section and mirrors common-tab fields', () => {
    const errors: VisualConfigValidationErrors = {
      port: 'port_range',
      requestRetry: 'non_negative_integer',
      'streaming.keepaliveSeconds': 'non_negative_integer',
    };
    const counts = countSectionErrors(errors, false);
    expect(counts.connectivity).toBe(1);
    expect(counts.network).toBe(1);
    expect(counts.streaming).toBe(1);
    expect(counts.logging).toBe(0);
    expect(counts).not.toHaveProperty('quota');
    expect(counts.advanced).toBe(0);
    expect(counts.payload).toBe(0);
    // port 由常用 tab 渲染，同一错误在两个 tab 都要可见
    expect(counts.common).toBe(1);
  });

  test('payload flag adds one to the payload tab only', () => {
    const counts = countSectionErrors(undefined, true);
    expect(counts.payload).toBe(1);
    expect(counts.common).toBe(0);
    expect(counts.connectivity).toBe(0);
  });

  test('undefined error entries do not count', () => {
    const errors: VisualConfigValidationErrors = { port: undefined };
    const counts = countSectionErrors(errors, false);
    expect(counts.connectivity).toBe(0);
    expect(counts.common).toBe(0);
  });
});

describe('naming what changed', () => {
  test('value keys resolve to their fields once each, in page order', () => {
    const entries = resolveFieldEntries(new Set(['streaming.bootstrapRetries', 'port', 'debug']));
    expect(entries.map((entry) => entry.fieldId).sort()).toEqual([
      'debug',
      'port',
      'streamingBootstrapRetries',
    ]);
    expect(entries).toEqual(CONFIG_FIELD_SEARCH_INDEX.filter((entry) => entries.includes(entry)));
    expect(resolveFieldEntries(['not-a-real-key'])).toEqual([]);
  });

  test('names three fields and counts the rest', () => {
    expect(summarizeNames(['Port'])).toBe('Port');
    expect(summarizeNames(['Port', 'Host', 'Debug'])).toBe('Port, Host, Debug');
    expect(summarizeNames(['Port', 'Host', 'Debug', 'TLS', 'Proxy'])).toBe('Port, Host, Debug +2');
  });
});

describe('resolveDirtyTabs', () => {
  test('maps dirty value keys to their canonical sections', () => {
    const tabs = resolveDirtyTabs(new Set(['rmSecretKey', 'streaming.bootstrapRetries']));
    expect(tabs.has('connectivity')).toBe(true);
    expect(tabs.has('streaming')).toBe(true);
    expect(tabs.has('common')).toBe(false);
    expect(tabs.size).toBe(2);
  });

  test('a common field lights both the common tab and its canonical section', () => {
    const tabs = resolveDirtyTabs(new Set(['port']));
    expect(tabs.has('common')).toBe(true);
    expect(tabs.has('connectivity')).toBe(true);
    expect(tabs.size).toBe(2);

    expect([...resolveDirtyTabs(new Set(['quotaAntigravityCredits']))]).toEqual(['advanced']);
    expect(resolveDirtyTabs(new Set(['quotaSwitchProject', 'quotaSwitchPreviewModel'])).size).toBe(
      0
    );
  });

  test('unknown keys are ignored instead of crashing', () => {
    const tabs = resolveDirtyTabs(new Set(['not-a-real-key']));
    expect(tabs.size).toBe(0);
  });
});

describe('Antigravity credits UI and search', () => {
  test('removes the quota tab', () => {
    expect(CONFIG_TAB_IDS).not.toContain('quota');
    expect(CONFIG_SECTION_IDS).toHaveLength(6);
    expect(CONFIG_FIELD_SEARCH_INDEX.some((entry) => String(entry.sectionId) === 'quota')).toBe(
      false
    );
    for (const field of ['quotaSwitchProject', 'quotaSwitchPreviewModel']) {
      expect(findConfigFieldById(field)).toBeUndefined();
      expect(FIELD_VALUE_KEYS).not.toHaveProperty(field);
      expect(COMMON_FIELD_IDS).not.toContain(field);
    }
    for (const query of ['switch-project', 'switch-preview-model', 'quota-exceeded']) {
      expect(searchConfigFields(query, (key) => key)).toEqual([]);
    }
  });

  test('credits search targets Advanced in every locale', async () => {
    const entry = findConfigFieldById('quotaAntigravityCredits');
    expect(entry?.sectionId).toBe('advanced');
    expect(entry?.labelKey).toBe('config_management.visual.sections.advanced.antigravity_credits');
    for (const locale of LANGUAGE_ORDER) {
      const json = await Bun.file(`src/i18n/locales/${locale}.json`).json();
      const sections = json.config_management.visual.sections;
      expect(sections).not.toHaveProperty('quota');
      const translate = (key: string): string =>
        key === entry?.labelKey ? sections.advanced.antigravity_credits : key;
      for (const query of [sections.advanced.antigravity_credits, 'antigravity-credits']) {
        expect(searchConfigFields(query, translate)).toContainEqual(entry);
      }
    }
  });
});

describe('localStorage readers', () => {
  test('readSavedMode falls back to visual on unknown values', () => {
    expect(readSavedMode('source')).toBe('source');
    expect(readSavedMode('visual')).toBe('visual');
    expect(readSavedMode('full')).toBe('visual'); // 旧「简单/完整」值域不再合法
    expect(readSavedMode(null)).toBe('visual');
  });

  test('readSavedSection falls back to common on stale values', () => {
    expect(readSavedSection('quota')).toBe('common');
    expect(readSavedSection('payload')).toBe('payload');
    expect(readSavedSection('common')).toBe('common');
    expect(readSavedSection('server')).toBe('common'); // 历史分区 id 不再存在
    expect(readSavedSection(null)).toBe('common');
  });
});
