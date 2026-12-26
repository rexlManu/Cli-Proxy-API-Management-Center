import type { ReactNode } from 'react';
import { cn } from 'cn';
import { IconX } from '@/components/ui/icons';

/**
 * One excluded model or rule, told apart by where it comes from:
 * - `exact`: picked by the user, can be removed.
 * - `wildcard` (dashed): follows from a wildcard rule. Derived models have no remove button,
 *   because only a change of the rule brings them back.
 * - `unknown` (dashed, quiet): an exact rule for a model the catalog no longer has.
 */
export type ExcludedModelChipVariant = 'exact' | 'wildcard' | 'unknown';

export interface ExcludedModelRuleChipProps {
  label: string;
  variant?: ExcludedModelChipVariant;
  /** 次要说明，例如派生该 chip 的规则。 */
  detail?: string;
  /** 省略即不渲染 ✕。 */
  onRemove?: () => void;
  removeAriaLabel?: string;
  disabled?: boolean;
  title?: string;
}

/** chip 的换行容器。单独导出，免得每个消费方各写一遍 flex-wrap。 */
export function ExcludedModelChipRow({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-wrap gap-1.5">{children}</div>;
}

export function ExcludedModelRuleChip({
  label,
  variant = 'exact',
  detail,
  onRemove,
  removeAriaLabel,
  disabled = false,
  title,
}: ExcludedModelRuleChipProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 max-w-full min-w-0 items-center gap-1.5 rounded-xs border px-2 text-xs pointer-coarse:h-8',
        variant === 'exact' ? 'border-transparent bg-surface-3' : 'border-dashed border-line-3',
        variant === 'unknown' ? 'text-fg-3' : 'text-fg-1',
        onRemove && 'pr-0.5'
      )}
      title={title ?? (detail ? `${label} — ${detail}` : label)}
    >
      <span className="truncate font-mono">{label}</span>
      {detail ? <span className="shrink-0 text-fg-3">{detail}</span> : null}
      {onRemove ? (
        <button
          type="button"
          className="relative grid size-5 shrink-0 place-items-center rounded-xs text-fg-3 after:absolute after:inset-0 hover:bg-surface-3 hover:text-fg-1 disabled:pointer-events-none disabled:opacity-45 pointer-coarse:after:-inset-2.5"
          onClick={onRemove}
          disabled={disabled}
          aria-label={removeAriaLabel ?? label}
        >
          <IconX size={12} />
        </button>
      ) : null}
    </span>
  );
}
