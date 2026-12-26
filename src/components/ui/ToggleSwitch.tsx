import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Switch } from '@/components/ayane/switch';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: ReactNode;
  ariaLabel?: string;
  /** For an outer `<label htmlFor>`. */
  id?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  labelPosition?: 'left' | 'right';
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  ariaLabel,
  id,
  ariaDescribedBy,
  disabled = false,
  labelPosition = 'right',
}: ToggleSwitchProps) {
  const toggle = (
    <Switch
      id={id}
      checked={checked}
      onCheckedChange={(next) => onChange(next)}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
    />
  );
  if (!label) return toggle;
  return (
    <label
      className={cn(
        'inline-flex w-fit cursor-pointer items-center gap-2 text-sm text-fg-1 has-data-disabled:cursor-not-allowed',
        labelPosition === 'left' && 'flex-row-reverse'
      )}
    >
      {toggle}
      <span className="min-w-0">{label}</span>
    </label>
  );
}
