import { expect, test } from 'bun:test';

test('login styles carry no hard-coded colors', async () => {
  for (const path of [
    'src/pages/LoginPage.module.scss',
    'src/pages/login/LoginForm.module.scss',
    'src/pages/login/PixelCat.module.scss',
  ]) {
    const css = (await Bun.file(path).text()).replace(/\/\/.*$/gm, '');
    expect(css).not.toMatch(/rgba\(255, 255, 255/);
    expect(css).not.toMatch(/#[\da-f]{3,8}\b/i);
  }
});
