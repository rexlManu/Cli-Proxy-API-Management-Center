// Settings are one column of rows on the page. Render every section and check that no row sits
// inside another one, that no field appears twice, and that long values get the wide control.

import { describe, expect, mock, test } from 'bun:test';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_VISUAL_VALUES } from '@/types/visualConfig';

// bun resolves a CSS module to a path string; echo class names so the markup shows them.
mock.module(
  join(import.meta.dir, '../src/features/config/components/fields/Field.module.scss'),
  () => ({
    default: new Proxy({}, { get: (_, key) => (typeof key === 'string' ? key : undefined) }),
  })
);

const { I18nextProvider } = await import('react-i18next');
const { default: i18n } = await import('@/i18n');
const sections = {
  common: (await import('@/features/config/components/sections/SectionCommon')).SectionCommon,
  connectivity: (await import('@/features/config/components/sections/SectionConnectivity'))
    .SectionConnectivity,
  network: (await import('@/features/config/components/sections/SectionNetwork')).SectionNetwork,
  logging: (await import('@/features/config/components/sections/SectionLogging')).SectionLogging,
  streaming: (await import('@/features/config/components/sections/SectionStreaming'))
    .SectionStreaming,
  advanced: (await import('@/features/config/components/sections/SectionAdvanced')).SectionAdvanced,
} as Record<string, ComponentType<Record<string, unknown>>>;

const translations = i18n.cloneInstance({ lng: 'en' });
const render = (Section: ComponentType<Record<string, unknown>>, tlsEnable = false) =>
  renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n: translations },
      createElement(Section, {
        values: { ...DEFAULT_VISUAL_VALUES, tlsEnable },
        disabled: false,
        onChange: () => {},
      })
    )
  );

/** Every setting row with how many rows and lists it is nested in. */
function rowsOf(markup: string) {
  const open: string[] = [];
  const rows: { fieldId: string; classes: string[]; rows: number; lists: number }[] = [];
  for (const [tag, close] of markup.matchAll(/<(\/)?div\b[^>]*>/g)) {
    if (close) {
      open.pop();
      continue;
    }
    const classes = (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(' ');
    const fieldId = tag.match(/id="cfg-field-([^"]+)"/)?.[1];
    if (fieldId && classes.includes('row')) {
      rows.push({
        fieldId,
        classes,
        rows: open.filter((kind) => kind === 'row').length,
        lists: open.filter((kind) => kind === 'list').length,
      });
    }
    open.push(classes.includes('row') ? 'row' : classes.includes('list') ? 'list' : '');
  }
  return rows;
}

describe('setting layout', () => {
  for (const [name, Section] of Object.entries(sections)) {
    test(`${name}: rows are never nested and never repeated`, () => {
      const rows = rowsOf(render(Section, true));
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row).toMatchObject({ fieldId: row.fieldId, rows: 0, lists: 1 });
      }
      expect(new Set(rows.map((row) => row.fieldId)).size).toBe(rows.length);
    });
  }

  test('long values get the wide control, numbers the narrow one', () => {
    const sizeOf = (section: string, fieldId: string) =>
      rowsOf(render(sections[section], true))
        .find((row) => row.fieldId === fieldId)
        ?.classes.find((name) => name.startsWith('size_'));
    expect(sizeOf('common', 'proxyUrl')).toBe('size_lg');
    expect(sizeOf('connectivity', 'tlsCert')).toBe('size_lg');
    expect(sizeOf('advanced', 'googleUltraClientId')).toBe('size_lg');
    expect(sizeOf('common', 'port')).toBe('size_sm');
  });
});
