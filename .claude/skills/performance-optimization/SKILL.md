---
name: performance-optimization
description: Keep the Bond Theme fast - size budgets (BOND371), Bootstrap subset and utilities cost, one stylesheet + one deferred script, fonts, hero/LCP images, CLS, interaction latency, IIS compression and caching, and how to separate theme cost from DNN/module cost in Lighthouse. Use when a budget fails, when adding fonts/images/JS or Bootstrap parts, when CWV tests fail, or when asked about page speed or Lighthouse scores of a site.
---

# Performance

Docs: `docs/quality.md#performance-and-core-web-vitals`.

## Budgets (`bond.config.json`)

skin.css ≤ 32 KB brotli (≈24 today: Bootstrap subset + core + components),
theme.js ≤ 4.8 KB (raised from 4.5 KB in 2026-11 for form error announcements,
the swipe drawer, consent withdrawal and the back-to-top fallback), head.js ≤
0.45 KB, splash.css ≤ 1.6 KB. Raising a budget
needs a reason in the PR.

## Levers

- Bootstrap parts: `src/core/styles/_bootstrap.scss` (remove what no site needs;
  utilities are the largest part — 2sxc apps rely on them, measure first).
- No JS for things CSS can do; scripts progressive and deferred; Bootstrap JS
  only via `"bootstrapJs": true`.
- Fonts: system stack by default; clients self-host woff2, `font-display: swap`,
  max 2 weights; preload only the LCP font.
- LCP: hero as `<img>` with width/height + `fetchpriority="high"`, never a CSS
  background; no lazy-loading above the fold. CLS: dimensions on all media,
  no late-injected banners above content (consent is fixed/overlay).
- Interactions: passive scroll listeners + rAF (see header.js), no layout
  thrash in handlers.

## Measuring

- `pnpm test:browser --project quality` (Chromium, 4× CPU, 1.6 Mbps, 150 ms,
  compressed): LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms, interaction ≤ 200 ms.
- Real site: Lighthouse in Chrome DevTools (incognito, mobile) / PageSpeed
  Insights. Attribute by URL: `/Skins/Bond.Theme/` = theme; `/Resources/`,
  `ScriptResource.axd`, `/DesktopModules/` = DNN/modules.
- Server: IIS static + dynamic compression (Brotli/gzip), long client cache
  for `/Portals` (DNN's `?cdv=` busts it on upgrade).
