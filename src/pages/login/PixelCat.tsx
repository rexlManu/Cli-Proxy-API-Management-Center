import { memo, type CSSProperties } from 'react';
import { CAT_PIXELS } from './catPixels';
import styles from './PixelCat.module.scss';

export type CatGaze = 'url' | 'key' | null;

interface PixelCatProps {
  /** Puts the cat together from loose pixels once, on mount. */
  assemble: boolean;
  /** The field the cat looks at. */
  gaze: CatGaze;
  /** The cat does not watch while the key is typed. */
  eyesClosed: boolean;
  sparkle: boolean;
}

const Body = memo(function Body() {
  return CAT_PIXELS.map(({ x, y, fromX, fromY, delayMs }) => (
    <rect
      key={`${x}-${y}`}
      className={styles.pixel}
      x={x}
      y={y}
      width={1}
      height={1}
      style={
        {
          '--from': `${fromX}px ${fromY}px`,
          '--delay': `${delayMs}ms`,
        } as CSSProperties
      }
    />
  ));
});

/** Decorative. With reduced motion it is the finished cat and never moves. */
export function PixelCat({ assemble, gaze, eyesClosed, sparkle }: PixelCatProps) {
  return (
    <svg
      className={styles.cat}
      viewBox="0 0 40 32"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-assemble={assemble || undefined}
      data-gaze={gaze ?? undefined}
      data-eyes={eyesClosed ? 'closed' : undefined}
      data-sparkle={sparkle || undefined}
    >
      <Body />
      <g className={styles.star}>
        <path d="M32 1h2v3h3v2h-3v3h-2V6h-3V4h3z" />
        <path className={styles.glint} d="M30 2h1v1h-1zM35 2h1v1h-1zM30 7h1v1h-1zM35 7h1v1h-1z" />
      </g>
      <g className={styles.eyes}>
        <rect x={8} y={12} width={3} height={5} />
        <rect x={17} y={12} width={3} height={5} />
      </g>
    </svg>
  );
}
