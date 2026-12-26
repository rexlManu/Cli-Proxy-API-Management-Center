import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Checkbox } from '@/components/ayane/checkbox';

interface SelectionCheckboxProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: ReactNode;
  ariaLabel?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
}

export function SelectionCheckbox({
  checked,
  onChange,
  label,
  ariaLabel,
  title,
  disabled = false,
  className,
  labelClassName,
}: SelectionCheckboxProps) {
  return (
    <label
      title={title}
      className={cn(
        'inline-flex min-w-0 cursor-pointer items-center gap-2 text-sm text-fg-1 has-data-disabled:cursor-not-allowed',
        className
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(next) => onChange(next)}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      {label ? <span className={cn('min-w-0', labelClassName)}>{label}</span> : null}
    </label>
  );
}
