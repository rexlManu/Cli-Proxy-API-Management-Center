import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from '@/hooks/motion';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const MOVE_MS = 240;
const ENTER_MS = 180;
const LEAVE_MS = 130;
/** What follows the list waits until the rows that left are almost gone. */
const FOLLOW_DELAY_MS = 80;

type Row = { element: HTMLElement; top: number; height: number };

/**
 * Rows of `listRef` travel to their new place, rows that left fade out in `ghostRef`, and what
 * stands below the list's panel follows its new height.
 *
 * Children need a `data-row-key`. Only a change of `order` animates, and only rows on screen,
 * so the cost does not grow with the list. Moves are additive: a second change blends in.
 */
export function useRowMotion(
  listRef: RefObject<HTMLElement | null>,
  ghostRef: RefObject<HTMLElement | null>,
  order: string
) {
  const previous = useRef<{
    order: string;
    width: number;
    height: number;
    rows: Map<string, Row>;
  } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      previous.current = null;
      return;
    }

    const width = list.clientWidth;
    const height = list.offsetHeight;
    const rows = new Map<string, Row>();
    for (const child of list.children) {
      const element = child as HTMLElement;
      const key = element.dataset.rowKey;
      if (key) rows.set(key, { element, top: element.offsetTop, height: element.offsetHeight });
    }
    const before = previous.current;
    previous.current = { order, width, height, rows };
    if (!before || before.order === order || before.width !== width) return;

    const listTop = list.getBoundingClientRect().top;
    const visible = (row: Pick<Row, 'top' | 'height'>) =>
      listTop + row.top + row.height > 0 && listTop + row.top < window.innerHeight;
    const reduced = prefersReducedMotion();

    rows.forEach((row, key) => {
      const old = before.rows.get(key);
      if (!old) {
        if (visible(row)) {
          row.element.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: ENTER_MS,
            easing: 'ease-out',
          });
        }
        return;
      }
      const distance = old.top - row.top;
      if (reduced || distance === 0 || (!visible(old) && !visible(row))) return;
      row.element.animate(
        [{ transform: `translateY(${distance}px)` }, { transform: 'translateY(0)' }],
        { duration: MOVE_MS, easing: EASE, composite: 'add' }
      );
    });

    const shift = before.height - height;
    if (shift !== 0 && !reduced) {
      let follower = list.parentElement?.nextElementSibling;
      for (; follower; follower = follower.nextElementSibling) {
        follower.animate(
          [{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0)' }],
          { duration: MOVE_MS, delay: FOLLOW_DELAY_MS, easing: EASE, fill: 'backwards' }
        );
      }
    }

    const ghosts = ghostRef.current;
    if (!ghosts) return;
    before.rows.forEach((row, key) => {
      if (rows.has(key) || !visible(row)) return;
      const ghost = row.element.cloneNode(true) as HTMLElement;
      ghost.inert = true;
      ghost.style.position = 'absolute';
      ghost.style.insetInline = '0';
      ghost.style.top = `${row.top}px`;
      ghost.style.height = `${row.height}px`;
      ghosts.append(ghost);
      const leaving = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: LEAVE_MS,
        easing: 'ease-in',
        fill: 'forwards',
      });
      leaving.onfinish = () => ghost.remove();
      leaving.oncancel = () => ghost.remove();
    });
  });
}
