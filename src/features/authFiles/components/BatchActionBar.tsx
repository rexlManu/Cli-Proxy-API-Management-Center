import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { animate } from 'motion/mini';
import { Button } from '@/components/ui/Button';
import { prefersReducedMotion } from '@/hooks/motion';
import { useActionBarHeightVar } from '@/hooks/useActionBarHeightVar';
import { ActionMenu } from './ActionMenu';
import styles from './BatchActionBar.module.scss';

const easeOut = (progress: number) => 1 - (1 - progress) ** 4;
const easeIn = (progress: number) => progress ** 3;
const BASE_TRANSFORM = 'translateX(-50%)';
const HIDDEN_TRANSFORM = 'translateX(-50%) translateY(56px)';

export type BatchActionBarProps = {
  selectionCount: number;
  selectablePageCount: number;
  selectableFilteredCount: number;
  disableControls: boolean;
  batchStatusDisabled: boolean;
  onSelectPage: () => void;
  onSelectFiltered: () => void;
  onInvertPage: () => void;
  onDeselectAll: () => void;
  onDownload: () => void;
  onEnable: () => void;
  onDisable: () => void;
  onDelete: () => void;
};

/**
 * Actions for the selected accounts. Rises with the first selection and leaves with the last;
 * with reduced motion it only fades. Its height is published so the page can keep room for it.
 */
export function BatchActionBar(props: BatchActionBarProps) {
  const {
    selectionCount,
    selectablePageCount,
    selectableFilteredCount,
    disableControls,
    batchStatusDisabled,
    onSelectPage,
    onSelectFiltered,
    onInvertPage,
    onDeselectAll,
    onDownload,
    onEnable,
    onDisable,
    onDelete,
  } = props;
  const { t } = useTranslation();

  const [visible, setVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<ReturnType<typeof animate> | null>(null);
  const selectionCountRef = useRef(selectionCount);
  const previousCountRef = useRef(0);

  useActionBarHeightVar(containerRef, '--auth-files-action-bar-height', visible);

  useEffect(() => {
    selectionCountRef.current = selectionCount;
    if (selectionCount > 0) {
      setVisible(true);
    }
  }, [selectionCount]);

  useLayoutEffect(() => {
    if (!visible) return;
    const currentCount = selectionCount;
    const previousCount = previousCountRef.current;
    const el = containerRef.current;
    if (!el) return;

    animationRef.current?.stop();
    animationRef.current = null;

    const reduced = prefersReducedMotion();

    if (currentCount > 0 && previousCount === 0) {
      if (reduced) {
        el.style.transform = BASE_TRANSFORM;
        animationRef.current = animate(
          el,
          { opacity: [0, 1] },
          {
            duration: 0.15,
            ease: 'linear',
            onComplete: () => {
              el.style.opacity = '1';
            },
          }
        );
      } else {
        animationRef.current = animate(
          el,
          { transform: [HIDDEN_TRANSFORM, BASE_TRANSFORM], opacity: [0, 1] },
          {
            duration: 0.24,
            ease: easeOut,
            onComplete: () => {
              el.style.transform = BASE_TRANSFORM;
              el.style.opacity = '1';
            },
          }
        );
      }
    } else if (currentCount === 0 && previousCount > 0) {
      const finishExit = () => {
        if (selectionCountRef.current === 0) {
          setVisible(false);
        }
      };
      if (reduced) {
        el.style.transform = BASE_TRANSFORM;
        animationRef.current = animate(
          el,
          { opacity: [1, 0] },
          { duration: 0.12, ease: 'linear', onComplete: finishExit }
        );
      } else {
        animationRef.current = animate(
          el,
          { transform: [BASE_TRANSFORM, HIDDEN_TRANSFORM], opacity: [1, 0] },
          { duration: 0.16, ease: easeIn, onComplete: finishExit }
        );
      }
    }

    previousCountRef.current = currentCount;
  }, [visible, selectionCount]);

  useEffect(
    () => () => {
      animationRef.current?.stop();
      animationRef.current = null;
    },
    []
  );

  if (!visible || typeof document === 'undefined') return null;

  return createPortal(
    <div className={styles.container} ref={containerRef}>
      <div
        className={styles.bar}
        role="toolbar"
        aria-label={t('auth_files.batch_toolbar_label')}
        aria-orientation="horizontal"
      >
        <span className={styles.count} aria-live="polite">
          {t('auth_files.batch_selected', { count: selectionCount })}
        </span>
        <Button variant="ghost" size="sm" onClick={onDeselectAll}>
          {t('auth_files.batch_deselect')}
        </Button>
        <span className={styles.actions}>
          <Button variant="secondary" size="sm" onClick={onEnable} disabled={batchStatusDisabled}>
            {t('auth_files.batch_enable')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onDisable} disabled={batchStatusDisabled}>
            {t('auth_files.batch_disable')}
          </Button>
          <ActionMenu
            label={t('auth_files.more_actions')}
            items={[
              {
                key: 'filtered',
                label: t('auth_files.batch_select_all'),
                onSelect: onSelectFiltered,
                disabled: selectableFilteredCount === 0,
              },
              ...(selectablePageCount < selectableFilteredCount
                ? [
                    {
                      key: 'page',
                      label: t('auth_files.batch_select_page'),
                      onSelect: onSelectPage,
                      disabled: selectablePageCount === 0,
                    },
                  ]
                : []),
              {
                key: 'invert',
                label: t('auth_files.batch_invert_page'),
                onSelect: onInvertPage,
                disabled: selectablePageCount === 0,
              },
              {
                key: 'download',
                label: t('auth_files.batch_download'),
                onSelect: onDownload,
                disabled: disableControls || selectionCount === 0,
              },
              {
                key: 'delete',
                label: t('common.delete'),
                onSelect: onDelete,
                disabled: disableControls || selectionCount === 0,
                danger: true,
                separated: true,
              },
            ]}
          />
        </span>
      </div>
    </div>,
    document.body
  );
}
