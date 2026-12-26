import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from '@/hooks/motion';

const MOTION_ID = 'routing-reorder';

interface Place {
  left: number;
  top: number;
}

/**
 * Rows travel from their old place to their new one when `order` changes (FLIP). Places are kept
 * relative to the container, so scrolling in between does not count as movement.
 */
export function useReorderMotion(
  containerRef: RefObject<HTMLElement | null>,
  selector: string,
  keyOf: (row: HTMLElement) => string | undefined,
  order: string
) {
  const placesRef = useRef(new Map<string, Place>());
  const orderRef = useRef(order);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const moved = orderRef.current !== order;
    orderRef.current = order;
    const origin = container.getBoundingClientRect();
    const placeOf = (row: HTMLElement): Place => {
      const rect = row.getBoundingClientRect();
      return { left: rect.left - origin.left, top: rect.top - origin.top };
    };
    const places = new Map<string, Place>();
    for (const row of container.querySelectorAll<HTMLElement>(selector)) {
      const key = keyOf(row);
      if (!key) continue;
      const running = row.getAnimations().find((animation) => animation.id === MOTION_ID);
      const previous = placesRef.current.get(key);
      if (running && !moved) {
        // Mid-flight and nothing new: the target it is heading for is already stored.
        if (previous) places.set(key, previous);
        continue;
      }
      const shown = placeOf(row);
      running?.cancel();
      const next = running ? placeOf(row) : shown;
      places.set(key, next);
      if (!moved || !previous || prefersReducedMotion()) continue;
      // An interrupted row continues from where it is on screen, not from where it was heading.
      const x = previous.left + (shown.left - next.left) - next.left;
      const y = previous.top + (shown.top - next.top) - next.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      // Sheets are translucent: a travelling row is opaque, so it does not mix with those it passes.
      const backgroundColor = 'var(--solid-1)';
      const from = { transform: `translate(${x}px, ${y}px)`, backgroundColor };
      row.animate([from, { transform: 'none', backgroundColor }], {
        id: MOTION_ID,
        duration: 260,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
    }
    placesRef.current = places;
  });
}
