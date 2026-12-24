import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { INLINE_LOGO } from '@/assets/logoInline';
import { CAT_PIXELS } from '@/pages/login/catPixels';
import { PixelCat } from '@/pages/login/PixelCat';

/** Fills a path made of m, h, v and z commands into a set of `x,y` cells. */
const rasterize = (path: string) => {
  const edges: [number, number, number][] = [];
  let [x, y, startX, startY] = [0, 0, 0, 0];
  const lineTo = (nextX: number, nextY: number) => {
    if (nextX === x) edges.push([x, Math.min(y, nextY), Math.max(y, nextY)]);
    [x, y] = [nextX, nextY];
  };
  for (const [, command, args] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
    const values = (args.match(/-?\d+/g) ?? []).map(Number);
    if (command === 'M') [x, y] = values;
    else if (command === 'm') [x, y] = [x + values[0], y + values[1]];
    else if (command === 'z') lineTo(startX, startY);
    for (const value of values) {
      if (command === 'h') lineTo(x + value, y);
      else if (command === 'H') lineTo(value, y);
      else if (command === 'v') lineTo(x, y + value);
      else if (command === 'V') lineTo(x, value);
    }
    if (command.toLowerCase() === 'm') [startX, startY] = [x, y];
  }
  const cells = new Set<string>();
  for (let row = 0; row < 32; row += 1) {
    for (let column = 0; column < 40; column += 1) {
      const crossings = edges.filter(
        ([edgeX, top, bottom]) => edgeX > column && top <= row && bottom > row
      );
      if (crossings.length % 2 === 1) cells.add(`${column},${row}`);
    }
  }
  return cells;
};

const paths = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

describe('login cat', () => {
  const [body, star, face] = paths(decodeURIComponent(INLINE_LOGO.split(',')[1]));
  const markup = renderToStaticMarkup(
    createElement(PixelCat, { assemble: true, gaze: 'key', eyesClosed: false, sparkle: false })
  );

  test('is the cat of the logo, pixel for pixel', () => {
    const cells = new Set(CAT_PIXELS.map(({ x, y }) => `${x},${y}`));
    expect(cells.size).toBe(CAT_PIXELS.length);
    const eyes = rasterize('M8 12h3v5H8zm9 0h3v5h-3z');
    for (const cell of eyes) cells.delete(cell);
    const expected = rasterize(body);
    for (const cell of rasterize(face)) expected.delete(cell);
    expect([...cells].sort()).toEqual([...expected].sort());
    expect(paths(markup)[0]).toBe(star);
  });

  test('is decorative and complete without any animation', () => {
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toMatch(/opacity|transform=/);
  });

  test('assembles in under a second and never moves with reduced motion', async () => {
    const css = await Bun.file('src/pages/login/PixelCat.module.scss').text();
    const travel = Number(css.match(/animation: assemble (\d+)ms/)?.[1]);
    const lastStart = Math.max(...CAT_PIXELS.map(({ delayMs }) => delayMs));
    expect(travel + lastStart).toBeLessThan(1000);
    const [still] = css.split('@media (prefers-reduced-motion: no-preference)');
    expect(still).not.toMatch(/animation|transition|translate:|scale:/);
  });
});
