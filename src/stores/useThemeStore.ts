import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { optionalLocalStorage } from '@/services/storage/optionalLocalStorage';
import type { Theme } from '@/types';
import { STORAGE_KEY_THEME } from '@/utils/constants';

type ResolvedTheme = 'light' | 'dark';

interface ThemeState {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  initializeTheme: () => () => void;
}

const systemPrefersDark = () => window.matchMedia('(prefers-color-scheme: dark)');

const resolveTheme = (theme: Theme): ResolvedTheme => {
  if (theme !== 'auto') return theme;
  return systemPrefersDark().matches ? 'dark' : 'light';
};

/** Dark is the default; `light` on <html> switches the tokens. */
const applyTheme = (resolved: ResolvedTheme) =>
  document.documentElement.classList.toggle('light', resolved === 'light');

/** Stored themes, including the former second light theme, `white`. */
export const readStoredTheme = (stored: unknown): Theme => {
  if (stored === 'white') return 'light';
  return stored === 'light' || stored === 'auto' ? stored : 'dark';
};

/** index.html applies the stored theme before the first paint; keep its script in step. */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      resolvedTheme: 'dark',

      setTheme: (theme) => {
        const resolvedTheme = resolveTheme(theme);
        applyTheme(resolvedTheme);
        set({ theme, resolvedTheme });
      },

      initializeTheme: () => {
        const sync = () => get().setTheme(get().theme);
        sync();
        const media = systemPrefersDark();
        media.addEventListener('change', sync);
        return () => media.removeEventListener('change', sync);
      },
    }),
    {
      storage: createJSONStorage(() => optionalLocalStorage),
      name: STORAGE_KEY_THEME,
      partialize: ({ theme }) => ({ theme }),
      merge: (persisted, current) => ({
        ...current,
        theme: readStoredTheme((persisted as Partial<ThemeState> | undefined)?.theme),
      }),
    }
  )
);
