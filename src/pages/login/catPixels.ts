/**
 * The salmen.dev cat (see src/assets/logoInline.ts) as single pixels on its 40 x 32 grid.
 * The eyes and the sparkle are not part of the bitmap, because they move on their own.
 */
const BITMAP = [
  '........................................',
  '........................................',
  '........................................',
  '....##................##................',
  '....##................##................',
  '....####............####................',
  '....####............####................',
  '....######........######................',
  '....######........######................',
  '....####################................',
  '....####################................',
  '....####################................',
  '....####################................',
  '....####################................',
  '....####################................',
  '....####################................',
  '....####################..........####..',
  '....#########..#########..........####..',
  '....#########..#########........######..',
  '......################..........######..',
  '......################..........####....',
  '......##################........####....',
  '......##################........####....',
  '....####################........####....',
  '....####################........####....',
  '....####################......######....',
  '....####################......######....',
  '..#######..######..###############......',
  '..#######..######..###############......',
  '..#######..######..#############........',
  '..#######..######..#############........',
  '........................................',
];

export interface CatPixel {
  x: number;
  y: number;
  /** Where the pixel lies before the cat assembles, relative to its place. */
  fromX: number;
  fromY: number;
  delayMs: number;
}

/** The loose pixels cover an area a little larger than the cat. */
const FIELD = { x: -12, y: -7, width: 64, height: 46 };
const RISE_MS = 220;
const JITTER_MS = 100;

/** Fixed pseudo-random value in 0..1, so every render scatters the same way. */
const noise = (x: number, y: number, salt: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

export const CAT_PIXELS: readonly CatPixel[] = BITMAP.flatMap((row, y) =>
  [...row].flatMap((cell, x) =>
    cell === '#'
      ? [
          {
            x,
            y,
            fromX: Math.floor(FIELD.x + noise(x, y, 1) * FIELD.width) - x,
            fromY: Math.floor(FIELD.y + noise(x, y, 2) * FIELD.height) - y,
            // From the feet up.
            delayMs: Math.round((1 - y / 31) * RISE_MS + noise(x, y, 3) * JITTER_MS),
          },
        ]
      : []
  )
);
