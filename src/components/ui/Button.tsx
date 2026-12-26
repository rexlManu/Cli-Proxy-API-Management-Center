import type { ComponentProps } from 'react';
import { cn } from 'cn';
import { Button as AyaneButton } from '@/components/ayane/button';
import { Spinner } from '@/components/ayane/spinner';

const VARIANTS = {
  primary: 'primary',
  secondary: 'default',
  ghost: 'ghost',
  danger: 'danger',
} as const;

interface ButtonProps extends ComponentProps<'button'> {
  /** `primary` is the default. One per view, for the main action. */
  variant?: keyof typeof VARIANTS;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
}

/**
 * ayane's button with a loading state. Its `type` is `button`, so a form needs an explicit
 * `type="submit"`. For icon-only buttons and links use `@/components/ayane/button` directly.
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  className,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <AyaneButton
      variant={VARIANTS[variant]}
      size={size === 'sm' ? 'sm' : 'default'}
      disabled={disabled || loading}
      className={cn('btn', fullWidth && 'w-full', className)}
      {...rest}
    >
      {loading ? <Spinner size="sm" aria-hidden /> : null}
      {children}
    </AyaneButton>
  );
}
