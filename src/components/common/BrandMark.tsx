import type { ComponentProps } from 'react';

/** The cat of the favicon (src/assets/logoInline.ts) in the brand colour. Decorative. */
export function BrandMark(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 40 32" shapeRendering="crispEdges" aria-hidden="true" {...props}>
      <g className="fill-brand">
        <path d="M4 3h2v2h2v2h2v2h8V7h2V5h2V3h2v16h-2v2h2v6h6v-2h2v-7h2v-2h4v4h-2v7h-2v2h-2v2H2v-4h2v-4h2v-4H4z" />
        <path d="M32 1h2v3h3v2h-3v3h-2V6h-3V4h3z" />
      </g>
      <path
        className="fill-on-brand"
        d="M8 12h3v5H8zm9 0h3v5h-3zm-4 5h2v2h-2zM9 27h2v4H9zm8 0h2v4h-2z"
      />
    </svg>
  );
}
