import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { IconEllipsis } from '@/components/ui/icons';
import styles from './ActionMenu.module.scss';

export type ActionMenuItem = {
  key: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Draws a line above the item, to set a destructive action apart. */
  separated?: boolean;
};

export type ActionMenuProps = {
  /** Accessible name of the button and the menu. */
  label: string;
  items: ActionMenuItem[];
  /** Shows a spinner in the button while something started from the menu still runs. */
  busy?: boolean;
  disabled?: boolean;
  className?: string;
};

const GAP = 4;
const MARGIN = 8;
const CLOSE_MS = 100;

/** Right edge on the button's right edge; above the button when there is no room below. */
function placeMenu(button: DOMRect, height: number): CSSProperties {
  const below = button.bottom + GAP + height <= window.innerHeight - MARGIN;
  const right = Math.max(MARGIN, document.documentElement.clientWidth - button.right);
  return below || button.top < window.innerHeight - button.bottom
    ? { top: button.bottom + GAP, right, maxHeight: window.innerHeight - button.bottom - GAP * 3 }
    : { bottom: window.innerHeight - button.top + GAP, right, maxHeight: button.top - GAP * 3 };
}

/** One "more" button and its menu. The menu is a portal, so no scroll container clips it. */
export function ActionMenu({ label, items, busy, disabled, className }: ActionMenuProps) {
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed');
  const [position, setPosition] = useState<CSSProperties>({});
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = state === 'open';

  const close = useCallback((restoreFocus: boolean) => {
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true });
    setState((current) => (current === 'open' ? 'closing' : current));
  }, []);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !menuRef.current) return;
    setPosition(placeMenu(buttonRef.current.getBoundingClientRect(), menuRef.current.offsetHeight));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({
      preventScroll: true,
    });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close(false);
    };
    // The menu is fixed: it closes once its button scrolls away, not on a late scroll event.
    const openedAt = buttonRef.current?.getBoundingClientRect().top ?? 0;
    const onScroll = () => {
      const top = buttonRef.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(top - openedAt) > 8) close(false);
    };
    const onResize = () => close(false);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [close, open]);

  useEffect(() => {
    if (state !== 'closing') return;
    const timer = window.setTimeout(() => setState('closed'), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []
    );
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const target =
      event.key === 'ArrowDown'
        ? (index + 1) % buttons.length
        : event.key === 'ArrowUp'
          ? (index - 1 + buttons.length) % buttons.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : -1;
    if (target < 0) return;
    event.preventDefault();
    buttons[target]?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={[styles.trigger, className].filter(Boolean).join(' ')}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-busy={busy || undefined}
        disabled={disabled}
        onClick={() => (open ? close(true) : setState('open'))}
      >
        {busy ? <LoadingSpinner size={16} /> : <IconEllipsis size={18} />}
      </button>
      {state !== 'closed' &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            className={styles.menu}
            data-closing={state === 'closing' || undefined}
            data-above={position.bottom !== undefined || undefined}
            style={position}
            onKeyDown={handleKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={styles.item}
                data-danger={item.danger || undefined}
                data-separated={item.separated || undefined}
                disabled={item.disabled}
                onClick={() => {
                  // Focus returns first, so a dialog opened by the action hands it back here.
                  close(true);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
