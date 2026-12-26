import { useId, useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { cn } from 'cn';
import {
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/ayane/combobox';
import { FieldDescription, FieldError } from '@/components/ayane/field';
import {
  filterAutocompleteOptions,
  normalizeAutocompleteOptions,
  type AutocompleteOption,
} from './autocompleteOptions';
import { FieldLabel } from './FieldLabel';

interface AutocompleteInputProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: string[] | { value: string; label?: string }[];
  placeholder?: string;
  disabled?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  wrapperClassName?: string;
  id?: string;
}

/** A free text field that suggests values. Any text is allowed, not only an option. */
export function AutocompleteInput({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  hint,
  error,
  className,
  wrapperClassName,
  id,
}: AutocompleteInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  // Only narrow the list while the user is typing; reopening shows every option again.
  const [isTyping, setIsTyping] = useState(false);
  const shown = filterAutocompleteOptions(normalizeAutocompleteOptions(options), value, isTyping);

  return (
    <div className={cn('form-group flex min-w-0 flex-col gap-1.5', wrapperClassName)}>
      {label ? <FieldLabel label={label} htmlFor={inputId} /> : null}
      <Autocomplete.Root
        items={shown}
        filter={null}
        value={value}
        disabled={disabled}
        openOnInputClick
        itemToStringValue={(option: AutocompleteOption) => option.value}
        onValueChange={(next, { reason }) => {
          setIsTyping(reason === 'input-change');
          onChange(next);
        }}
        onOpenChange={(open) => {
          if (!open) setIsTyping(false);
        }}
      >
        <ComboboxInput
          id={inputId}
          className={className}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
        />
        <ComboboxContent className="data-empty:hidden">
          <ComboboxList>
            {(option: AutocompleteOption) => (
              <ComboboxItem key={option.value} value={option}>
                <span className="flex min-w-0 flex-col">
                  <span
                    data-current={option.value === value || undefined}
                    className="wrap-anywhere data-current:font-medium data-current:text-fg-1"
                  >
                    {option.value}
                  </span>
                  {option.label !== option.value ? (
                    <span className="text-xs text-fg-3">{option.label}</span>
                  ) : null}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Autocomplete.Root>
      {hint ? <FieldDescription>{hint}</FieldDescription> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </div>
  );
}
