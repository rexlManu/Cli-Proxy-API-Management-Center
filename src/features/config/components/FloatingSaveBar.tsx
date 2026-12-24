import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { animate } from 'motion/mini';
import { Button } from '@/components/ui/Button';
import { prefersReducedMotion } from '@/hooks/motion';
import { useActionBarHeightVar } from '@/hooks/useActionBarHeightVar';
import type { ConfigStatusTone } from '../uiState';
import styles from './FloatingSaveBar.module.scss';

const easeOutQuart = (progress: number) => 1 - (1 - progress) ** 4;
const easeInCubic = (progress: number) => progress ** 3;
const SHOWN = 'translateY(0)';
const HIDDEN = 'translateY(calc(100% + 24px))';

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
 * The save bar of the config, routing and model rule pages. It rises on the first change and
 * leaves once everything is saved; its height is written to --config-action-bar-height so the
 * page can keep its last row clear.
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
  const barRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<ReturnType<typeof animate> | null>(null);
  const visibleRef = useRef(visible);
  const previousVisibleRef = useRef(false);

  if (visible && !mounted) setMounted(true);
  if (visible && (shown.text !== statusText || shown.tone !== statusTone)) {
    setShown({ text: statusText, tone: statusTone });
  }

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useActionBarHeightVar(dockRef, '--config-action-bar-height', mounted);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!mounted || !bar) return;
    const wasVisible = previousVisibleRef.current;
    previousVisibleRef.current = visible;
    if (visible === wasVisible) return;

    animationRef.current?.stop();
    const reduced = prefersReducedMotion();
    if (visible) {
      animationRef.current = reduced
        ? animate(bar, { opacity: [0, 1] }, { duration: 0.15, ease: 'linear' })
        : animate(bar, { transform: [HIDDEN, SHOWN] }, { duration: 0.26, ease: easeOutQuart });
      return;
    }
    const onComplete = () => {
      if (!visibleRef.current) setMounted(false);
    };
    animationRef.current = reduced
      ? animate(bar, { opacity: [1, 0] }, { duration: 0.12, ease: 'linear', onComplete })
      : animate(
          bar,
          { transform: [SHOWN, HIDDEN] },
          { duration: 0.16, ease: easeInCubic, onComplete }
        );
  }, [mounted, visible]);

  useEffect(
    () => () => {
      animationRef.current?.stop();
    },
    []
  );

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div className={styles.dock} ref={dockRef}>
      <div
        ref={barRef}
        className={styles.bar}
        role="region"
        aria-label={t('config_management.status_dirty')}
        data-leaving={!visible || undefined}
      >
        <span
          className={shown.tone === 'error' ? styles.statusError : styles.status}
          aria-live="polite"
        >
          {shown.text}
        </span>
        <div className={styles.actions}>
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
