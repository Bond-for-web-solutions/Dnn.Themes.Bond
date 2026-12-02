// `bond thumbnails`: draw the preview images DNN shows in its theme, layout
// and container pickers (Page Settings, Site Settings, module settings).
//
// DNN looks for <file>.png next to each layout/container .ascx and shows
// thumbnail_<file>.png in the pickers (like DNN's own Aperture theme). This
// renders a wireframe per layout/container in the Bond huisstijl with
// Playwright and writes both sizes to src/core/previews/. The build packages
// them next to the .ascx files and fails (BOND204) when one is missing.
// Run it after adding or changing a layout or container, then commit the PNGs.
import fs from 'node:fs';
import path from 'node:path';
import { dirs } from './project.mjs';
import { BondError, listFiles, rel } from './util.mjs';

export const PREVIEW_SIZE = 400;
export const THUMBNAIL_SIZE = 150;

// Huisstijl colours, fixed: previews show Bond, whatever a site's brand is.
const C = { papier: '#fbf6f1', zand: '#f6ede4', wit: '#ffffff', koraal: '#fc9f82', abrikoos: '#f2c9b4', inkt: '#383e42', lijn: '#d9cdc4', petrol: '#0e7c7b' };

// Building blocks (absolute boxes in a 400x400 canvas).
const box = (x, y, w, h, color, extra = '') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${color};${extra}"></div>`;
const lines = (x, y, w, n, gap = 16, color = C.lijn) => Array.from({ length: n }, (_, i) => box(x, y + i * gap, i === n - 1 ? w * 0.6 : w, 7, color, 'border-radius:4px')).join('');
const header = () => box(0, 0, 400, 44, C.wit) + box(20, 15, 46, 14, C.inkt, 'border-radius:3px') + [150, 200, 250].map((x) => box(x, 19, 34, 6, C.lijn, 'border-radius:3px')).join('') + box(316, 12, 64, 20, C.koraal, 'border-radius:10px');
const footer = () => box(0, 352, 400, 48, C.zand) + lines(20, 368, 120, 2, 12);
const crumb = (y = 56) => box(20, y, 90, 6, C.abrikoos, 'border-radius:3px');
const hero = (y, h, full = true) => box(full ? 0 : 20, y, full ? 400 : 360, h, C.zand) + box(full ? 20 : 36, y + 22, 170, 14, C.inkt, 'border-radius:4px') + box(full ? 20 : 36, y + 46, 120, 7, C.lijn, 'border-radius:4px') + box(full ? 20 : 36, y + 64, 66, 18, C.koraal, 'border-radius:9px') + box(full ? 320 : 300, y, full ? 80 : 80, h * 0.7, C.koraal) + box(full ? 290 : 270, y, 30, h * 0.4, C.abrikoos);

const LAYOUTS = {
  default: () => header() + crumb() + hero(72, 96, false) + lines(20, 188, 360, 5, 18) + lines(20, 286, 360, 3, 18) + footer(),
  sidebar: () => header() + box(0, 44, 104, 308, C.zand) + box(103, 44, 2, 308, C.abrikoos) + box(14, 62, 60, 8, C.inkt, 'border-radius:4px') + lines(14, 84, 76, 5, 20) + box(10, 186, 84, 70, C.wit, `outline:2px solid ${C.abrikoos};outline-offset:-2px;border-radius:5px`) + box(124, 58, 90, 6, C.abrikoos, 'border-radius:3px') + box(124, 78, 160, 14, C.inkt, 'border-radius:4px') + lines(124, 108, 256, 11, 20) + footer(),
  auth: () => box(0, 0, 400, 400, C.zand) + box(110, 60, 180, 280, C.wit, `outline:2px solid ${C.abrikoos};outline-offset:-2px;border-radius:8px`) + box(170, 84, 60, 14, C.inkt, 'border-radius:3px') + box(150, 116, 100, 12, C.inkt, 'border-radius:4px') + [150, 196].map((y) => box(130, y, 140, 26, C.wit, `outline:2px solid #8c7b73;outline-offset:-2px;border-radius:5px`) + box(130, y - 14, 50, 6, C.lijn, 'border-radius:3px')).join('') + box(130, 250, 140, 26, C.koraal, 'border-radius:13px') + box(130, 286, 140, 26, C.wit, `outline:2px solid ${C.koraal};outline-offset:-2px;border-radius:13px`),
  splash: () => box(296, 0, 104, 124, C.koraal) + box(258, 0, 38, 52, C.abrikoos) + box(150, 136, 100, 30, C.inkt, 'border-radius:4px') + box(110, 190, 180, 14, C.inkt, 'border-radius:4px') + lines(130, 218, 140, 2, 16) + box(180, 266, 40, 3, C.koraal, 'border-radius:2px') + box(130, 290, 140, 6, C.lijn, 'border-radius:3px'),
};

// Containers: a page outline (header + footer faded) with the module in focus.
const page = (inner) => box(0, 0, 400, 40, C.wit) + box(0, 360, 400, 40, C.zand) + inner;
const CONTAINERS = {
  Title: () => page(box(40, 80, 180, 16, C.inkt, 'border-radius:4px') + lines(40, 124, 320, 7, 24)),
  Card: () => page(box(40, 70, 320, 260, C.wit, `outline:3px solid ${C.abrikoos};outline-offset:-3px;border-radius:10px`) + box(64, 96, 150, 16, C.inkt, 'border-radius:4px') + lines(64, 136, 272, 6, 26)),
  None: () => page(lines(40, 90, 320, 8, 24, '#e6ddd6')),
};

const html = (body, scale) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}body{width:${PREVIEW_SIZE}px;height:${PREVIEW_SIZE}px;position:relative;overflow:hidden;background:${C.papier};zoom:${scale}}</style></head><body>${body}</body></html>`;

/** Names of the layouts/containers in the sources (file names without .ascx). */
export function previewTargets() {
  const names = (dir) => listFiles(dir).filter((f) => !f.includes('/') && f.endsWith('.ascx')).map((f) => f.slice(0, -5));
  return { layouts: names(dirs.layouts), containers: names(dirs.containers) };
}

export async function thumbnails() {
  const { chromium } = await import('@playwright/test');
  const { layouts, containers } = previewTargets();
  const missing = [...layouts.filter((n) => !LAYOUTS[n]), ...containers.filter((n) => !CONTAINERS[n])];
  if (missing.length) throw new BondError(`No preview drawing for: ${missing.join(', ')}. Add one to build/lib/thumbnails.mjs.`, 'BOND204');
  let browser;
  try { browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' }); } catch { browser = await chromium.launch(); }
  try {
    const jobs = [...layouts.map((n) => ['layouts', n, LAYOUTS[n]]), ...containers.map((n) => ['containers', n, CONTAINERS[n]])];
    for (const [kind, name, draw] of jobs) {
      const out = path.join(dirs.previews, kind);
      fs.mkdirSync(out, { recursive: true });
      for (const [size, file] of [[PREVIEW_SIZE, `${name}.png`], [THUMBNAIL_SIZE, `thumbnail_${name}.png`]]) {
        const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
        await page.setContent(html(draw(), size / PREVIEW_SIZE));
        fs.writeFileSync(path.join(out, file), await page.screenshot({ type: 'png', animations: 'disabled' }));
        await page.close();
      }
      console.log(`bond: ${rel(path.join(out, `${name}.png`))} (+ thumbnail_)`);
    }
  } finally {
    await browser.close();
  }
  return true;
}
