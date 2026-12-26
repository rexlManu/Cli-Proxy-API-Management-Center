import { cn } from 'cn';
import {
  getAuthFileIcon,
  getThemeSurfaceIconBackground,
  isThemeSurfaceIconProvider,
} from '@/features/authFiles/constants';
import { useThemeStore } from '@/stores';
import { ProviderArtwork } from './ProviderArtwork';

/**
 * A provider's logo in its own colours, or its first letter. 20px; pass `size-*` to change it.
 * Decorative: always show the provider's name or the account next to it.
 */
export function ProviderLogo({ provider, className }: { provider: string; className?: string }) {
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-5 shrink-0 place-items-center overflow-hidden rounded-xs',
        className
      )}
      style={
        isThemeSurfaceIconProvider(provider)
          ? { background: getThemeSurfaceIconBackground(resolvedTheme) }
          : undefined
      }
    >
      <ProviderArtwork
        provider={provider}
        src={getAuthFileIcon(provider, resolvedTheme)}
        className="size-full object-contain"
      >
        <span className="grid size-full place-items-center bg-surface-3 text-2xs font-semibold text-fg-2">
          {provider.charAt(0).toUpperCase()}
        </span>
      </ProviderArtwork>
    </span>
  );
}
