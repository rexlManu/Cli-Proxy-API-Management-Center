// Settings are rows in a sheet. Render every section and check that no row or sheet sits inside
// another one, that no field appears twice, and that long values get the wide control.

import { describe, expect, test } from 'bun:test';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { SectionAdvanced } from '@/features/config/components/sections/SectionAdvanced';
import { SectionCommon } from '@/features/config/components/sections/SectionCommon';
import { SectionConnectivity } from '@/features/config/components/sections/SectionConnectivity';
import { SectionLogging } from '@/features/config/components/sections/SectionLogging';
import { SectionNetwork } from '@/features/config/components/sections/SectionNetwork';
import { SectionStreaming } from '@/features/config/components/sections/SectionStreaming';
import { DEFAULT_VISUAL_VALUES } from '@/types/visualConfig';

const sections = {
  common: SectionCommon,
  connectivity: SectionConnectivity,
  network: SectionNetwork,
  logging: SectionLogging,
  streaming: SectionStreaming,
  advanced: SectionAdvanced,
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

/** Every setting row with how many rows, lists and sheets it is nested in. */
function rowsOf(markup: string) {
  const open: string[] = [];
  const rows: { fieldId: string; size?: string; rows: number; lists: number; sheets: number }[] =
    [];
  for (const [tag, close] of markup.matchAll(/<(\/)?(?:div|section)\b[^>]*>/g)) {
    if (close) {
      open.pop();
      continue;
    }
    const slot = tag.match(/data-slot="([^"]*)"/)?.[1] ?? '';
    const fieldId = tag.match(/id="cfg-field-([^"]+)"/)?.[1];
    if (fieldId && slot === 'setting-row') {
      const nestedIn = (kind: string) => open.filter((item) => item === kind).length;
      rows.push({
        fieldId,
        size: tag.match(/data-size="([^"]*)"/)?.[1],
        rows: nestedIn('setting-row'),
        lists: nestedIn('setting-list'),
        sheets: nestedIn('card'),
      });
    }
    open.push(slot);
  }
  return rows;
}

describe('setting layout', () => {
  for (const [name, Section] of Object.entries(sections)) {
    test(`${name}: rows are never nested and never repeated`, () => {
      const rows = rowsOf(render(Section, true));
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row).toMatchObject({ fieldId: row.fieldId, rows: 0, lists: 1, sheets: 1 });
      }
      expect(new Set(rows.map((row) => row.fieldId)).size).toBe(rows.length);
    });
  }

  test('long values get the wide control, numbers the narrow one', () => {
    const sizeOf = (section: string, fieldId: string) =>
      rowsOf(render(sections[section], true)).find((row) => row.fieldId === fieldId)?.size;
    expect(sizeOf('common', 'proxyUrl')).toBe('lg');
    expect(sizeOf('connectivity', 'tlsCert')).toBe('lg');
    expect(sizeOf('advanced', 'googleUltraClientId')).toBe('lg');
    expect(sizeOf('common', 'port')).toBe('sm');
  });
});
