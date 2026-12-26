import type { ReactNode } from 'react';
import { cn } from 'cn';
import { InfoTip } from './Tooltip';

export interface FieldLabelProps {
  /** Visible label text; also names the InfoTip ("More information about <label>"). */
  label: string;
  /** Associates a real `<label for>` with the control. */
  htmlFor?: string;
  /** Id on the label element, for controls that point at it with aria-labelledby. */
  id?: string;
  /**
   * Label element. Defaults to `label` when `htmlFor` is set and `span` otherwise (custom
   * controls that are named another way).
   */
  as?: 'label' | 'span';
  /** Explanation carried by an InfoTip after the label instead of a line on the page. */
  hint?: ReactNode;
  /**
   * Id for a `hidden` copy of `hint`. Pass it when the control points at the hint with
   * aria-describedby, so screen readers hear it on the control itself; the InfoTip reuses the
   * same copy. Without it the InfoTip carries its own description.
   */
  hintId?: string;
  /** Class of the row that holds the label and the InfoTip. */
  className?: string;
  /** Class of the label element. */
  labelClassName?: string;
}

/**
 * A field label followed by an optional InfoTip. The InfoTip is a sibling of the label, never
 * inside it, or its accessible name would be appended to the control's name. Use this for
 * controls other than the shared `Input` (which renders the same row itself).
 */
export function FieldLabel({
  label,
  htmlFor,
  id,
  as,
  hint,
  hintId,
  className,
  labelClassName,
}: FieldLabelProps) {
  const Label = as ?? (htmlFor ? 'label' : 'span');
  return (
    <div className={cn('form-label-row min-w-0 text-xs font-medium text-fg-2', className)}>
      <Label id={id} htmlFor={Label === 'label' ? htmlFor : undefined} className={labelClassName}>
        {label}
      </Label>
      {hint ? <InfoTip content={hint} label={label} descriptionId={hintId} /> : null}
      {hint && hintId ? (
        <span id={hintId} hidden>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
