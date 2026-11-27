// Component behaviour with mouse, keyboard and touch.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

test.describe('desktop menu', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('toggle opens a submenu; Escape closes it and returns focus', async ({ page }) => {
    await open(page, 'article');
    const toggle = page.locator('.bond-menu--main [aria-controls="bond-main-sub-41"]');
    const panel = page.locator('#bond-main-sub-41');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Tab'); // into the panel
    await expect(panel.locator('a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await expect(panel).toBeHidden();
  });

  test('hover opens; Escape dismisses while hovered (WCAG 1.4.13)', async ({ page }) => {
    await open(page, 'article');
    const item = page.locator('.bond-menu--main .bond-menu__item--parent').first();
    const panel = page.locator('#bond-main-sub-41');
    await item.hover();
    await expect(panel).toBeVisible();
    await page.locator('.bond-menu--main .bond-menu__link').nth(1).focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('header shows its shadow once stuck (scroll-state query or JS fallback)', async ({ page }) => {
    await open(page, 'article');
    const header = page.locator('[data-bond-header]');
    const shadow = () => header.evaluate((el) => getComputedStyle(el, '::after').opacity);
    await expect.poll(shadow).toBe('0');
    await page.mouse.wheel(0, 600);
    await expect.poll(shadow).toBe('1');
    expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    // scroll-padding source for WCAG 2.4.11 (focus not hidden under the sticky header)
    expect(await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--bond-header-block-size')))).toBeGreaterThan(0);
  });

  test('keyboard focus alone does not open a submenu (with JavaScript)', async ({ page }) => {
    await open(page, 'article');
    await page.locator('.bond-menu--main [aria-controls="bond-main-sub-41"]').focus();
    await expect(page.locator('#bond-main-sub-41')).toBeHidden();
  });
});

test.describe('mobile off-canvas menu', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test('opens as a modal dialog, traps focus, closes with Escape and returns focus', async ({ page }) => {
    await open(page, 'article');
    const opener = page.locator('[data-bond-offcanvas-open]').first();
    const dialog = page.locator('#bond-offcanvas');
    await opener.tap();
    await expect(dialog).toBeVisible();
    await expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(await dialog.evaluate((d) => d.open && d.matches(':modal'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toHaveAttribute('aria-expanded', 'false');
    await expect(opener).toBeFocused();
  });

  test('submenus expand by tap; backdrop tap closes', async ({ page }) => {
    await open(page, 'article');
    await page.locator('[data-bond-offcanvas-open]').first().tap();
    const toggle = page.locator('#bond-offcanvas [aria-controls="bond-mobile-sub-41"]');
    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#bond-mobile-sub-41')).toBeVisible();
    await page.mouse.click(5, 400); // backdrop, left of the panel
    await expect(page.locator('#bond-offcanvas')).toBeHidden();
  });

  test('Escape in an open submenu closes the submenu, not the dialog; the close button slides it out', async ({ page }) => {
    await open(page, 'article');
    await page.locator('[data-bond-offcanvas-open]').first().tap();
    const dialog = page.locator('#bond-offcanvas');
    const toggle = page.locator('#bond-offcanvas [aria-controls="bond-mobile-sub-41"]');
    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.focus();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog).toBeVisible();
    await page.locator('#bond-offcanvas [data-bond-offcanvas-close]').tap();
    await expect(dialog).toBeHidden();
    expect(await dialog.evaluate((d) => d.open || d.hasAttribute('data-closing'))).toBe(false);
  });

  test('drawer closes when the sheet is swiped away (scroll-snap)', async ({ page }) => {
    await open(page, 'article');
    const opener = page.locator('[data-bond-offcanvas-open]').first();
    const dialog = page.locator('#bond-offcanvas');
    await opener.tap();
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate((d) => Math.round(d.querySelector('.bond-offcanvas__sheet').getBoundingClientRect().right))).toBe(375);
    // A swipe is a native scroll of the drawer's scroller back to its start.
    await dialog.evaluate((d) => d.querySelector('.bond-offcanvas__scroller').scrollTo({ left: 0, behavior: 'instant' }));
    await expect(dialog).toBeHidden();
    await expect(opener).toHaveAttribute('aria-expanded', 'false');
    await expect(opener).toBeFocused();
  });

  test('closed submenus stay findable (hidden="until-found")', async ({ page }) => {
    await open(page, 'article');
    await page.locator('[data-bond-offcanvas-open]').first().tap();
    const panel = page.locator('#bond-mobile-sub-41');
    const supported = await page.evaluate(() => 'onbeforematch' in HTMLElement.prototype);
    await expect(panel).toHaveAttribute('hidden', supported ? 'until-found' : '');
    await expect(panel).toBeHidden();
  });

  test('without JavaScript the menu button still opens the dialog (Invoker Commands)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    const page = await context.newPage();
    await page.goto('/page/article');
    test.skip(!(await page.evaluate(() => 'commandForElement' in HTMLButtonElement.prototype).catch(() => false)), 'needs Invoker Commands');
    await page.locator('[data-bond-offcanvas-open]').first().click();
    await expect(page.locator('#bond-offcanvas')).toBeVisible();
    await expect(page.locator('#bond-mobile-sub-41 a').first()).toBeVisible();
    await page.locator('#bond-offcanvas [data-bond-offcanvas-close]').click();
    await expect(page.locator('#bond-offcanvas')).toBeHidden();
    await context.close();
  });

  test('back to top appears after scrolling and moves focus to main', async ({ page }) => {
    await open(page, 'sidebar');
    const link = page.locator('[data-bond-back-to-top]');
    await expect(link).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(link).toBeVisible();
    await link.tap();
    await expect(page.locator('#bond-main')).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  });
});

test.describe('authentication', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const name of ['login', 'login-inline']) {
    test(`${name}: DNN form is styled, enhanced and still the native form`, async ({ page }) => {
      await open(page, name);
      const user = page.locator('input[id$="_txtUsername"]');
      const pass = page.locator('input[id$="_txtPassword"]');
      await expect(user).toHaveAttribute('autocomplete', 'username');
      await expect(pass).toHaveAttribute('autocomplete', 'current-password');
      // labels stacked above full-width inputs (not DNN's 32% floated labels)
      const [label, input] = await Promise.all([page.locator('label[for$="_txtUsername"]').boundingBox(), user.boundingBox()]);
      expect(input.y).toBeGreaterThan(label.y + label.height - 1);
      expect(Math.round(input.height)).toBeGreaterThanOrEqual(44); // Firefox reports 43.99998 for 2.75rem
      // show/hide password keeps the native field (same id/name, DNN posts it)
      const toggle = page.locator('.bond-password__toggle');
      await toggle.click();
      await expect(pass).toHaveAttribute('type', 'text');
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await toggle.click();
      await expect(pass).toHaveAttribute('type', 'password');
      await expect(pass).toHaveAttribute('name', 'dnn$ctr381$Login$Login_DNN$txtPassword');
    });
  }

  test('registration: new-password on both password fields; email is the username when there is no username field', async ({ page }) => {
    await open(page, 'register');
    for (const el of await page.locator('.dnnRegistrationForm input[type="password"]').all()) await expect(el).toHaveAttribute('autocomplete', 'new-password');
    await expect(page.locator('input[id$="Email_TextBox"]')).toHaveAttribute('autocomplete', 'username');
  });
});

test.describe('notices, consent', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('a notice can be dismissed; focus goes to main', async ({ page }) => {
    await open(page, 'home');
    await page.locator('[data-bond-dismiss]').click();
    await expect(page.locator('.bond-notice')).toHaveCount(0);
    await expect(page.locator('#bond-main')).toBeFocused();
  });

  test('cookie consent: choice is stored, scripts run only after accept', async ({ page }) => {
    await open(page, 'consent');
    const banner = page.locator('[data-bond-consent]:not(script)');
    await expect(banner).toBeVisible();
    await page.evaluate(() => {
      const s = document.createElement('script');
      s.type = 'text/plain';
      s.setAttribute('data-bond-consent', 'analytics');
      s.text = 'window.__analyticsRan = true;';
      document.body.appendChild(s);
    });
    expect(await page.evaluate(() => window.__analyticsRan)).toBeUndefined();
    await banner.getByRole('button', { name: 'Accept' }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate(() => window.__analyticsRan)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('bond-consent'))).toBe('accept');
    await page.reload();
    await expect(page.locator('[data-bond-consent]:not(script)')).toBeHidden();
  });
});
