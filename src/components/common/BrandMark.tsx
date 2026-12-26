import type { ComponentProps } from 'react';

/** The logo: a prompt whose two lines join into one. Decorative. Also drawn in index.html. */
export function BrandMark(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <rect className="fill-brand" width="32" height="32" rx="7" />
      <path
        className="stroke-on-brand"
        d="M8.5 8.5 16 16l-7.5 7.5M16 16h8.5"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
