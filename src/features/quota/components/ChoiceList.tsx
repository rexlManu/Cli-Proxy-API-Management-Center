import type { ComponentProps, ReactNode } from 'react';
import { cn } from 'cn';
import { RadioGroup, RadioGroupItem } from '@/components/ayane/radio-group';

/** One of a few answers, as rows. Used by the dialogs that spend something. */
export function ChoiceList(props: Omit<ComponentProps<typeof RadioGroup>, 'className'>) {
  return <RadioGroup className="gap-1" {...props} />;
}

export function Choice({
  value,
  disabled,
  children,
}: {
  value: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex min-h-10 items-start gap-3 ay-row px-3 py-2.5 transition-colors duration-(--t-base) ease-ui has-data-checked:bg-brand-a16',
        disabled ? 'cursor-not-allowed text-fg-3' : 'cursor-pointer hover:bg-surface-2'
      )}
    >
      <RadioGroupItem value={value} disabled={disabled} />
      {children}
    </label>
  );
}
