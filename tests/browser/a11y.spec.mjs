// Accessibility: axe-core (the engine behind Lighthouse's accessibility score)
// with the WCAG 2.0/2.1/2.2 A + AA rules, on every page, mobile and desktop,
// light and dark; plus keyboard checks axe cannot do.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ALL_PAGES, open } from './helpers.mjs';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// Known DNN-owned issues, per page: reported as annotations, not failures.
// ?ctl=login in a content layout: DNN swaps the page content (and its h1) for
// the login control. Bond sites use a login page with the auth layout instead.
const DNN_OWNED = { 'login-inline': ['page-has-heading-one'] };

async function axe(page, name = '') {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const owned = DNN_OWNED[name] || [];
  for (const v of results.violations.filter((x) => owned.includes(x.id))) test.info().annotations.push({ type: 'DNN limitation', description: `${v.id}: ${v.help}` });
  return results.violations.filter((v) => !owned.includes(v.id)).map((v) => `${v.id} (${v.impact}): ${v.help}\n   ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.failureSummary?.split('\n')[1] || ''}`).join('\n   ')}`);
}

for (const [label, viewport] of [['desktop', { width: 1280, height: 800 }], ['mobile', { width: 375, height: 812 }]]) {
  test.describe(`axe ${label}`, () => {
    test.use({ viewport, reducedMotion: 'reduce' });
    for (const name of ALL_PAGES) {
      test(`${name}`, async ({ page }) => {
        await open(page, name);
        expect(await axe(page, name)).toEqual([]);
      });
    }
    test('off-canvas menu open', async ({ page }) => {
      test.skip(label === 'desktop', 'the menu button only shows below lg');
      await open(page, 'article');
      await page.locator('[data-bond-offcanvas-open]').first().click();
      await expect(page.locator('#bond-offcanvas')).toBeVisible();
      expect(await axe(page)).toEqual([]);
    });
  });
}

test.describe('keyboard', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
    await open(page, 'article');
    await page.keyboard.press('Tab');
    const skip = page.locator('.bond-skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#bond-main')).toBeFocused();
  });

  test('focus is always visible (outline >= 2px)', async ({ page }) => {
    await open(page, 'home');
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const outline = await page.evaluate(() => {
        const el = document.activeElement;
        const s = getComputedStyle(el);
        return { tag: el.tagName, width: parseFloat(s.outlineWidth) || 0, style: s.outlineStyle, shadow: s.boxShadow };
      });
      expect(outline.width >= 2 && outline.style !== 'none' || outline.shadow !== 'none', JSON.stringify(outline)).toBeTruthy();
    }
  });

  test('targets are at least 24x24 CSS px (WCAG 2.5.8)', async ({ page }) => {
    await open(page, 'home');
    // Theme controls only: links inside module content (.Normal) are inline text
    // links, which WCAG 2.5.8 exempts.
    const small = await page.evaluate(() => [...document.querySelectorAll('header a, header button, footer a, .bond-back-to-top, .bond-offcanvas button')]
      .filter((el) => !el.closest('.Normal') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
      .map((el) => ({ el: `${el.tagName}.${el.className}`, ...el.getBoundingClientRect().toJSON() }))
      .filter((r) => r.width && (r.width < 24 || r.height < 24)));
    expect(small).toEqual([]);
  });
});
