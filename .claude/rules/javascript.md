---
paths:
  - "src/**/*.js"
---

# Browser JavaScript

- Progressive enhancement: the page works without JS.
- Initialisers via `onReady()` from `src/core/scripts/lib/ready.js` and
  idempotent (safe to run twice, e.g. after a DNN partial postback).
- DOM via `createElement` + `textContent`/properties; no `innerHTML`,
  `outerHTML`, `insertAdjacentHTML`, `eval`, string timers or `on*`
  properties - use `addEventListener`.
- No inline scripts; everything goes through the theme bundle (CSP).
- Passive scroll listeners and `requestAnimationFrame`; respect
  `prefers-reduced-motion`. Mind the `theme.js` budget.
