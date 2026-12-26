import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

/** One of the ten category colours (--cat-1…10). */
export type CategoryColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** The CSS colour of a category, for tags, dots and their soft tints only. */
export function categoryColor(color: CategoryColor) {
  return `var(--cat-${color})`;
}

const tagVariants = cva(
  'inline-flex h-5 w-fit shrink-0 items-center gap-1.5 rounded-xs px-1.5 text-xs font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        /** A dot in the category colour, the name in body text. */
        dot: 'text-fg-2 before:size-1.5 before:shrink-0 before:rounded-full before:bg-(--tag)',
        /** The name in the category colour on its soft tint. */
        soft: 'bg-[color-mix(in_oklab,var(--tag)_14%,transparent)] text-(--tag)',
        /** Just the coloured name, for dense lists. */
        text: 'h-auto px-0 text-(--tag)',
      },
    },
    defaultVariants: { variant: 'dot' },
  }
);

/**
 * A label in one of the ten category colours: projects, teams, plans,
 * channels. Category colours never mean good or bad; that is positive and
 * negative's job.
 */
function Tag({
  color,
  variant,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<'span'>, 'color'> &
  VariantProps<typeof tagVariants> & { color: CategoryColor }) {
  return (
    <span
      data-slot="tag"
      data-color={color}
      className={cn(tagVariants({ variant }), className)}
      style={{ '--tag': categoryColor(color), ...style } as React.CSSProperties}
      {...props}
    />
  );
}

export { Tag, tagVariants };
