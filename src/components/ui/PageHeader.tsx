import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  /** One short line of status under the title, such as counts. Not a description of the page. */
  meta?: ReactNode;
  /** Buttons on the right; at most one `primary`. They wrap below the title on phones. */
  actions?: ReactNode;
}

/** The first thing on every page. */
export function PageHeader({ title, meta, actions }: PageHeaderProps) {
  return (
    <header className="flex min-h-7.5 flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-xl tracking-tight">{title}</h1>
        {meta ? <div className="text-sm text-fg-3 tabular-nums">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
