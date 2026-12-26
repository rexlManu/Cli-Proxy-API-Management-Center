import type { ComponentProps } from 'react';
import { Button } from '@/components/ayane/button';

interface IconButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'aria-label' | 'variant' | 'size'
> {
  /** Accessible name, and the tooltip unless `title` says something shorter. */
  label: string;
}

/** A quiet icon button beside a field: remove, move, unfold. */
export function IconButton({ label, title = label, ...props }: IconButtonProps) {
  return <Button variant="ghost" size="icon" aria-label={label} title={title} {...props} />;
}
