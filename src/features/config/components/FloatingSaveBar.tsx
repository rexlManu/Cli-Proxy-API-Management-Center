import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ui/Button';
import { useActionBarHeightVar } from '@/hooks/useActionBarHeightVar';
import type { ConfigStatusTone } from '../uiState';

/** Matches --t-base, the length of the fade. */
const FADE_MS = 180;

export type FloatingSaveBarProps = {
  /** Visible while there is something to save (same condition as the leave guard). */
  visible: boolean;
  /** What changed, or what stops the save. */
  statusText: string;
  statusTone: ConfigStatusTone;
  saving: boolean;
  saveDisabled: boolean;
  discardDisabled: boolean;
  onSave: () => void;
  onDiscard: () => void;
};

/**
 * The save bar of the config, routing and model rule pages. It fades in on the first change and
 * out once everything is saved; its height is written to --config-action-bar-height so the page
 * can keep its last row clear.
 */
export function FloatingSaveBar({
  visible,
  statusText,
  statusTone,
  saving,
  saveDisabled,
  discardDisabled,
  onSave,
  onDiscard,
}: FloatingSaveBarProps) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(visible);
  // Keep the last text through the exit, so the bar never flashes an empty state.
  const [shown, setShown] = useState({ text: statusText, tone: statusTone });
  const dockRef = useRef<HTMLDivElement | null>(null);

  if (visible && !mounted) setMounted(true);
  if (visible && (shown.text !== statusText || shown.tone !== statusTone)) {
    setShown({ text: statusText, tone: statusTone });
  }

  useEffect(() => {
    if (visible) return;
    const timer = window.setTimeout(() => setMounted(false), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [visible]);

  useActionBarHeightVar(dockRef, '--config-action-bar-height', mounted);

  if (!mounted || typeof document === 'undefined') return null;

  // Centred on the content column (--content-center-x comes from the layout).
  return createPortal(
    <div
      ref={dockRef}
      className="pointer-events-none fixed bottom-0 left-(--content-center-x,50%) z-40 w-full max-w-[752px] -translate-x-1/2 px-4 pb-safe md:max-w-[min(752px,calc(100vw-260px))]"
    >
      <div
        role="region"
        aria-label={t('config_management.status_dirty')}
        inert={!visible}
        className={cn(
          'flex items-center justify-between gap-x-4 gap-y-3 ay-float p-3 transition-opacity duration-(--t-base) max-md:flex-col max-md:items-stretch starting:opacity-0',
          visible ? 'pointer-events-auto' : 'opacity-0'
        )}
      >
        <span
          className={cn(
            'min-w-0 text-sm wrap-anywhere',
            shown.tone === 'error' ? 'text-negative' : 'text-fg-1'
          )}
          aria-live="polite"
        >
          {shown.text}
        </span>
        <div className="flex shrink-0 gap-2 *:max-md:flex-1">
          <Button variant="ghost" onClick={onDiscard} disabled={!visible || discardDisabled}>
            {t('config_management.actions.discard')}
          </Button>
          <Button onClick={onSave} loading={saving} disabled={!visible || saveDisabled}>
            {t('config_management.actions.save')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
