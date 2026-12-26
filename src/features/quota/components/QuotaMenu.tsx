/**
 * Button with a floating menu. Options (radio, checkbox) keep the menu open, so several can
 * be changed in one go. Actions close it and return the focus to the button.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { IconCheck } from '@/components/ui/icons';
import styles from './QuotaMenu.module.scss';

export interface QuotaMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Set for options. Leave out for actions. */
  checked?: boolean;
  role?: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox';
}

export interface QuotaMenuGroup {
  id: string;
  /** Shown above the items and read as the name of the group. */
  label?: string;
  items: QuotaMenuItem[];
}

export interface QuotaMenuProps {
  label: string;
  className?: string;
  groups: QuotaMenuGroup[];
  children: ReactNode;
}

const GAP = 6;
const MARGIN = 8;

export function QuotaMenu({ label, className, groups, children }: QuotaMenuProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties | null>(null);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    setPosition(null);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const options = () =>
    Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!open || !trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - GAP - MARGIN;
    const above = rect.top - GAP - MARGIN;
    const down = menu.scrollHeight <= below || below >= above;
    setPosition({
      right: Math.max(MARGIN, window.innerWidth - rect.right),
      maxHeight: down ? below : above,
      transformOrigin: down ? 'top right' : 'bottom right',
      ...(down ? { top: rect.bottom + GAP } : { bottom: window.innerHeight - rect.top + GAP }),
    });
    options()[0]?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    const dismiss = () => close(false);
    // A scroll that ends as the menu opens still reports itself, so only real movement counts.
    const openedAt = triggerRef.current?.getBoundingClientRect().top ?? 0;
    const onScroll = () => {
      const top = triggerRef.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(top - openedAt) > 4) close(false);
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [close, open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const all = options();
    const current = all.indexOf(document.activeElement as HTMLButtonElement);
    const focus = (index: number) => {
      event.preventDefault();
      all[(index + all.length) % all.length]?.focus();
    };
    if (event.key === 'ArrowDown') focus(current + 1);
    else if (event.key === 'ArrowUp') focus(current < 0 ? -1 : current - 1);
    else if (event.key === 'Home') focus(0);
    else if (event.key === 'End') focus(-1);
    else if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={id}
            role="menu"
            aria-label={label}
            className={styles.menu}
            style={position ?? { top: 0, right: 0 }}
            onKeyDown={onKeyDown}
          >
            {groups.map((group) => (
              <div key={group.id} role="group" aria-label={group.label} className={styles.group}>
                {group.label && (
                  <div className={styles.label} aria-hidden="true">
                    {group.label}
                  </div>
                )}
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role={item.role ?? 'menuitem'}
                    aria-checked={item.checked}
                    tabIndex={-1}
                    disabled={item.disabled}
                    className={styles.item}
                    onClick={() => {
                      if (item.checked === undefined) close(true);
                      item.onSelect();
                    }}
                  >
                    <span>{item.label}</span>
                    {item.checked && <IconCheck size={16} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
