import type { CSSProperties } from 'react';
import type { QuotaColumn } from '../view';

/** Shared with the column headings, so both line up. Narrow lists stack the parts. */
export const ROW_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-4 @4xl/quota:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_1.875rem]';
export const LIMITS_GRID =
  'grid min-w-0 gap-x-6 gap-y-3 grid-cols-2 @2xl/quota:grid-cols-3 @4xl/quota:grid-cols-(--quota-columns)';

/** How the limits of a list are laid out. */
export interface QuotaListLayout {
  /** The limits that have a place of their own. Null when every row only shows what it has. */
  columns: QuotaColumn[] | null;
  /** The names are above the columns, and manual resets have a narrow column at the end. */
  headed: boolean;
  /** Columns in one line, without the one for resets. */
  tracks: number;
}

export const limitsGridStyle = ({ headed, tracks }: QuotaListLayout) =>
  ({
    '--quota-columns': `repeat(${tracks}, minmax(0, 1fr))${headed ? ' 7rem' : ''}`,
  }) as CSSProperties;
