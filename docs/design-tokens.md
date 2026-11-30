# Design tokens

Tokens are CSS custom properties (`--bond-*`) defined in
`src/core/styles/_tokens.scss`. They are the **runtime branding API**: a client
site changes them in `custom/styles/custom.css`, without Sass or a rebuild.
`src/core/styles/_bridge.scss` feeds them into Bootstrap's `--bs-*` variables, so
Bootstrap components (buttons, forms, alerts, accordions in 2sxc apps) follow
the brand too.

## Defaults: Bond huisstijl 2027

| Token | Value | Huisstijl |
| --- | --- | --- |
| `--bond-color-bg` | #fbf6f1 | papier |
| `--bond-color-surface` / `--bond-footer-bg` | #f6ede4 | zand |
| `--bond-color-surface-raised` | #ffffff | wit (cards, form fields) |
| `--bond-color-primary` | #fc9f82 | koraal (buttons, highlights; never text) |
| `--bond-color-on-primary`, `--bond-color-text` | #383e42 | antraciet |
| `--bond-color-primary-strong` | #a8432a | koraal-diep (links, labels, focus) |
| `--bond-color-primary-soft`, `--bond-color-border` | #f2c9b4 | abrikoos |
| `--bond-color-text-muted` | #6b5a52 | inkt-zacht |
| `--bond-color-input-border` | #8c7b73 | rand |
| `--bond-color-secondary` | #0e7c7b | petrol |
| `--bond-color-accent` / `-accent-alt` | #e6a93a / #5abcd2 | oker / turquoise |
| `--bond-font-body` | Museo Sans, weight 300 (headings 700, labels/buttons 500) | |
| `--bond-radius-button` / `-card` | pill / .5rem | |

Contrast: antraciet on papier 10.1:1, on koraal 5.4:1; koraal-diep on papier
5.6:1. The rule behind `-strong`: a brand colour that is too light for text
keeps its role as a fill, and everything that must be read or seen at 3:1
uses the strong shade.

## pnpm brand

```bash
pnpm brand --primary "#e23835" --secondary "#386bb7" --font "Inter" --radius .75rem [--background "#ffffff"]
```

prints a `:root { … }` block for a client: each colour with its `-rgb` twin,
a readable text colour on it, the hover direction (`-hover-mix`), a soft
shade, the `-strong` shade for text (darkened when the brand colour is too
light), the page background with `--background`, a regular body weight with
`--font`, and a WCAG 2.2 contrast report (exit code 1 on a `FAIL`). Add
`--out file` to write it to a file. Set the surfaces (`-bg`, `-surface`,
`-border`, `--bond-footer-bg`) too when the client should not keep Bond's
warm papier/zand look.

## Tokens

| Group | Tokens |
| --- | --- |
| Brand | `--bond-color-primary`, `-primary-rgb`, `-on-primary`, `-primary-strong`, `-primary-strong-rgb`, `-primary-soft`, `-hover-mix`, `-primary-hover`, `-primary-active`, `--bond-color-secondary`, `-secondary-rgb`, `-on-secondary`, `-secondary-hover-mix`, `-secondary-hover`, `--bond-color-accent`, `-accent-alt`, `--bond-color-highlight`, `--bond-color-label`, `--bond-facet` |
| Surfaces & text | `--bond-color-bg`, `-bg-rgb`, `-surface`, `-surface-raised`, `-text`, `-text-rgb`, `-heading`, `-text-muted`, `-border`, `-input-border`, `--bond-card-bg`, `--bond-card-border` |
| Links & states | `--bond-color-link`, `-link-rgb`, `-link-hover`, `-link-underline`, `--bond-link-underline-width`, `--bond-color-success`, `-warning`, `-danger`, `-info` |
| Header | `--bond-header-bg`, `-color`, `-link`, `-link-active`, `-border`, `-min-height`, `--bond-logo-height` |
| Footer | `--bond-footer-bg`, `-color`, `-muted`, `-link`, `-border` |
| Type | `--bond-font-body`, `-heading`, `-mono`, `--bond-font-size-base`, `-sm`, `-lg`, `--bond-line-height`, `-heading`, `--bond-font-size-lead`, `-label`, `--bond-font-weight-body`, `-medium`, `-heading`, `--bond-letter-spacing-heading`, `-label`, `--bond-h1-size` … `--bond-h4-size`, `--bond-measure` |
| Space & layout | `--bond-space-1` … `-6`, `--bond-section-space`, `--bond-module-space`, `--bond-container-max`, `--bond-gutter`, `--bond-sidebar-width` |
| Shape & depth | `--bond-radius-sm`, `-md`, `-lg`, `-pill`, `-button`, `-card`, `--bond-border-width`, `--bond-shadow-sm`, `-md`, `-lg`, `-card` |
| Focus | `--bond-focus-color`, `-width`, `-offset`, `-ring` |
| Motion | `--bond-duration-fast`, `--bond-duration`, `--bond-duration-slow`, `--bond-ease` (all 0 with reduced motion) |
| Read-only | `--bond-breakpoint-xs` … `-xxl` (from `_config.scss`, in `em` so they follow the visitor's text size; for `matchMedia()`, never parse them as px) |
| Read-only | `--bond-header-block-size` (sticky header height, set by `header.js`, used for `scroll-padding`) |
| Context | `--bond-surface: inverse` (set by `.bond-hero--image`): content helpers inside switch to their light-on-dark colours |

### Why `-rgb` twins

Bootstrap writes some colours as `rgba(var(--bs-primary-rgb), opacity)`. CSS
cannot turn a hex value into that triplet at runtime, so set both
`--bond-color-primary` and `--bond-color-primary-rgb` (`pnpm brand` does).

### Aliases and dark mode

Some tokens are aliases (`--bond-color-link` = primary-strong, `--bond-header-bg` =
bg …). A custom property is computed where it is declared, so the core
declares the aliases again in the dark block. A client may override an alias
directly; for dark mode, override it under `[data-bs-theme="dark"]` as well:

```css
:root { --bond-header-bg: #f6f0fa; }
[data-bs-theme="dark"] { --bond-header-bg: #1d1424; --bond-color-primary: #c79be0; --bond-color-primary-rgb: 199, 155, 224; }
```

## Build-time values

Breakpoints and container steps are media queries, which cannot use custom
properties: they are Sass in `src/core/styles/_config.scss` (framework-wide).
`--bond-container-max` does control the widest container step at runtime.
