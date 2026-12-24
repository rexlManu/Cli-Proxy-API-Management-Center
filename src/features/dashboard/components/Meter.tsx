import type { MeterTone } from '../utils';
import styles from './Meter.module.scss';

interface MeterProps {
  /** 0–100 */
  value: number;
  tone: MeterTone;
  ariaLabel: string;
}

/** A thin bar. Ink while all is well; a status colour only when the value needs attention. */
export function Meter({ value, tone, ariaLabel }: MeterProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div
      className={styles.track}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={ariaLabel}
    >
      <div
        className={styles.fill}
        data-tone={tone}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
    </div>
  );
}
