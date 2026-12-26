import { useId, type AriaAttributes } from 'react';
import { cn } from 'cn';
import {
  Select as AyaneSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ayane/select';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (value: string) => void;
  /** Shown while `value` matches no option. */
  placeholder?: string;
  className?: string;
  dropdownClassName?: string;
  dropdownMinWidth?: number;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: AriaAttributes['aria-invalid'];
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  id?: string;
}

/**
 * A select over plain `{ value, label }` options. For icons, groups or descriptions in the
 * options compose `@/components/ayane/select` instead.
 */
export function Select({
  value,
  options,
  onChange,
  placeholder,
  className,
  dropdownClassName,
  dropdownMinWidth,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  ariaInvalid,
  fullWidth = true,
  size = 'md',
  id,
}: SelectProps) {
  const generatedId = useId();
  const selected = options.find((option) => option.value === value);

  return (
    <AyaneSelect
      value={value}
      items={options}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger
        id={id ?? generatedId}
        size={size === 'sm' ? 'sm' : 'default'}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        className={cn('min-w-0', fullWidth && 'w-full', className)}
      >
        <SelectValue className={cn('min-w-0', !selected && 'text-fg-3')}>
          <span className="truncate">{selected?.label ?? placeholder ?? ''}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent className={dropdownClassName} style={{ minWidth: dropdownMinWidth }}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </AyaneSelect>
  );
}
