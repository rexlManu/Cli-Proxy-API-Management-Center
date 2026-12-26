import { expect, test } from 'bun:test';

// The rest of the login page is Tailwind, where lint rejects raw colours.
test('the cat carries no hard-coded colors', async () => {
  const css = await Bun.file('src/pages/login/PixelCat.module.css').text();
  expect(css).not.toMatch(/rgba?\(/);
  expect(css).not.toMatch(/#[\da-f]{3,8}\b/i);
});
