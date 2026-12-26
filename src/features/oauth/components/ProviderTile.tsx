import { useId } from 'react';
import type { ProviderFlowState } from '../hooks/useOAuthFlows';
import { BrandGlyph } from './BrandGlyph';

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
      className="flex min-h-16 min-w-0 items-center gap-3 ay-row ay-wash px-4 py-3 text-left"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={label}
      aria-describedby={captionId}
    >
      <BrandGlyph src={icon} size={24} className="size-6 shrink-0 object-contain" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold text-fg-1">{label}</span>
        <span
          id={captionId}
          data-status={status}
          className="truncate text-xs text-fg-3 data-[status=error]:text-negative data-[status=success]:text-positive data-[status=waiting]:text-brand-hi"
        >
          {(status && statusLabel) || caption}
        </span>
      </span>
    </button>
  );
}
