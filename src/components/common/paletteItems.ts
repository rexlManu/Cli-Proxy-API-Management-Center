/** Items of the command palette and how a query filters them. */

import type { ReactNode } from 'react';

export const PALETTE_GROUPS = ['pages', 'actions', 'accounts', 'settings', 'models'] as const;
/** Keeps one large group from pushing the others out of view. */
export const PALETTE_GROUP_LIMIT = 6;

export interface PaletteItem {
  id: string;
  group: (typeof PALETTE_GROUPS)[number];
  label: string;
  /** Extra text that tells similar items apart. Also searched. */
  detail?: string;
  icon?: ReactNode;
  run: () => void;
}

/** Items that contain every typed word, grouped in a fixed order. */
export function filterPaletteItems(items: readonly PaletteItem[], query: string): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    if (words.length === 0) return item.group === 'pages' || item.group === 'actions';
    const text = `${item.label} ${item.detail ?? ''}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return PALETTE_GROUPS.flatMap((group) => {
    const inGroup = matches.filter((item) => item.group === group);
    return words.length === 0 ? inGroup : inGroup.slice(0, PALETTE_GROUP_LIMIT);
  });
}
