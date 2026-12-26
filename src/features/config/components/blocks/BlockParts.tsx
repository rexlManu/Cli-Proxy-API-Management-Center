import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import { inputClassName } from '@/components/ayane/input';
import { IconPlus, IconTrash2 } from '@/components/ui/icons';

/** What the list and rule editors are built from. They sit in a sheet, so rules are rows. */

/** Adds an entry; it sits under the list, where the new entry appears. */
export function AddButton({ children, ...props }: Omit<ComponentProps<typeof Button>, 'size'>) {
  return (
    <Button size="sm" className="self-start" {...props}>
      <IconPlus size={14} aria-hidden="true" />
      {children}
    </Button>
  );
}

/** `label` tells several of them apart; the default is "Delete". */
export function RemoveButton({
  label,
  disabled,
  onClick,
}: {
  label?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const name = label ?? t('config_management.visual.common.delete');
  return (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0 justify-self-end"
      aria-label={name}
      title={name}
      disabled={disabled}
      onClick={onClick}
    >
      <IconTrash2 size={16} aria-hidden="true" />
    </Button>
  );
}

export function RuleHeader({ title, tools }: { title: ReactNode; tools: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <h4 className="min-w-0 text-sm wrap-anywhere tabular-nums">{title}</h4>
      {tools}
    </div>
  );
}

/**
 * The layout of an entry's fields; add the wide columns as `@2xl:grid-cols-[…]`. Narrow, the
 * fields stack and the last child, the remove button, stays beside the first one.
 */
export const ENTRY_ROW =
  'grid items-start gap-2 @max-2xl:grid-cols-[minmax(0,1fr)_auto] @max-2xl:*:col-start-1 @max-2xl:*:last:col-start-2 @max-2xl:*:last:row-start-1';

/** One rule of a list. */
export function Rule({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-4 ay-row p-3 pt-2', className)} {...props} />;
}

/** A named part of a rule. */
export function RulePart({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="text-xs font-medium text-fg-2">{label}</div>
      {children}
    </div>
  );
}

/** A text area for code: it starts as one line, grows with its text and keeps spaces visible. */
export function CodeArea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      spellCheck={false}
      className={cn(
        inputClassName,
        'field-sizing-content max-h-56 min-h-7.5 resize-y py-1.25 font-mono wrap-anywhere whitespace-pre-wrap pointer-coarse:min-h-10',
        className
      )}
      {...props}
    />
  );
}
