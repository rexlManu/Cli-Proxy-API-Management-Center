import { useId } from 'react';
import type { ProviderFlowState } from '../hooks/useOAuthFlows';
import { BrandGlyph } from './BrandGlyph';
import styles from './ProviderTile.module.scss';

export interface ProviderTileProps {
  label: string;
  caption: string;
  icon: string;
  status?: ProviderFlowState['status'];
  statusLabel?: string;
  onOpen: () => void;
}

/** Starts a sign-in. While one runs, the second line shows its state instead of the method. */
export function ProviderTile({
  label,
  caption,
  icon,
  status,
  statusLabel,
  onOpen,
}: ProviderTileProps) {
  const captionId = useId();
  return (
    <button
      type="button"
      className={styles.tile}
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={label}
      aria-describedby={captionId}
    >
      <BrandGlyph src={icon} size={24} className={styles.logo} />
      <span className={styles.text}>
        <span className={styles.name}>{label}</span>
        <span className={styles.caption} id={captionId} data-status={status}>
          {(status && statusLabel) || caption}
        </span>
      </span>
    </button>
  );
}
