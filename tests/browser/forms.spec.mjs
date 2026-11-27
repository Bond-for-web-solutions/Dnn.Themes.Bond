// Forms and authentication enhancements (modern-web-guidance: forms,
// autofill-sign-in/sign-up, validate-input-after-interaction,
// required-field-feedback, accessible-error-announcement, style-parent-with-has).
// DNN's own forms stay DNN's: the theme never adds constraints to them, it
// mirrors DNN's validators into ARIA. Content forms (.bond-form) use the
// browser's :user-invalid state.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FORM = fs.readFileSync(path.join(here, '..', 'fixtures', 'modules', 'form.html'), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Insert extra markup into a rendered fixture page before it loads. */
async function inject(page, name, find, insert) {
  await page.route(`**/page/${name}`, async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace(find, (m) => insert(m));
    await route.fulfill({ response: res, body });
  });
}

test.use({ viewport: { width: 1280, height: 800 } });

test.describe('content forms (.bond-form)', () => {
  test.beforeEach(async ({ page }) => {
    await inject(page, 'article', '</main>', (m) => `${FORM}${m}`);
    await open(page, 'article');
  });

  test('no error before interaction; aria-invalid starts "false"', async ({ page }) => {
    for (const id of ['fv-name', 'fv-email', 'fv-topic', 'fv-message']) await expect(page.locator(`#${id}`)).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#fx-validate .bond-form__error')).toHaveCount(3);
    for (const el of await page.locator('#fx-validate .bond-form__error').all()) await expect(el).toBeHidden();
    await expect(page.locator('#fv-email')).toHaveAttribute('aria-describedby', 'fv-email-hint');
    await expect(page.locator('[data-bond-announcer][aria-live="polite"]')).toHaveCount(1);
  });

  test('error after leaving a field, linked and announced; cleared once fixed', async ({ page }) => {
    const name = page.locator('#fv-name');
    await name.fill('x');
    await name.fill('');
    await page.keyboard.press('Tab');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    const error = page.locator('#fv-name ~ .bond-form__error');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('id', 'fv-name-error');
    await expect(name).toHaveAttribute('aria-describedby', 'fv-name-error');
    await expect(page.locator('[data-bond-announcer]')).toHaveText('Name: Enter your name.');

    await name.fill('Ada');
    await expect(name).toHaveAttribute('aria-invalid', 'false');
    await expect(error).toBeHidden();
    expect(await name.getAttribute('aria-describedby')).toBeNull();
    await expect(page.locator('[data-bond-announcer]')).toHaveText('');
  });

  test('explicit data-bond-error keeps the hint and adds the error only while invalid', async ({ page }) => {
    const email = page.locator('#fv-email');
    await email.fill('not-an-address');
    await page.keyboard.press('Tab');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAttribute('aria-describedby', 'fv-email-hint fv-email-error');
    await expect(page.locator('#fv-email-hint')).toHaveCSS('color', await page.locator('#fv-email-error').evaluate((e) => getComputedStyle(e).color));
    await email.fill('ada@example.com');
    await expect(email).toHaveAttribute('aria-describedby', 'fv-email-hint');
    expect(await new AxeBuilder({ page }).include('#fx-validate').withTags(TAGS).analyze().then((r) => r.violations.map((v) => v.id))).toEqual([]);
  });

  test('text areas grow with their content where field-sizing is supported', async ({ page }) => {
    const area = page.locator('#fv-message');
    test.skip(!(await page.evaluate(() => CSS.supports('field-sizing', 'content'))), 'field-sizing unsupported: fixed rows (progressive enhancement)');
    const before = (await area.boundingBox()).height;
    await area.fill('one\ntwo\nthree\nfour\nfive\nsix');
    expect((await area.boundingBox()).height).toBeGreaterThan(before);
  });
});

test.describe('DNN registration (validators stay DNN\'s)', () => {
  const EMAIL = 'input[id$="Email_Email_TextBox"]';

  test('identifier hints and autocomplete for "email as username"', async ({ page }) => {
    await open(page, 'register');
    const email = page.locator(EMAIL);
    await expect(email).toHaveAttribute('autocomplete', 'username');
    await expect(email).toHaveAttribute('inputmode', 'email');
    await expect(email).toHaveAttribute('spellcheck', 'false');
    await expect(email).toHaveAttribute('autocapitalize', 'none');
    await expect(email).toHaveAttribute('type', 'text'); // never a native constraint on DNN's page-wide form
    await expect(email).toHaveAttribute('enterkeyhint', 'next');
    await expect(page.locator('input[id$="DisplayName_TextBox"]')).toHaveAttribute('enterkeyhint', 'done');
    expect(await page.locator('.dnnRegistrationForm [required]').count()).toBe(0);
  });

  test('a shown DNN validator sets aria-invalid, links its message and is announced', async ({ page }) => {
    await open(page, 'register');
    const email = page.locator(EMAIL);
    const validator = page.locator('[id$="Email_Email_TextBox_Required"]');
    await expect(email).toHaveAttribute('aria-invalid', 'false');
    await validator.evaluate((v) => { v.style.display = 'inline'; });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAttribute('aria-describedby', await validator.getAttribute('id'));
    await expect(page.locator('[data-bond-announcer]')).toHaveText('Email Address: Email Address is required.');
    // shown below the field, not as DNN's floating tooltip
    expect(await validator.evaluate((v) => getComputedStyle(v).position)).toBe('static');
    await validator.evaluate((v) => { v.style.display = 'none'; });
    await expect(email).toHaveAttribute('aria-invalid', 'false');
    expect(await email.getAttribute('aria-describedby')).toBeNull();
  });

  test('a failed submit moves focus to the first invalid field', async ({ page }) => {
    // Stand-in for ASP.NET client validation failing on the Register link.
    await page.addInitScript(() => {
      window.__doPostBack = () => {
        for (const v of document.querySelectorAll('.dnnRegistrationForm .dnnFormError')) v.style.display = 'inline';
      };
    });
    await open(page, 'register');
    await page.locator('.dnnRegistrationForm .dnnPrimaryAction').click();
    await expect(page.locator(EMAIL)).toBeFocused();
    await expect(page.locator(EMAIL)).toHaveAttribute('aria-invalid', 'true');
  });
});

test.describe('DNN login', () => {
  test('password toggle: constant name, state in aria-pressed', async ({ page }) => {
    await open(page, 'login');
    const toggle = page.locator('.bond-password__toggle');
    await expect(toggle).toHaveAttribute('aria-label', 'Show password');
    await expect(toggle).toHaveText(''); // eye icon only (CSS mask, aria-hidden)
    await expect(toggle.locator('.bond-password__icon')).toHaveAttribute('aria-hidden', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Show password');
    await expect(page.locator('input[id$="_txtUsername"]')).toHaveAttribute('spellcheck', 'false');
    await expect(page.locator('input[id$="_txtPassword"]')).toHaveAttribute('enterkeyhint', 'done');
  });

  test('a login error from the server receives focus so it is read out', async ({ page }) => {
    await inject(page, 'login', '<div class="dnnForm dnnLogin dnnClear">', (m) => `<div class="dnnFormMessage dnnFormValidationSummary" id="fx-login-error">Login failed. Check your username and password.</div>${m}`);
    await open(page, 'login');
    await expect(page.locator('#fx-login-error')).toBeFocused();
  });

  test('no focus is moved on a normal page load', async ({ page }) => {
    await open(page, 'login');
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  });
});
