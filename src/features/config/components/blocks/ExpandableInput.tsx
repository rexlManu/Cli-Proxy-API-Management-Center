import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { IconChevronDown, IconChevronUp } from '@/components/ui/icons';
import { CodeArea } from './BlockParts';

/** Minimum character count before the expand/collapse toggle appears. */
const EXPAND_THRESHOLD = 30;

/** Auto-expanding textarea that collapses back to a single-line input on demand. */
export function ExpandableInput({
  value,
  placeholder,
  ariaLabel,
  disabled,
  className,
  onChange,
}: {
  value: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  onChange: (nextValue: string) => void;
}) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    // Strip newlines — these fields are single-line identifiers/paths that
    // would break YAML serialization if they contained line breaks.
    const sanitized = e.target.value.replace(/[\r\n]/g, '');
    onChange(sanitized);
  };

  if (collapsed) {
    return (
      <InputGroup role="presentation" className={className}>
        <InputGroupInput
          placeholder={placeholder}
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[\r\n]/g, ''))}
          disabled={disabled}
        />
        {value.length > EXPAND_THRESHOLD ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              disabled={disabled}
              onClick={() => {
                setCollapsed(false);
                requestAnimationFrame(() => {
                  textareaRef.current?.focus();
                });
              }}
              title={t('common.expand')}
              aria-label={t('common.expand')}
            >
              <IconChevronDown size={14} />
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>
    );
  }

  return (
    <div className={cn('relative w-full min-w-0', className)}>
      <CodeArea
        ref={textareaRef}
        className="max-h-none min-h-15 resize-none pr-9 font-sans"
        placeholder={placeholder}
        aria-label={ariaLabel}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        rows={2}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="absolute top-0.5 right-0.5"
        disabled={disabled}
        onClick={() => setCollapsed(true)}
        title={t('common.collapse')}
        aria-label={t('common.collapse')}
      >
        <IconChevronUp size={14} />
      </Button>
    </div>
  );
}
