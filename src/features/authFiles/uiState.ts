export const AUTH_FILES_SORT_MODES = ['default', 'az', 'priority'] as const;
export const AUTH_FILES_STATUS_FILTER_MODES = ['all', 'enabled', 'disabled', 'problem'] as const;

export type AuthFilesSortMode = (typeof AUTH_FILES_SORT_MODES)[number];
export type AuthFilesStatusFilterMode = (typeof AUTH_FILES_STATUS_FILTER_MODES)[number];

export type AuthFilesUiState = {
  filter: string;
  statusFilterMode: AuthFilesStatusFilterMode;
  search: string;
  sortMode: AuthFilesSortMode;
};

const AUTH_FILES_UI_STATE_KEY = 'authFilesPage.uiState';

export const isAuthFilesSortMode = (value: unknown): value is AuthFilesSortMode =>
  (AUTH_FILES_SORT_MODES as readonly unknown[]).includes(value);

export const isAuthFilesStatusFilterMode = (value: unknown): value is AuthFilesStatusFilterMode =>
  (AUTH_FILES_STATUS_FILTER_MODES as readonly unknown[]).includes(value);

/** The last filters on this device. Unknown or unreadable values fall back to "everything". */
export const readAuthFilesUiState = (): AuthFilesUiState => {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(AUTH_FILES_UI_STATE_KEY) ?? '{}');
    if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>;
  } catch {
    // Storage is blocked or holds something else.
  }
  const { filter, statusFilterMode, search, sortMode } = stored;
  return {
    filter: typeof filter === 'string' && filter.trim() ? filter : 'all',
    statusFilterMode: isAuthFilesStatusFilterMode(statusFilterMode) ? statusFilterMode : 'all',
    search: typeof search === 'string' ? search : '',
    sortMode: isAuthFilesSortMode(sortMode) ? sortMode : 'default',
  };
};

export const writeAuthFilesUiState = (state: AuthFilesUiState) => {
  try {
    localStorage.setItem(AUTH_FILES_UI_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
};
