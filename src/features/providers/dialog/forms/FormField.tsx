import type { ReactNode } from 'react';
import { FieldLabel } from '@/components/ui/FieldLabel';

interface FormFieldProps {
  label: string;
  /** Id of the control. Point it at `${id}-hint` with aria-describedby when there is a hint. */
  id: string;
  hint?: ReactNode;
  children: ReactNode;
}

/** A label above any control, for the ones that are not a plain `Input`. */
export function FormField({ label, id, hint, children }: FormFieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel label={label} htmlFor={id} hint={hint} hintId={hint ? `${id}-hint` : undefined} />
      {children}
    </div>
  );
}

/** Two short fields side by side once the form is wide enough. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
