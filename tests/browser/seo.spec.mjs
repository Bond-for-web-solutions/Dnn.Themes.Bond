// SEO and HTML structure the theme is responsible for (DNN owns title,
// description, canonical and robots: those are configured per page in DNN).
import { test, expect } from '@playwright/test';
import { ALL_PAGES, open } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 800 } });

for (const name of ALL_PAGES) {
  test(`${name}: semantic structure`, async ({ page }) => {
    await open(page, name);
    const report = await page.evaluate(() => {
      const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => h.getClientRects().length);
      const levels = headings.map((h) => Number(h.tagName[1]));
      const skips = levels.slice(1).map((l, i) => (l > levels[i] + 1 ? `${levels[i]}->${l}` : null)).filter(Boolean);
      return {
        lang: document.documentElement.lang,
        viewport: !!document.querySelector('meta[name="viewport"][content*="width=device-width"]'),
        h1: document.querySelectorAll('h1').length,
        skips,
        main: document.querySelectorAll('main').length,
        // DNN renders its LinkButtons (login, search, register) as javascript:__doPostBack
        // links; those controls carry DNN's generated ids (dnn_...). Reported, not failed.
        // DNN's field-help tooltip has a "pin" link (href="#", no id); the theme hides
        // the tooltip on auth forms and shows its text as a hint (auth.js).
        badLinks: [...document.querySelectorAll('a[href]')].filter((a) => /^\s*(javascript:|#\s*$)/i.test(a.getAttribute('href')) && !/^dnn_/.test(a.id) && !a.closest('.dnnTooltip')).map((a) => a.outerHTML.slice(0, 80)),
        dnnPostbackLinks: [...document.querySelectorAll('a[href^="javascript:__doPostBack"]')].map((a) => a.id),
        emptyLinks: [...document.querySelectorAll('a[href]')].filter((a) => !(a.textContent.trim() || a.getAttribute('aria-label') || a.querySelector('img[alt]:not([alt=""]), svg[aria-label]'))).map((a) => a.outerHTML.slice(0, 100)),
        imgNoAlt: [...document.querySelectorAll('img:not([alt])')].map((i) => i.src),
        imgNoSize: [...document.querySelectorAll('img')].filter((i) => !(i.getAttribute('width') && i.getAttribute('height'))).map((i) => i.src),
        inlineScripts: [...document.querySelectorAll('script:not([src])')].filter((s) => !/^application\/ld\+json$|^text\/plain$/.test(s.type)).length,
        legibleText: [...document.querySelectorAll('p, li, a, span, label')].filter((el) => el.getClientRects().length && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12).length,
      };
    });
    expect(report.lang).toMatch(/^[a-z]{2}(-[A-Z]{2})?$/);
    expect(report.viewport).toBe(true);
    expect(report.main).toBe(1);
    if (report.dnnPostbackLinks.length) test.info().annotations.push({ type: 'DNN limitation', description: `postback links rendered by DNN: ${report.dnnPostbackLinks.join(', ')}` });
    // ?ctl=login inside a content layout: DNN replaces the page content with its
    // login control, so the page's h1 is gone (use a login page with the auth layout).
    expect(report.h1, 'exactly one h1 (the page content)').toBe(name === 'login-inline' ? 0 : 1);
    expect(report.skips, 'no skipped heading levels').toEqual([]);
    expect(report.badLinks).toEqual([]);
    expect(report.emptyLinks).toEqual([]);
    expect(report.imgNoAlt).toEqual([]);
    expect(report.imgNoSize, 'images need width/height (CLS)').toEqual([]);
    expect(report.inlineScripts, 'no inline scripts (CSP)').toBe(0);
    expect(report.legibleText, 'text >= 12px').toBe(0);
  });
}

test('landmarks: header, navigation, main, footer', async ({ page }) => {
  await open(page, 'article');
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(1);
});

test('breadcrumb: schema.org BreadcrumbList with aria-current', async ({ page }) => {
  await open(page, 'article');
  const list = page.locator('.bond-breadcrumb ol[itemtype="https://schema.org/BreadcrumbList"]');
  await expect(list).toHaveCount(1);
  await expect(list.locator('[itemprop="itemListElement"]')).toHaveCount(2);
  await expect(list.locator('li[aria-current="page"]')).toHaveCount(1);
});

test('content is server-rendered: navigation and text exist without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto('/page/home');
  await expect(page.locator('.bond-menu--main a[href="/services"]')).toBeVisible();
  await expect(page.locator('h1')).toHaveText(/Websites that work/);
  // keyboard users without JS still reach submenus (CSS :focus-within)
  await page.locator('.bond-menu--main [aria-controls="bond-main-sub-41"]').focus();
  await expect(page.locator('#bond-main-sub-41')).toBeVisible();
  await context.close();
});
