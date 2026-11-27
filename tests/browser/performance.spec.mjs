// Lab Core Web Vitals and page weight (Chromium, "quality" project).
// Throttled like Lighthouse's mobile profile: 4x CPU slowdown, ~1.6 Mbps /
// 150 ms RTT. Measures what the THEME controls (DNN core scripts, modules and
// hosting add their own cost on a real site - see docs/quality.md).
//   LCP  <= 2500 ms     CLS <= 0.1     INP proxy (event duration) <= 200 ms
import { test, expect } from '@playwright/test';

const PAGES = ['home', 'article', 'sidebar', 'login'];

// One page at a time: parallel workers would share the CPU that each test throttles 4x.
test.describe.configure({ mode: 'serial' });

async function throttle(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return cdp;
}

async function observe(page) {
  await page.addInitScript(() => {
    window.__cwv = { lcp: 0, cls: 0, longTasks: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cwv.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cwv.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cwv.longTasks += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  });
}

test.describe('mobile, throttled', () => {
  test.use({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });

  for (const name of PAGES) {
    test(`${name}: LCP, CLS, blocking time`, async ({ page }) => {
      await observe(page);
      await throttle(page);
      await page.goto(`/page/${name}`, { waitUntil: 'load' });
      await page.waitForTimeout(1500); // let LCP/CLS settle
      const m = await page.evaluate(() => window.__cwv);
      test.info().annotations.push({ type: 'cwv', description: `LCP ${Math.round(m.lcp)} ms, CLS ${m.cls.toFixed(3)}, TBT ${Math.round(m.longTasks)} ms` });
      expect(m.lcp, 'LCP').toBeLessThanOrEqual(2500);
      expect(m.cls, 'CLS').toBeLessThanOrEqual(0.1);
      expect(m.longTasks, 'total blocking time').toBeLessThanOrEqual(200);
    });
  }

  test('INP proxy: opening the menu responds within 200 ms', async ({ page }) => {
    await throttle(page);
    await page.goto('/page/article', { waitUntil: 'load' });
    await page.evaluate(() => {
      window.__events = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__events.push(e.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
    });
    await page.locator('[data-bond-offcanvas-open]').first().tap();
    await expect(page.locator('#bond-offcanvas')).toBeVisible();
    await page.waitForTimeout(300);
    const worst = await page.evaluate(() => Math.max(0, ...window.__events));
    test.info().annotations.push({ type: 'inp', description: `worst interaction ${Math.round(worst)} ms` });
    expect(worst).toBeLessThanOrEqual(200);
  });
});

test('page weight: theme CSS + JS stay small; no render-blocking theme JS', async ({ page }) => {
  const sizes = {};
  page.on('response', async (res) => {
    const url = new URL(res.url());
    if (url.pathname.startsWith('/skin/')) sizes[url.pathname] = (await res.body()).length;
  });
  await page.goto('/page/home', { waitUntil: 'load' });
  const total = Object.entries(sizes).filter(([p]) => /\.(css|js)$/.test(p)).reduce((s, [, b]) => s + b, 0);
  test.info().annotations.push({ type: 'weight', description: JSON.stringify(sizes) });
  expect(total, 'theme CSS+JS bytes (decoded)').toBeLessThan(260_000);
  const blocking = await page.evaluate(() => [...document.querySelectorAll('head script[src]')].map((s) => s.getAttribute('src')));
  expect(blocking.every((s) => /head\.js$|color-mode\.js$/.test(s)), blocking.join(',')).toBe(true);
});
