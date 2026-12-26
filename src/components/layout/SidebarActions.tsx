import { useState } from 'react';
import {
  LanguagesIcon,
  LogOutIcon,
  MoonIcon,
  RefreshCwIcon,
  SunIcon,
  SunMoonIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ayane/dropdown-menu';
import { Spinner } from '@/components/ayane/spinner';
import { Tooltip } from '@/components/ui/Tooltip';
import { useAuthStore, useLanguageStore, useThemeStore } from '@/stores';
import type { Theme } from '@/types';
import { LANGUAGE_LABEL_KEYS, LANGUAGE_ORDER } from '@/utils/constants';
import { THEMES } from './themes';

const THEME_ICONS: Record<Theme, typeof SunIcon> = {
  auto: SunMoonIcon,
  light: SunIcon,
  dark: MoonIcon,
};

/** The sidebar's footer: refresh, language, theme, log out. */
export function SidebarActions({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const { t } = useTranslation();
  const logout = useAuthStore((state) => state.logout);
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const [refreshing, setRefreshing] = useState(false);
  const ThemeIcon = THEME_ICONS[theme];

  const refresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  return (
    <div className="flex items-center justify-between gap-1 group-data-collapsed/sidebar:flex-col">
      <Tooltip content={t('header.refresh_all')}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('header.refresh_all')}
          aria-busy={refreshing || undefined}
          onClick={() => void refresh()}
        >
          {refreshing ? <Spinner aria-hidden /> : <RefreshCwIcon />}
        </Button>
      </Tooltip>

      <DropdownMenu>
        <Tooltip content={t('language.switch')}>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={t('language.switch')} />}
          >
            <LanguagesIcon />
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent side="top" className="min-w-40">
          <DropdownMenuRadioGroup value={language} onValueChange={setLanguage}>
            {LANGUAGE_ORDER.map((option) => (
              <DropdownMenuRadioItem key={option} value={option} closeOnClick>
                {t(LANGUAGE_LABEL_KEYS[option])}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <Tooltip content={t('theme.switch')}>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={t('theme.switch')} />}
          >
            <ThemeIcon />
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent side="top" className="min-w-32">
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            {THEMES.map((option) => (
              <DropdownMenuRadioItem key={option} value={option} closeOnClick>
                {t(`theme.${option}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Tooltip content={t('header.logout')}>
        <Button variant="ghost" size="icon" aria-label={t('header.logout')} onClick={logout}>
          <LogOutIcon />
        </Button>
      </Tooltip>
    </div>
  );
}
