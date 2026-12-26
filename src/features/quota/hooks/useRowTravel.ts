import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/hooks/motion';

const DURATION_MS = 240;
const EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Moves the children with a `data-travel-key` from their old place to the new one whenever
 * `order` changes, so sorting and grouping read as movement and not as a new list.
 */
export function useRowTravel<T extends HTMLElement>(order: string) {
  const ref = useRef<T>(null);
  const tops = useRef(new Map<string, number>());
  const previousOrder = useRef(order);

  useLayoutEffect(() => {
    const travel = previousOrder.current !== order && !prefersReducedMotion();
    previousOrder.current = order;
    const next = new Map<string, number>();
    ref.current?.querySelectorAll<HTMLElement>(':scope > [data-travel-key]').forEach((row) => {
      const key = row.dataset.travelKey ?? '';
      const from = tops.current.get(key);
      const to = row.offsetTop;
      next.set(key, to);
      if (!travel || from === undefined || from === to) return;
      row.animate([{ transform: `translateY(${from - to}px)` }, { transform: 'none' }], {
        duration: DURATION_MS,
        easing: EASING,
      });
    });
    tops.current = next;
  });

  return ref;
}
