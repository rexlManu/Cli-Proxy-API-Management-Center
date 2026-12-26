import * as React from 'react';
import { cn } from 'cn';

/**
 * Nothing to show yet. Says what is missing and offers the one next step.
 * `bare` drops the sheet when it already sits inside one.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  bare = false,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  bare?: boolean;
  className?: string;
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-center gap-3 px-6 py-10 text-center',
        !bare && 'ay-panel',
        className
      )}
    >
      {icon ? (
        <div
          aria-hidden
          className="grid size-10 place-items-center rounded-sm ay-slot text-fg-3 [&>svg]:size-5"
        >
          {icon}
        </div>
      ) : null}
      <div className="flex max-w-[320px] flex-col gap-1">
        <h3 className="text-base font-semibold">{title}</h3>
        {description ? <p className="text-sm text-fg-3">{description}</p> : null}
      </div>
      {action ? <div className="mt-1 flex gap-2">{action}</div> : null}
    </div>
  );
}
