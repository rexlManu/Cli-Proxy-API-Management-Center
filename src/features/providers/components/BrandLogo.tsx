import { useThemeStore } from '@/stores';
import { PROVIDER_LOGOS } from '../brandLogos';
import type { ProviderBrand } from '../types';

/** Provider mark in its own colours. Decorative: the provider's name always stands next to it. */
export function BrandLogo({ brand }: { brand: ProviderBrand }) {
  const isDark = useThemeStore((state) => state.resolvedTheme === 'dark');
  const { src, darkSrc } = PROVIDER_LOGOS[brand];
  return (
    <img
      src={isDark && darkSrc ? darkSrc : src}
      alt=""
      aria-hidden="true"
      className="size-6 shrink-0 rounded-xs object-contain"
    />
  );
}
