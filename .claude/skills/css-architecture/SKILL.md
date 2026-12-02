---
name: css-architecture
description: CSS rules of the Bond Theme - DNN load order, .bond-* scoping and BEM, tokens vs the Bootstrap bridge, element selectors only in _base.scss, no ids/!important/@layer, specificity against DNN's default.css, dark mode aliases, client CSS rules. Use whenever writing or reviewing SCSS in src/core/ or src/components/, client CSS in custom/, when Stylelint (bond/*) fails, when a style "doesn't apply" or leaks into DNN modules, or when branding/Bootstrap colours don't follow tokens.
---

# CSS architecture

Docs: `docs/css-architecture.md`, `docs/design-tokens.md`.

## Load order

default.css (5, unlayered, element reset) → module CSS (10) → `skin.css` (15) →
`<layout>.css` (20) → `custom/styles/custom.css` (32) → `portal.css` (35).

## Which file may select what

| File | Selectors |
| --- | --- |
| `src/core/styles/_base.scss` | elements (the only place) |
| `src/core/styles/_bridge.scss` | Bootstrap classes, ONLY `--bs-*` declarations (+ container max-width) |
| `src/core/styles/_tokens.scss` | `:root`, `[data-bs-theme=dark]` token blocks |
| `src/core/styles/_dnn.scss`, `src/core/authentication/_auth.scss` | `.bond-theme .dnn…` (DNN classes inside the Bond scope) |
| everything else in src/core/components | starts with a `.bond-*` class |
| `custom/**` (client) | client-prefixed classes + tokens; never `.bond-*`/Bootstrap |

## Recipes

- Branding/Bootstrap colour wrong → change a token; if Bootstrap does not
  follow, add the mapping in `_bridge.scss` (needs `-rgb` twins for colours
  used with opacity).
- DNN rule wins → match its specificity with one `.bond-theme` prefix (body
  class); look up the rule in `tests/fixtures/dnn/` (DNN 10.4 CSS). Never ids
  or `!important`.
- Auth forms (`_auth.scss`): DNN's CSS is reverted (`all: revert` under
  `$auth`, 0,3,0) and everything is styled from scratch; new rules go under
  `#{$auth}` with at most one more class (Stylelint 0,4,2), states in
  `:where()`. `auth-isolation.spec.mjs` fails if any DNN rule still shows.
- New derived token (`var()` of another token) → add it to the
  `bond-alias-tokens` mixin so dark mode recomputes it.
- Hard-coded colour/px spacing in a component → replace with a token.
- Spacing (`docs/css-architecture.md#spacing`): between elements = the
  parent's flex/grid `gap`; inside a box = one `padding` shorthand; `margin: 0`
  only as a reset. Element that is also `.container` →
  `@include bond-container-padding($start, $end)`. No `margin-*`/`padding-*`
  longhands (Stylelint). Margin only next to markup we don't own (DNN forms,
  content helpers), with a disable comment saying why. Module rhythm is the
  pane's `gap` (containers have no spacing).
  Flex/grid around module content changes margin collapsing: check the
  screenshot diffs.
- Brand colour as text, focus outline or thin border → `--bond-color-primary-strong`
  (koraal is 2:1 on papier). `--bond-color-primary` is for fills with
  `--bond-color-on-primary` text on top.
- Font weights: tokens (`-body` 300, `-medium` 500, `-heading` 700). Museo
  Sans has no 400/600 in the package; a literal 600 renders as fake bold.
- Breakpoints: `@include media-breakpoint-up(lg)` (Bootstrap mixins are
  available in every component partial).
- `url()` is relative to the output (skin root): `url("assets/…")`.

## Checks

`pnpm lint:css` (bond/selector-scope, bond/bem, bond/no-bootstrap-restyle,
bond/custom-layer, no ids/!important/@layer, specificity ≤ 0,4,2, spacing
rules), then
`pnpm build` (BOND350/364/371) and `pnpm test:browser` (axe contrast, visual
diffs, dark mode).
