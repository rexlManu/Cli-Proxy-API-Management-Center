import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/hooks/motion';

const TRAVEL_MS = 240;

/**
 * Rows travel to their new place after sorting, adding, deleting or unfolding.
 * Put the ref on the list and `data-row={id}` on its direct children.
 */
export function useRowTravel<T extends HTMLElement>() {
  const listRef = useRef<T>(null);
  const layoutRef = useRef<{ width: number; tops: Map<string, number> } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      layoutRef.current = null;
      return;
    }
    const rows = [...list.querySelectorAll<HTMLElement>(':scope > [data-row]')];
    const width = list.clientWidth;
    const tops = new Map(rows.map((row) => [row.dataset.row ?? '', row.offsetTop]));
    const previous = layoutRef.current;
    layoutRef.current = { width, tops };
    // A resized window moves every row at once, which is not a change worth showing.
    if (!previous || previous.width !== width || prefersReducedMotion()) return;
    for (const row of rows) {
      const from = previous.tops.get(row.dataset.row ?? '');
      if (from === undefined || from === row.offsetTop) continue;
      row.animate([{ transform: `translateY(${from - row.offsetTop}px)` }, { transform: 'none' }], {
        duration: TRAVEL_MS,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
    }
  });

  return listRef;
}
