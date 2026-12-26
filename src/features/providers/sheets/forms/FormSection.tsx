import { useId, type ReactNode } from 'react';
import { Collapsible } from '@/components/ui/Collapsible';

interface FormSectionProps {
  title: string;
  count?: number;
  children: ReactNode;
}

/** A titled run of always-visible fields. The heading names the region for assistive tech. */
export function FormSection({ title, count, children }: FormSectionProps) {
  const headingId = useId();
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-base">
        {title}
        {count !== undefined ? (
          <span className="ml-2 text-xs font-normal text-fg-3 tabular-nums">{count}</span>
        ) : null}
      </h3>
      {children}
    </section>
  );
}

/** One row per rare group of fields, split by hairlines. */
export function DisclosureGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col divide-y divide-line ay-row">{children}</div>;
}

interface FormDisclosureProps {
  label: string;
  /** Short summary after the label, typically a count. */
  count?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** A foldable group of fields. Its content stays in the DOM while closed. */
export function FormDisclosure({ label, count, defaultOpen, children }: FormDisclosureProps) {
  return (
    <Collapsible label={label} hint={count} defaultOpen={defaultOpen}>
      <div className="flex min-w-0 flex-col gap-4 pt-1">{children}</div>
    </Collapsible>
  );
}
