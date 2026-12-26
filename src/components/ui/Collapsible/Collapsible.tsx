import { useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from 'cn';
import { IconChevronDown } from '../icons';

interface CollapsibleProps extends Omit<ComponentProps<'details'>, 'children'> {
  label: ReactNode;
  hint?: ReactNode;
  defaultOpen?: boolean;
  /** Drops the padding around the content. */
  flush?: boolean;
  children?: ReactNode;
}

/**
 * A row that opens in place. A native `<details>`, unlike ayane's Collapsible, because the
 * content must stay in the DOM: the config search opens it to jump to a field, and the
 * browser's own find does too.
 */
export function Collapsible({
  label,
  hint,
  defaultOpen = false,
  open,
  onToggle,
  flush,
  children,
  className,
  ...rest
}: CollapsibleProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);

  return (
    <details
      className={cn('group/collapsible min-w-0', className)}
      open={open ?? uncontrolledOpen}
      onToggle={(event) => {
        if (open === undefined) setUncontrolledOpen(event.currentTarget.open);
        onToggle?.(event);
      }}
      {...rest}
    >
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-3 rounded-sm px-3 text-sm font-medium text-fg-1 select-none hover:bg-glint pointer-coarse:min-h-10 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span>{label}</span>
          {hint ? <span className="text-xs font-normal text-fg-3">{hint}</span> : null}
        </span>
        <IconChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-fg-3 group-open/collapsible:rotate-180"
        />
      </summary>
      <div className={flush ? undefined : 'px-3 pt-1 pb-3'}>{children}</div>
    </details>
  );
}
