import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconEllipsis } from './icons';
import { LoadingSpinner } from './LoadingSpinner';
import styles from './ActionMenu.module.scss';

export type ActionMenuItem =
  | {
      label: string;
      onSelect: () => void;
      disabled?: boolean;
      danger?: boolean;
      /** Draws a line above, to set a destructive action apart. */
      separated?: boolean;
      /** Present on an option that is switched on or off instead of run. */
      checked?: boolean;
    }
  | { label: string; href: string }
  | { note: string }
  | 'separator';

export interface ActionMenuProps {
  /** Accessible name of the button; the menu itself carries the actions. */
  label: string;
  items: readonly ActionMenuItem[];
  disabled?: boolean;
  /** Shows a spinner while something started from the menu still runs. */
  busy?: boolean;
  className?: string;
}

const MARGIN = 8;
const OFFSET = 4;
/** Above dialogs' overlays and the full screen log, like the shared Select. */
const Z_INDEX = 2010;

/**
 * "More" button with a menu for the rare and destructive actions of a page or row. The menu is
 * portalled, so scrolling and clipped containers cannot cut it off.
 */
export function ActionMenu({
  label,
  items,
  disabled = false,
  busy = false,
  className,
}: ActionMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isOpen = open && !disabled;

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!isOpen || !button || !menu) return;
    const place = () => {
      const rect = button.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - OFFSET - MARGIN;
      const above = rect.top - OFFSET - MARGIN;
      const up = menu.scrollHeight > below && above > below;
      setPosition({
        zIndex: Z_INDEX,
        right: Math.max(MARGIN, document.documentElement.clientWidth - rect.right),
        maxHeight: up ? above : below,
        ...(up
          ? { bottom: window.innerHeight - rect.top + OFFSET }
          : { top: rect.bottom + OFFSET }),
      });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [isOpen]);

  // The menu is hidden until it is placed, and a hidden element cannot take focus.
  const placed = position !== null;
  useLayoutEffect(() => {
    if (!isOpen || !placed) return;
    menuRef.current
      ?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')
      ?.focus({ preventScroll: true });
  }, [isOpen, placed]);

  useEffect(() => {
    if (!isOpen) return;
    const dismiss = () => {
      setOpen(false);
      setPosition(null);
    };
    const handlePointerDown = (event: Event) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      dismiss();
    };
    // Only a scroll that carries the button away; a log growing beside it does not.
    const handleScroll = (event: Event) => {
      if ((event.target as Node).contains(buttonRef.current)) dismiss();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      // The same Escape must not also close what the menu sits in.
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(true);
      return;
    }
    const options = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? []
    );
    const index = options.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === 'ArrowDown') next = (index + 1) % options.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    if (next < 0) return;
    event.preventDefault();
    options[next]?.focus();
  };

  const menu = isOpen ? (
    <div
      ref={menuRef}
      id={`${id}-menu`}
      role="menu"
      aria-label={label}
      className={styles.menu}
      style={position ?? { visibility: 'hidden' }}
      onKeyDown={handleKeyDown}
    >
      {items.map((item, index) => {
        if (item === 'separator') {
          return <div key={index} role="separator" className={styles.separator} />;
        }
        if ('note' in item) {
          return (
            <p key={index} className={styles.note}>
              {item.note}
            </p>
          );
        }
        if ('href' in item) {
          return (
            <a
              key={index}
              role="menuitem"
              tabIndex={-1}
              className={styles.item}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              onClick={() => close(false)}
            >
              {item.label}
            </a>
          );
        }
        const isOption = item.checked !== undefined;
        const button = (
          <button
            type="button"
            role={isOption ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={isOption ? item.checked : undefined}
            tabIndex={-1}
            disabled={item.disabled}
            className={item.danger ? `${styles.item} ${styles.danger}` : styles.item}
            onClick={() => {
              // An option stays open, so several can be set in one visit.
              if (!isOption) close(true);
              item.onSelect();
            }}
          >
            {item.label}
            {isOption ? (
              <span className={styles.check} data-checked={item.checked || undefined}>
                <IconCheck size={16} />
              </span>
            ) : null}
          </button>
        );
        return (
          <Fragment key={index}>
            {item.separated ? <div role="separator" className={styles.separator} /> : null}
            {button}
          </Fragment>
        );
      })}
    </div>
  ) : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className ? `${styles.trigger} ${className}` : styles.trigger}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-menu` : undefined}
        aria-busy={busy || undefined}
        disabled={disabled}
        onClick={() => (isOpen ? close(false) : setOpen(true))}
      >
        {busy ? <LoadingSpinner size={16} /> : <IconEllipsis size={18} />}
      </button>
      {menu && (typeof document === 'undefined' ? menu : createPortal(menu, document.body))}
    </>
  );
}
