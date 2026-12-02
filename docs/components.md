# Components

A component is a folder below `src/components/` with a `component.json`. Its id
is the folder path (`headers/classic`). Two kinds:

- **Slot variants** (have `slot` in `component.json` and a `<slot>.ascx`):
  loaded by `<bond:Slot>` in the layouts, chosen by configuration.
- **Library components** (styles/scripts only): Bond classes for content and
  for other components (`hero`, `forms`, `ui/cards`, `ui/alerts`,
  `navigation/menu`, `headers/base`, `footers/base`).

Every component's styles go into `skin.css` and its scripts into `theme.js`,
in dependency order (`requires` first). Unused variants cost a few hundred
bytes of CSS; that keeps one cacheable stylesheet for every page.

## Catalogue

| Component | What it is |
| --- | --- |
| `headers/classic` | Logo left; menu, search, account right; off-canvas below `lg` |
| `headers/base` | Shared header shell: sticky shadow through `@container scroll-state(stuck)` (scroll-listener fallback elsewhere); writes the header height to `--bond-header-block-size` for `scroll-padding` (WCAG 2.4.11) |
| `headers/centered` | Utility row, centred logo, centred menu row |
| `headers/minimal` | Logo + menu button on every size; all navigation in the dialog |
| `footers/columns` | Logo + tagline, page links, bottom bar (copyright, privacy, terms, login) |
| `footers/simple` | Bottom bar only |
| `navigation/menu` | Disclosure menus for `src/core/menus/main` and `mobile` (keyboard, touch, hover on hover-capable pointers, WCAG 1.4.13). Desktop panels flip at the viewport edge where anchor positioning is supported; closed mobile panels are `hidden="until-found"` (find-in-page opens them) |
| `navigation/offcanvas/default` | Native modal `<dialog>` with the mobile menu and account links. Without JS the menu button opens it through `commandfor`/`command="show-modal"` (a sliding panel, `closedby="any"`); with JS it is a swipeable drawer (scroll snap; closed by swipe, tap beside it, Escape or the close button). No slide with reduced motion; page scroll contained by `overscroll-behavior` |
| `navigation/breadcrumb/default` | DNN breadcrumb, clean markup + schema.org, hidden on top-level pages; separators are hidden from screen readers, long ancestors are cut with an ellipsis and expand on hover/focus |
| `navigation/subnav/default` | Section navigation for the sidebar layout (labelled by an `<h2>`) |
| `navigation/language/links` | DNN language links (multilingual sites) |
| `search/default` | Search icon that opens DNN's search box in a native popover that drops down under it (site search, live results; `<search>` landmark) |
| `hero` | `.bond-hero` markup for HeroPane content; `.bond-hero--blocks` adds the huisstijl colour blocks. Image contract: one `<img class="bond-hero__image">` with `fetchpriority="high"`, never `loading="lazy"`, `srcset` + `sizes="100vw"`, `width`/`height`. `.bond-hero--image` sets `--bond-surface: inverse`, so labels, marks and links inside turn light |
| `forms` | `.bond-form` helpers on top of Bootstrap forms: errors only after interaction (`:user-invalid`), `.bond-form__error--deferred`, `data-bond-error="<id>"` on a field names its error message (kept in `aria-describedby`/`aria-invalid` by `forms.js`), textareas grow with their content |
| `ui/brand` | Huisstijl elements for content: `.bond-label` (eyebrow), `.bond-mark` (highlighted keyword), `.bond-facet` (first letter), `.bond-lead`, `.bond-more` (link with arrow) |
| `ui/cards` | `.bond-card` (Bootstrap card with tokens), used by the Card container |
| `ui/alerts` | `.bond-notice` + dismiss behaviour (also Bootstrap alerts without Bootstrap JS); dismissed notices fade out (no movement with reduced motion) |
| `ui/back-to-top/default` | Back-to-top link: shown as soon as the page is scrolled (`scroll-state` query, IntersectionObserver fallback); focus moves to `<main>` after the scroll. The footer keeps its corner free |
| `ui/cookie-consent/banner` | Opt-in consent banner (non-modal `popover="manual"`, never takes focus), gates `<script type="text/plain" data-bond-consent>`. Accept and reject look the same; any element with `data-bond-consent-open` (e.g. a footer link "Cookie settings") reopens it so a choice can be changed |

## component.json

```json
{
  "$schema": "../../../build/schema/component.schema.json",
  "title": "Classic header",
  "description": "One sentence: what it is, when to use it.",
  "slot": { "name": "header", "folder": "headers", "variant": "classic" },
  "styles": ["_classic.scss"],
  "scripts": ["classic.js"],
  "requires": ["headers/base", "navigation/offcanvas/default"],
  "menus": ["main"]
}
```

The build validates it (BOND401–410): files exist, required components and
menus exist, slot folder/variant match the folder, no stray `.ascx`, no cycles.

## Create a component

```bash
pnpm new:component ui/quote                           # library component
node build/bin/bond.mjs new-component headers/split --slot header   # a new header variant
```

Then fill in the description, write the markup/styles/script, select it
(`"header": "split"` in `src/config/theme.json` to make it the default, or in a
site's `custom/config/theme.json`), and run `pnpm build && pnpm test:browser`.
Add a page to `tests/fixtures/pages.mjs` that uses it, so it gets the
responsive, accessibility and behaviour tests.

### Rules (enforced)

- Markup: `Inherits="System.Web.UI.UserControl"`, register every tag, no
  `<% %>` blocks, no `<script runat="server">` (only `src/core/controls/`), no
  panes, no inline scripts/handlers; DNN skin-object properties must exist in
  DNN 10.0 (BOND329); texts through `<bond:Text Key>` with the key in
  `Bond.resx` (+ `Bond.nl-NL.resx`).
- CSS: one BEM block `.bond-<name>`, tokens only (no hard-coded brand colours),
  mobile first, no ids/`!important`/`@layer`, never restyle Bootstrap classes
  ([css-architecture.md](css-architecture.md)).
- JS: progressive enhancement; idempotent initialiser registered with
  `onReady()` from `src/core/scripts/lib/ready.js`; `textContent`/properties only,
  never `innerHTML`; user-facing strings via `t()` from `lib/i18n.js`.
- Accessibility: keyboard operable, visible focus, 44 px targets, ARIA only
  where native HTML is not enough.

## Removing a component

Delete the folder, remove it from other components' `requires` and from
`src/config/theme.json`. The build fails (BOND327/328/404) until nothing refers to
it. Sites that still select it in `custom/config/theme.json` fall back to the
layout's default variant at runtime; the next release's Cleanup removes the
files from installed sites (`pnpm snapshot` per release).
