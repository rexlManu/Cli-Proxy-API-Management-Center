import { useId, type ReactNode } from 'react';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { InfoTip } from '@/components/ui/Tooltip';

interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  /**
   * Explanation carried by an InfoTip after the label. The switch stays described by a
   * hidden copy, so assistive tech hears it on the switch itself.
   */
  hint?: ReactNode;
}

/**
 * Switch row for the provider forms. The InfoTip sits outside the `<label>`, so it never
 * leaks into the control's accessible name.
 */
export function CheckboxField({ label, checked, disabled, onChange, hint }: CheckboxFieldProps) {
  const hintId = useId();
  const toggle = (
    <ToggleSwitch
      checked={checked}
      disabled={disabled}
      label={label}
      ariaDescribedBy={hint ? hintId : undefined}
      onChange={onChange}
    />
  );
  if (!hint) return toggle;
  return (
    <div className="flex items-center gap-1">
      {toggle}
      <InfoTip content={hint} label={label} descriptionId={hintId} />
      <span id={hintId} hidden>
        {hint}
      </span>
    </div>
  );
}

/** Stacks switches closer together than fields. */
export function SwitchList({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 empty:hidden pointer-coarse:gap-5">
      {children}
    </div>
  );
}
