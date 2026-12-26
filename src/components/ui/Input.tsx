import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from 'cn';
import { FieldDescription, FieldError } from '@/components/ayane/field';
import { Input as AyaneInput } from '@/components/ayane/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { FieldLabel } from './FieldLabel';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /**
   * Explanation for the field. With a `label`, it is shown through an InfoTip after the label
   * and kept in the DOM hidden so the input stays described (aria-describedby).
   * Without a `label` there is nothing to attach the InfoTip to, so it stays visible.
   */
  hint?: ReactNode;
  /**
   * A line that always stays visible under the input, independent of `hint`. For text that
   * must be on the page: security notes, destructive consequences, or anything containing a
   * link or other interactive content (a tooltip cannot hold those). Also describes the input.
   */
  note?: ReactNode;
  error?: string;
  /** Icons or small buttons at the end of the well. */
  rightElement?: ReactNode;
}

/** A labelled text field. Stack several in ayane's `FieldGroup`, which spaces them. */
export function Input({
  label,
  hint,
  note,
  error,
  rightElement,
  className,
  id,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const noteId = note ? `${inputId}-note` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const control = {
    id: inputId,
    ...rest,
    'aria-invalid': error ? true : rest['aria-invalid'],
    'aria-describedby':
      [rest['aria-describedby'], errorId, hintId, noteId].filter(Boolean).join(' ') || undefined,
  };

  return (
    <div className="form-group flex min-w-0 flex-col gap-1.5">
      {label ? <FieldLabel label={label} htmlFor={inputId} hint={hint} hintId={hintId} /> : null}
      {rightElement ? (
        <InputGroup>
          <InputGroupInput className={className} {...control} />
          <InputGroupAddon align="inline-end">{rightElement}</InputGroupAddon>
        </InputGroup>
      ) : (
        <AyaneInput className={cn('input', className)} {...control} />
      )}
      {hint && !label ? <FieldDescription id={hintId}>{hint}</FieldDescription> : null}
      {note ? <FieldDescription id={noteId}>{note}</FieldDescription> : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}
