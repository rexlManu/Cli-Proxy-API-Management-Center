import { describe, expect, test } from 'bun:test';
import { filterPaletteItems, type PaletteItem } from '../src/components/common/paletteItems';

const item = (group: PaletteItem['group'], label: string, detail?: string): PaletteItem => ({
  id: `${group}:${label}`,
  group,
  label,
  detail,
  run: () => {},
});

const items = [
  item('models', 'claude-opus-5-6'),
  item('accounts', 'claude-user@example.com'),
  item('actions', 'Sign out'),
  item('pages', 'Quota'),
];
const labels = (query: string) => filterPaletteItems(items, query).map(({ label }) => label);

describe('command palette', () => {
  test('starts with pages and actions only', () => {
    expect(labels('')).toEqual(['Quota', 'Sign out']);
  });

  test('matches every word in any order and keeps the group order', () => {
    expect(labels('claude')).toEqual(['claude-user@example.com', 'claude-opus-5-6']);
    expect(labels('5-6 OPUS')).toEqual(['claude-opus-5-6']);
    expect(labels('opus quota')).toEqual([]);
  });

  test('caps each group so one cannot hide the others', () => {
    const many = Array.from({ length: 30 }, (_, i) => item('models', `gpt-${i}`));
    expect(filterPaletteItems([...many, item('pages', 'gpt page')], 'gpt')).toHaveLength(7);
  });
});
