import { LanguagesIcon, MoonIcon, SunIcon, SunMoonIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ayane/dropdown-menu';
import { THEMES } from '@/components/layout/themes';
import { useLanguageStore, useThemeStore } from '@/stores';
import type { Theme } from '@/types';
import { LANGUAGE_LABEL_KEYS, LANGUAGE_ORDER } from '@/utils/constants';

const THEME_ICONS: Record<Theme, typeof SunIcon> = {
  auto: SunMoonIcon,
  light: SunIcon,
  dark: MoonIcon,
};

/** Language and theme, in the corner of the sign-in page. */
export function LoginPreferences() {
  const { t } = useTranslation();
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const ThemeIcon = THEME_ICONS[theme];

  return (
    <div className="flex justify-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" aria-label={t('language.switch')} />}
        >
          <LanguagesIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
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
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" aria-label={t('theme.switch')} />}
        >
          <ThemeIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            {THEMES.map((option) => (
              <DropdownMenuRadioItem key={option} value={option} closeOnClick>
                {t(`theme.${option}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
