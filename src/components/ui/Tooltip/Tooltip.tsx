import { useId, useState, type ReactElement, type ReactNode } from 'react';
import { cn } from 'cn';
import { useTranslation } from 'react-i18next';
import {
  Tooltip as AyaneTooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ayane/tooltip';
import { IconInfo } from '../icons';

const isEmpty = (content: ReactNode) =>
  content === null || content === undefined || content === false || content === '';

export type TooltipProps = {
  /** Empty content renders the child untouched. */
  content: ReactNode;
  /** One focusable element: a button, a link or an input. It still needs its own name. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  /** Hover delay in ms. Keyboard focus opens at once. */
  delay?: number;
};

/**
 * A supplementary hint on a control, on hover, focus and tap. While open it describes the
 * child. Never put links or controls in it.
 */
export function Tooltip({ content, children, delay }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  if (isEmpty(content)) return children;

  const describedBy =
    [children.props['aria-describedby'], open ? id : ''].filter(Boolean).join(' ') || undefined;
  return (
    <AyaneTooltip onOpenChange={setOpen}>
      <TooltipTrigger delay={delay} aria-describedby={describedBy} render={children} />
      <TooltipContent id={id} role="tooltip">
        <span className="min-w-0 wrap-anywhere">{content}</span>
      </TooltipContent>
    </AyaneTooltip>
  );
}

export type InfoTipProps = {
  /** Plain text or light inline markup. Renders nothing when empty. */
  content: ReactNode;
  /** The visible label it explains: "More information about <label>". Pass it if there is one. */
  label?: string;
  /** Id of an element that already carries `content` for assistive tech. */
  descriptionId?: string;
  className?: string;
};

/**
 * The small "i" after a label, for an explanation that would clutter the page. Put it beside
 * the `<label>` or heading, never inside: its name would become part of the control's name.
 * It brings its own space. Text with a link stays visible on the page instead.
 */
export function InfoTip({ content, label, descriptionId, className }: InfoTipProps) {
  const { t } = useTranslation();
  const ownDescriptionId = useId();
  if (isEmpty(content)) return null;

  return (
    <>
      <AyaneTooltip>
        <TooltipTrigger
          // The text may take a while to read, so a click never closes it.
          closeOnClick={false}
          data-info-tip=""
          aria-label={label ? t('common.more_info_about', { label }) : t('common.more_info')}
          aria-describedby={descriptionId ?? ownDescriptionId}
          onClick={(event) => {
            // It sits in rows and labels that may react to clicks.
            event.stopPropagation();
            event.preventDefault();
          }}
          className={cn(
            'relative ml-1 inline-grid size-3.5 shrink-0 place-items-center rounded-full align-text-bottom text-fg-4 transition-colors duration-(--t-base) after:absolute after:-inset-1.5 hover:text-fg-1 focus-visible:text-fg-1 data-popup-open:text-fg-1 pointer-coarse:after:-inset-3',
            className
          )}
        >
          <IconInfo size={14} />
        </TooltipTrigger>
        <TooltipContent className="max-w-72 font-normal whitespace-normal">
          <span className="min-w-0 wrap-anywhere">{content}</span>
        </TooltipContent>
      </AyaneTooltip>
      {descriptionId ? null : (
        // aria-describedby still resolves a hidden element it points at.
        <span id={ownDescriptionId} hidden>
          {content}
        </span>
      )}
    </>
  );
}
