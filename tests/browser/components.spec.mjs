// Content helpers and UI components: generated content, focus after
// scrolling, entry/exit, consent (privacy), inverse surfaces.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 800 } });

test('breadcrumb: decorative divider, current page not by colour alone', async ({ page }) => {
  await open(page, 'article');
  const items = page.locator('.bond-breadcrumb li');
  const divider = await items.nth(1).evaluate((li) => getComputedStyle(li, '::before').content);
  expect(divider).toContain('/');
  // The divider is not part of the accessible name of the trail.
  const snapshot = await page.locator('.bond-breadcrumb nav').ariaSnapshot();
  expect(snapshot).not.toContain('"/"');
  const current = page.locator('.bond-breadcrumb [aria-current="page"] a');
  expect(Number(await current.evaluate((a) => getComputedStyle(a).fontWeight))).toBeGreaterThan(Number(await page.locator('.bond-breadcrumb li:not([aria-current]) a').first().evaluate((a) => getComputedStyle(a).fontWeight)));
});

test('back to top: hidden at the top, kept clear of the footer links, focus follows the scroll', async ({ page }) => {
  await open(page, 'article');
  const link = page.locator('[data-bond-back-to-top]');
  await expect(link).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(link).toBeVisible();
  const box = await link.boundingBox();
  for (const a of await page.locator('.bond-footer__bottom a').all()) {
    const r = await a.boundingBox();
    const overlaps = r && r.x < box.x + box.width && box.x < r.x + r.width && r.y < box.y + box.height && box.y < r.y + r.height;
    expect(overlaps).toBeFalsy();
  }
  await link.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await expect(page.locator('#bond-main')).toBeFocused();
  await expect(link).toBeHidden();
});

test('notice: dismissal plays an exit state, then removes the notice', async ({ page }) => {
  await open(page, 'home');
  const notice = page.locator('.bond-notice');
  await notice.evaluate((el) => {
    el.style.transitionDuration = '300ms';
    new MutationObserver(() => { if (el.hasAttribute('data-closing')) window.__closing = true; }).observe(el, { attributes: true });
  });
  await page.locator('[data-bond-dismiss]').click();
  await expect(notice).toHaveCount(0);
  expect(await page.evaluate(() => window.__closing)).toBe(true);
  await expect(page.locator('#bond-main')).toBeFocused();
});

test('consent: equal choices, can be reopened and changed, focus returns to the opener', async ({ page }) => {
  await open(page, 'consent');
  const banner = page.locator('section[data-bond-consent]');
  await expect(banner).toBeVisible();
  // Non-modal: the page behind stays usable; banner stays compact on desktop.
  const { height } = await banner.boundingBox();
  expect(height).toBeLessThan(800 * 0.15);
  const [accept, reject] = await Promise.all(['accept', 'reject'].map((c) => banner.locator(`[data-bond-consent-choice="${c}"]`).getAttribute('class')));
  expect(reject).toBe(accept);
  await banner.getByRole('button', { name: 'Only necessary' }).click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('bond-consent'))).toBe('reject');

  await page.evaluate(() => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Cookie settings';
    b.setAttribute('data-bond-consent-open', '');
    document.getElementById('bond-main').append(b);
  });
  const opener = page.getByRole('button', { name: 'Cookie settings' });
  await opener.click();
  await expect(banner).toBeVisible();
  await expect(banner.locator('[data-bond-consent-choice="accept"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(banner).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('bond-consent'))).toBe('accept');
});

test('hero image: brand helpers switch to light-on-dark (inverse surface)', async ({ page }) => {
  await open(page, 'home');
  const colors = await page.locator('.bond-hero--image .bond-hero__inner').evaluate((inner) => {
    const label = document.createElement('p');
    label.className = 'bond-label';
    label.textContent = 'Kicker';
    const more = document.createElement('a');
    more.className = 'bond-more';
    more.href = '/more';
    more.textContent = 'Read more';
    inner.append(label, more);
    const hero = getComputedStyle(inner).color;
    return { hero, label: getComputedStyle(label).color, more: getComputedStyle(more).color, arrow: getComputedStyle(more, '::after').color };
  });
  expect(colors.label).toBe(colors.hero);
  expect(colors.more).toBe(colors.hero);
  expect(colors.arrow).toBe(colors.hero);
});
