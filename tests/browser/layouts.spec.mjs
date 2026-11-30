// Every page on every device class: renders without errors, no horizontal
// scrolling, the right navigation for the width, and a screenshot baseline.
import { test, expect } from '@playwright/test';
import { ALL_PAGES, VIEWPORTS, open, horizontalOverflow } from './helpers.mjs';

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: !!vp.touch, reducedMotion: 'reduce' });

    for (const name of ALL_PAGES) {
      test(`${name}: renders, no horizontal scroll`, async ({ page }) => {
        const problems = await open(page, name);
        expect(problems, problems.join('\n')).toEqual([]);
        expect(await horizontalOverflow(page)).toBeNull();
        await expect(page.locator('main#bond-main')).toBeVisible();
      });
    }

    test('header navigation fits the width', async ({ page }) => {
      await open(page, 'article');
      const wide = vp.width >= 992;
      await expect(page.locator('.bond-header__nav')).toBeVisible({ visible: wide });
      await expect(page.locator('.bond-header__toggle')).toBeVisible({ visible: !wide });
    });

    test('visual baseline: home and article', async ({ page, browserName }) => {
      test.skip(vp.width > 2000 && browserName === 'firefox', 'ultrawide screenshots: Chromium only (time)');
      for (const name of ['home', 'article']) {
        await open(page, name);
        await expect(page).toHaveScreenshot(`${name}-${vp.name}.png`, { fullPage: true });
      }
    });
  });
}

test.describe('every page, desktop baseline', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  for (const name of ALL_PAGES) {
    test(`visual ${name}`, async ({ page }) => {
      await open(page, name);
      await expect(page).toHaveScreenshot(`page-${name}.png`, { fullPage: true });
    });
  }
});
