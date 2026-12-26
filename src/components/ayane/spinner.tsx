import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { useTranslation } from 'react-i18next';

const spinnerVariants = cva('shrink-0 animate-spin [animation-duration:900ms]', {
  variants: {
    size: {
      sm: 'size-3.5',
      default: 'size-4',
      lg: 'size-6',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

/**
 * A faint ring with one solid arc, in the current text colour.
 * `role="status"`, labelled "Loading" unless you pass `aria-label`. Inside a
 * control that already says it is busy, pass `aria-hidden` instead.
 * With reduced motion it holds still (the base layer stops animations).
 */
function Spinner({
  className,
  size = 'default',
  'aria-label': ariaLabel,
  ...props
}: React.ComponentProps<'svg'> & VariantProps<typeof spinnerVariants>) {
  const { t } = useTranslation();
  return (
    <svg
      role="status"
      aria-label={ariaLabel ?? t('common.loading')}
      data-slot="spinner"
      data-size={size}
      viewBox="0 0 16 16"
      fill="none"
      className={cn(spinnerVariants({ size, className }))}
      {...props}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
      <path
        d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export { Spinner, spinnerVariants };
