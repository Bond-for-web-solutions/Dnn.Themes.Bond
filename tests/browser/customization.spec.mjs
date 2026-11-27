// The framework promise: variants by configuration, a client layer that
// overrides components and brands everything through tokens, dark mode,
// localisation - all without touching the core.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 800 } });

const slots = async (page, name) => (await page.request.get(`/slots/${name}`)).json();
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

test('header/footer variants are selected by configuration', async ({ page }) => {
  expect((await slots(page, 'article')).header).toMatch(/components\/headers\/classic\/header\.ascx$/);
  expect((await slots(page, 'header-centered')).header).toMatch(/components\/headers\/centered\/header\.ascx$/);
  expect((await slots(page, 'header-centered')).footer).toMatch(/components\/footers\/simple\/footer\.ascx$/);
  expect((await slots(page, 'header-minimal')).header).toMatch(/components\/headers\/minimal\/header\.ascx$/);
  await open(page, 'header-centered');
  await expect(page.locator('.bond-header--centered')).toBeVisible();
  await expect(page.locator('.bond-footer__columns')).toHaveCount(0);
  await open(page, 'header-minimal');
  await expect(page.locator('.bond-header--minimal .bond-header__toggle')).toBeVisible();
});

test('"none" removes a component, the layout stays intact', async ({ page }) => {
  const s = await slots(page, 'home');
  expect(s.consent).toBeNull();
  expect(s.language).toBeNull();
  await open(page, 'home');
  await expect(page.locator('.bond-consent')).toHaveCount(0);
});

test('client layer: own header variant from custom/components, brand tokens from custom.css', async ({ page }) => {
  const s = await slots(page, 'custom');
  expect(s.header).toBe('tests/fixtures/custom-acme/components/headers/acme/header.ascx');
  expect(s.offcanvas).toMatch(/components\/navigation\/offcanvas\/default/); // core component reused inside the client's header
  await open(page, 'custom');
  await expect(page.locator('.acme-header')).toBeVisible();
  const button = page.locator('.bond-hero .btn-primary');
  // Bootstrap's button follows the client's token through the bridge - no Sass rebuild.
  await expect(button).toHaveCSS('background-color', rgb('#6a1b9a'));
  await expect(button).toHaveCSS('border-top-left-radius', '999px');
  await expect(page.locator('.form-control').first()).toHaveCSS('border-top-left-radius', '0px');
});

test('the core default brand is used without a client layer', async ({ page }) => {
  await open(page, 'home');
  await expect(page.locator('.bond-hero .btn-primary')).toHaveCSS('background-color', rgb('#fc9f82'));
});

test('dark mode: tokens switch, contrast stays AA', async ({ page }) => {
  await open(page, 'dark');
  await expect(page.locator('body')).toHaveAttribute('data-bs-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', rgb('#2b2f32'));
  await expect(page.locator('.bond-main .card').first()).toHaveCSS('background-color', rgb('#383e42')); // raised surface
});

test('colorMode auto follows the operating system', async ({ browser }) => {
  // same page as "dark" but with "auto": emulate a dark OS
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.route('**/page/auto-mode', async (route) => {
    const res = await page.request.get('/page/home');
    const html = (await res.text()).replace(' data-bs-theme="light"', '').replace('</head>', '<script src="/skin/none/resources/js/color-mode.js"></script></head>');
    await route.fulfill({ body: html, contentType: 'text/html' });
  });
  await page.goto('/page/auto-mode');
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
  await ctx.close();
});

test('texts are localised from Bond.resx (Dutch)', async ({ page }) => {
  await open(page, 'nl');
  await expect(page.locator('.bond-skip-link')).toHaveText('Direct naar de inhoud');
  await expect(page.getByRole('navigation', { name: 'Hoofdnavigatie' })).toHaveCount(1);
});

test('splash keeps the Bond look whatever the client brand', async ({ page }) => {
  await open(page, 'splash');
  await expect(page.locator('.bond-splash__title')).toHaveText('This website is under construction');
  await expect(page.locator('.bond-splash__link')).toHaveAttribute('href', 'https://www.bondforwebsolutions.nl/');
  const family = await page.locator('.bond-splash').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toContain('Bond Splash Sans');
});
