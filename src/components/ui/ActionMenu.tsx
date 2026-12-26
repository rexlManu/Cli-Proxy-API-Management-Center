import { Fragment } from 'react';
import { Button } from '@/components/ayane/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ayane/dropdown-menu';
import { Spinner } from '@/components/ayane/spinner';
import { IconEllipsis } from './icons';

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

/** "More" button with a menu for the rare and destructive actions of a page or row. */
export function ActionMenu({
  label,
  items,
  disabled = false,
  busy = false,
  className,
}: ActionMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            variant="ghost"
            size="icon"
            className={className}
            aria-label={label}
            title={label}
            aria-busy={busy || undefined}
          />
        }
      >
        {busy ? <Spinner aria-hidden /> : <IconEllipsis />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        {items.map((item, index) => {
          if (item === 'separator') return <DropdownMenuSeparator key={index} />;
          if ('note' in item) {
            return (
              <p key={index} className="px-2 py-1 text-xs text-fg-3">
                {item.note}
              </p>
            );
          }
          if ('href' in item) {
            return (
              <DropdownMenuItem
                key={index}
                render={<a href={item.href} target="_blank" rel="noreferrer" />}
              >
                {item.label}
              </DropdownMenuItem>
            );
          }
          return (
            <Fragment key={index}>
              {item.separated ? <DropdownMenuSeparator /> : null}
              {item.checked === undefined ? (
                <DropdownMenuItem
                  disabled={item.disabled}
                  variant={item.danger ? 'danger' : 'default'}
                  onClick={item.onSelect}
                >
                  {item.label}
                </DropdownMenuItem>
              ) : (
                // Stays open, so several can be set in one visit.
                <DropdownMenuCheckboxItem
                  checked={item.checked}
                  disabled={item.disabled}
                  onCheckedChange={item.onSelect}
                >
                  {item.label}
                </DropdownMenuCheckboxItem>
              )}
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
