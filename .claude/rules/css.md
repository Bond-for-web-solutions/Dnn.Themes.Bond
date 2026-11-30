---
paths:
  - "src/**/*.scss"
  - "src/custom/**/*.css"
  - "stylelint.config.mjs"
  - "build/stylelint/**"
---

# CSS (details: `docs/css-architecture.md`)

- Everything scoped by a `.bond-*` class, BEM naming; element selectors only
  in `src/core/styles/_base.scss`; no ids, `!important` or `@layer`.
- Brand values only through `--bond-*` tokens; no hard-coded brand colours,
  fonts or font weights (use `--bond-font-weight-*`).
- `--bond-color-primary` is a fill colour (koraal fails as text); text, focus
  outlines and thin borders in the brand colour use `--bond-color-primary-strong`.
- The huisstijl is light-only: no dark header/footer bars by default.
- Bootstrap is customised only via `--bs-*` variables in
  `src/core/styles/_bridge.scss`, never by restyling Bootstrap classes.
- New colour tokens get dark-mode aliases (`bond-alias-tokens` mixin) and
  pass contrast in light and dark.
- Mobile first; tokens for spacing, colour and motion; reduced motion
  respected; touch targets at least 44 px.
- Client CSS (`custom/`): tokens on `:root` and own prefixed classes only;
  never target core `.bond-*` or Bootstrap classes.
- Never weaken the Stylelint `bond/*` rules to make lint pass.
