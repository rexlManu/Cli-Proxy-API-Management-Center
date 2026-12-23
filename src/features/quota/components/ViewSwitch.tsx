import styles from './ViewSwitch.module.scss';

interface ViewSwitchProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Pill with one pressed button, in the style of the card layout switch. */
export function ViewSwitch<T extends string>({
  label,
  value,
  options,
  onChange,
}: ViewSwitchProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.switch}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
