import type { ComponentProps } from 'react';
import { Alert, AlertTitle } from '@/components/ayane/alert';

/** A problem with the form or a test. Announced at once unless `role` says otherwise. */
export function FormError({
  children,
  ...props
}: Pick<ComponentProps<'div'>, 'id' | 'role' | 'children'>) {
  return (
    <Alert variant="negative" {...props}>
      <AlertTitle className="min-w-0 font-medium wrap-anywhere">{children}</AlertTitle>
    </Alert>
  );
}
