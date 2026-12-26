import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import en from '@/i18n/locales/en.json';
import { normalizeConfigResponse } from '@/services/api/transformers';
import { buildProviderGroups } from '@/features/providers/useProviderWorkbench';
import {
  buildProviderEntries,
  selectVisibleEntries,
  type ProviderEntry,
} from '@/features/providers/resourceView';
import { ProviderRow } from '@/features/providers/components/ProviderRow';

const i18n = createInstance();
await i18n.init({ lng: 'en', resources: { en: { translation: en } } });
const config = normalizeConfigResponse({
  'api-keys': {
    codex: [
      {
        name: 'West',
        'base-url': 'https://user:fixture-pass@west.invalid/v1?key=fixture-token',
        prefix: 'fixture-routing-prefix',
        keys: [{ 'api-key': 'fixture-one-credential' }, { 'api-key': 'fixture-two-credential' }],
      },
      { name: 'Empty', keys: [] },
      { name: 'West', keys: [{ 'api-key': 'fixture-three-credential' }] },
    ],
  },
});
const families = buildProviderGroups(config);
const group = families.find((g) => g.id === 'codex')!;
const sections = group.nativeSections!;
const query = {
  filter: '',
  sortBy: 'name',
  sortDir: 'asc',
  selectedModels: new Set<string>(),
} as const;
const usage = new Map();
const entries = buildProviderEntries(families, usage);
const noop = () => {};

describe('native workbench', () => {
  test('keeps empty and same-name groups separate, without changing compatible providers', () => {
    expect(sections.map((section) => [section.source.groupIndex, section.members.length])).toEqual([
      [0, 2],
      [1, 0],
      [2, 1],
    ]);
    expect(families.find((g) => g.id === 'openaiCompatibility')?.nativeSections).toBeUndefined();
    expect(families.find((g) => g.id === 'kimi')?.nativeSections).toBeUndefined();
  });
  test('lists every connection once with its key counts, including empty connections', () => {
    expect(entries.map((entry) => [entry.title, entry.keyCount, entry.enabled])).toEqual([
      ['West', 2, true],
      ['Empty', 0, false],
      ['West', 1, true],
    ]);
  });

  test('matches by member without dropping siblings, and includes matching empty connections', () => {
    const find = (filter: string) => selectVisibleEntries(entries, { ...query, filter }, usage);
    expect(find('wEsT').map((entry) => entry.members.length)).toEqual([2, 1]);
    expect(find('fixture-two').map((entry) => entry.members.map((m) => m.originalIndex))).toEqual([
      [0, 1],
    ]);
    expect(find('').map((entry) => entry.title)).toEqual(['Empty', 'West', 'West']);
    expect(find('EMPTY').map((entry) => entry.title)).toEqual(['Empty']);
    expect(find('absent')).toEqual([]);
  });

  test('a row opens the editor by name, switches its keys and keeps deletion in the menu', () => {
    const rows = entries.map((entry) => renderRow(entry));
    const textOf = (row: string) => row.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(textOf(rows[0])).toContain('West');
    expect(rows[0]).toContain('https://west.invalid/v1');
    expect(textOf(rows[0])).toContain('2 keys');
    expect(textOf(rows[1])).toContain('0 keys');
    expect(textOf(rows[2])).toContain('1 key');
    for (const [index, row] of rows.entries()) {
      const title = entries[index].title;
      expect(row).toContain(`>${title}</button>`);
      expect(row).toContain(`aria-label="Actions for ${title}"`);
      expect(row).toContain('aria-haspopup="menu"');
      expect(row).toContain('type="checkbox"');
      expect(textOf(row)).not.toContain(en.providersPage.actions.delete);
      // Zero models are the default and stay off the row.
      expect(textOf(row)).not.toContain('model');
    }
    // An empty connection has nothing to switch.
    expect(rows[1]).toMatch(/<span[^>]*role="switch"[^>]*aria-disabled="true"/);
    expect(rows[0]).not.toMatch(/<span[^>]*role="switch"[^>]*aria-disabled="true"/);
    for (const secret of [
      'fixture-pass',
      'fixture-token',
      'fixture-one-credential',
      'fixture-two-credential',
      'fixture-three-credential',
    ]) {
      expect(rows.join('')).not.toContain(secret);
    }
  });

  test('editing and switching lock while a change is being saved', () => {
    const html = renderRow(entries[0], true);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>West<\/button>/);
    expect(html).toMatch(/<span[^>]*role="switch"[^>]*aria-disabled="true"/);
  });
});

function renderRow(entry: ProviderEntry, disableMutations = false) {
  return renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(ProviderRow, {
        entry,
        disableMutations,
        onEdit: noop,
        onDetails: noop,
        onDelete: noop,
        onToggle: noop,
      })
    )
  );
}
