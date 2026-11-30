# CSS architecture

## Load order on a DNN page

```text
DNN default.css (priority 5, unlayered, element reset)
module CSS (10)
skin.css (15)          Bootstrap subset + Bond core + all components
<layout>.css (20)      splash.css on the splash layout only
container CSS (25/30)  none: container styles are in skin.css
custom/styles/custom.css (32)   the client layer
portal.css (35)        Site Settings > Custom CSS
```

`skin.css` comes after `default.css`, so equal specificity wins without
tricks. Where DNN's own rules are more specific (forms), Bond adds one
`.bond-theme` class (on `<body>`), never an id or `!important`.

## Layers of the stylesheet (`src/core/styles/skin.scss`)

| File | Role | May select |
| --- | --- | --- |
| `_config.scss` | Sass configuration for Bootstrap (build-time) | — |
| `_bootstrap.scss` | Bootstrap 5.3 subset | Bootstrap's own selectors |
| `_tokens.scss` | `--bond-*` tokens, light + dark | `:root`, `[data-bs-theme]` |
| `_bridge.scss` | Tokens → Bootstrap `--bs-*` variables | Bootstrap classes, **only to set `--bs-*` variables** |
| `_spacing.scss` | Spacing mixins (no CSS output), see [Spacing](#spacing) | — |
| `_base.scss` | Element defaults | **The only file with element selectors** |
| `_accessibility.scss` | Skip link, reduced motion | `.bond-*` |
| `_layout.scss` | Main, panes, containers, sidebar and auth layouts | `.bond-*` |
| `_dnn.scss` | DNN integration (empty panes, edit mode, DNN messages and buttons) | `.bond-theme .dnn*` |
| `../authentication/_auth.scss` | DNN login/registration forms | `.bond-theme .dnnLogin …` |
| components (generated import) | Component styles | their own `.bond-<block>` |
| `_print.scss` | Print | `.bond-*` |

## Rules (Stylelint + build)

- **Scope:** every selector starts with a `.bond-*` class
  (`bond/selector-scope`), except `_base.scss` and `_bridge.scss`. Wrapping
  DNN markup is fine *inside* a Bond scope: `.bond-breadcrumb .dnnBreadcrumb ol`.
- **BEM:** `.bond-block__element--modifier`, lowercase (`bond/bem`); state
  classes `is-*`.
- **Bootstrap is customised through variables only** (`bond/no-bootstrap-restyle`):
  never `.btn-primary { background: … }` outside `_bridge.scss`. Changing a
  token changes Bootstrap everywhere, including 2sxc apps.
- **No** ids, `!important`, `@layer` (DNN's CSS is unlayered: layered rules
  would lose to all of it). Max specificity `0,4,2`, max 5 compound selectors.
- **Tokens, not values:** colours, spacing, radii, shadows, durations come
  from `--bond-*` tokens. Hard-coded brand colours belong to no core file.
- **Mobile first:** base styles for small screens, `media-breakpoint-up()` to
  add; no fixed heights; `clamp()`/`auto-fit` grids instead of device lists.
- **Motion** through `--bond-duration*` (zero with `prefers-reduced-motion`).
- **`url()`** paths are relative to the output file (the skin root for
  `skin.css`): `url("assets/…")`. The build checks they resolve (BOND364).
- **Client CSS** (`custom/`): tokens on `:root`, own prefixed classes; never
  `.bond-*` or Bootstrap classes (`bond/custom-layer`).

Deliberate exceptions need a described disable comment:
`/* stylelint-disable-next-line bond/selector-scope -- why */`.

## Spacing

One system, enforced by Stylelint (`property-disallowed-list`,
`declaration-property-value-allowed-list`):

- **Between elements:** the parent's `gap` (`display: flex` with
  `flex-direction: column` for stacks, `row` for rows; or grid). Different
  spacing for one pair means a different parent, not a margin.
- **Inside a box** (section, card, button, wrapper): one `padding` shorthand
  with `--bond-space-*` / `--bond-module-space` / `--bond-section-space`
  tokens. No `padding-top`, `padding-inline`, ... and no `margin-*` longhands.
- **`margin: 0`** only resets browser and Bootstrap reboot defaults (headings,
  `p`, lists, `<dialog>`) on Bond elements.
- **An element that is also a `.container`:** `@include
  bond-container-padding($start, $end)` (`_spacing.scss`), which keeps the
  container gutters in the shorthand.
- **Pseudo-element glyphs** (`::before`/`::after` arrows, separators, `*`):
  `gap` when the parent is a flex row (breadcrumb items); otherwise padding
  inside the glyph's own box, so a flex row never underlines the glyph.

**Exceptions (margin with a described disable comment):** spacing whose
siblings are not ours. Bootstrap's own CSS (reboot, `.alert`, `mb-*`
utilities) keeps its margins: client module content depends on them. The
Plain container keeps `margin-bottom`, because it must collapse with the
module content's last margin (a gap or padding would add 1rem below every
Plain module that ends in a `<p>`). DNN's login/registration forms and
`.dnnFormMessage` keep margins, because DNN's parent also holds validators
and provider markup. `.bond-notice` and `.bond-label` keep theirs, because they
live in the editor's HTML flow. Anything new outside these cases uses `gap`.
