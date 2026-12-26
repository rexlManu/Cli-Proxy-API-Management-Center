import { cn } from 'cn';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getTypeLabel } from '@/features/authFiles/constants';
import { scrollProviderTabs } from './providerTabsWheel';

export type ProviderTabsProps = {
  types: string[];
  counts: Record<string, number>;
  active: string;
  onChange: (type: string) => void;
};

/** Filters by provider. The strip scrolls sideways by wheel and touch. */
export function ProviderTabs({ types, counts, active, onChange }: ProviderTabsProps) {
  const { t } = useTranslation();
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = tabsRef.current;
    if (!strip) return;
    const onWheel = (event: WheelEvent) => scrollProviderTabs(strip, event);
    // React delegates wheel events passively; use a local listener to prevent page scrolling.
    strip.addEventListener('wheel', onWheel, { passive: false });
    return () => strip.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div
      ref={tabsRef}
      className="flex max-w-full min-w-0 gap-4 overflow-x-auto scrollbar-none shadow-hairline"
      role="group"
      aria-label={t('auth_files.filter_all')}
    >
      {types.map((type) => {
        const isActive = active === type;
        return (
          <button
            key={type}
            type="button"
            className={cn(
              'relative inline-flex h-9 shrink-0 items-center gap-2 rounded-xs text-sm font-medium whitespace-nowrap text-fg-3 transition-colors duration-(--t-base) ease-ui hover:text-fg-1 focus-visible:-outline-offset-2 pointer-coarse:min-h-10',
              isActive &&
                'text-fg-1 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand-hi'
            )}
            aria-pressed={isActive}
            onClick={() => onChange(type)}
          >
            {type === 'all' ? null : <ProviderLogo provider={type} className="size-4" />}
            <span>{type === 'all' ? t('auth_files.filter_all') : getTypeLabel(t, type)}</span>
            {counts[type] > 0 && (
              <span className="text-xs text-fg-3 tabular-nums">{counts[type]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
