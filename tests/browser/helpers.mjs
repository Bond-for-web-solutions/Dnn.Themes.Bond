// Shared helpers for the browser tests.
import { PAGES } from '../fixtures/pages.mjs';

export const ALL_PAGES = Object.keys(PAGES);

/** Devices from small phone to ultrawide, incl. landscape phone and touch tablet. */
export const VIEWPORTS = [
  { name: 'phone', width: 360, height: 740, touch: true },
  { name: 'phone-landscape', width: 740, height: 360, touch: true },
  { name: 'tablet', width: 820, height: 1180, touch: true },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'ultrawide', width: 3440, height: 1440 },
];

/** Open a test page and fail on console errors / failed requests. */
export async function open(page, name, { allowConsole = [] } = {}) {
  const problems = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !allowConsole.some((re) => re.test(msg.text()))) problems.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => problems.push(`requestfailed: ${req.url()}`));
  page.on('response', (res) => { if (res.status() >= 400) problems.push(`HTTP ${res.status()}: ${res.url()}`); });
  await page.goto(`/page/${name}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  return problems;
}

/** Widest element that sticks out of the viewport (horizontal scroll), or null. */
export async function horizontalOverflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= vw + 1) return null;
    let worst = null;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && (!worst || r.right > worst.right)) worst = { right: Math.round(r.right), tag: el.tagName, cls: el.className && String(el.className).slice(0, 80) };
    }
    return { scrollWidth: document.documentElement.scrollWidth, viewport: vw, worst };
  });
}
