import { isRecord } from '@/utils/helpers';
import {
  PROVIDER_SORT_BY_VALUES,
  SORT_DIR_VALUES,
  type ProviderSortBy,
  type SortDir,
} from './types';

const PROVIDERS_UI_STATE_KEY = 'providersPage.uiState';

/** Only the order is remembered. A remembered search would hide entries on the next visit. */
export interface ProviderSort {
  sortBy: ProviderSortBy;
  sortDir: SortDir;
}

export const readProviderSort = (): ProviderSort => {
  let stored: unknown;
  try {
    stored = JSON.parse(window.localStorage.getItem(PROVIDERS_UI_STATE_KEY) ?? 'null');
  } catch {
    // Storage may be blocked, or hold something else.
  }
  const state = isRecord(stored) ? stored : {};
  return {
    sortBy: PROVIDER_SORT_BY_VALUES.find((value) => value === state.sortBy) ?? 'name',
    sortDir: SORT_DIR_VALUES.find((value) => value === state.sortDir) ?? 'asc',
  };
};

export const writeProviderSort = (sort: ProviderSort) => {
  try {
    window.localStorage.setItem(PROVIDERS_UI_STATE_KEY, JSON.stringify(sort));
  } catch {
    // The order is a convenience, so a failed write changes nothing.
  }
};
