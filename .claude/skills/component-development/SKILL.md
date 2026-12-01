---
name: component-development
description: Create, change or remove a Bond Theme component (slot variant like a header/footer, or a library component) - component.json contract, <slot>.ascx markup rules, BEM/token CSS, progressive-enhancement JS, texts in Bond.resx, test fixture pages. Use when adding a header/footer/navigation/ui variant, changing component markup, styles or scripts, or when BOND401-410/327/328/329/335 errors appear.
---

# Component development

Docs: `docs/components.md`, `docs/css-architecture.md`.

## Create

```bash
pnpm new:component ui/quote                                     # library
node build/bin/bond.mjs new-component headers/split --slot header   # slot variant
```

Slots and folders: header→headers, footer→footers, breadcrumb→navigation/breadcrumb,
subnav→navigation/subnav, search→search, language→navigation/language,
offcanvas→navigation/offcanvas, back-to-top→ui/back-to-top, consent→ui/cookie-consent.

## Contract (`component.json`)

`title`, `description`, optional `slot {name, folder, variant}` (must equal the
folder path), `styles` (`_x.scss`), `scripts` (`x.js`), `requires` (other
component ids: shared bases like `headers/base`, `navigation/menu`), `menus`
(`src/core/menus/<name>`). One `.ascx` max, named `<slot>.ascx`.

## Markup (`<slot>.ascx`)

- `<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>`
- Register every tag; Bond controls by relative path
  (`../../../controls/Text.ascx` from `components/x/y/`).
- No `<% %>`, no `<script runat="server">`, no panes, no inline scripts/handlers.
- DNN skin objects only with properties from DNN 10.0 (list in
  `build/lib/dnn-checks.mjs`, BOND329).
- Texts: `<bond:Text runat="server" Key="X.Y" Default="..." />`, key in
  `Bond.resx` AND `Bond.nl-NL.resx`. Attribute labels: `aria-labelledby` a
  visually-hidden span with a `bond:Text`.
- Nested slots are fine (`<bond:Slot Name="search" ...>` inside a header).
- Keep public hooks: `data-bond-header`, `data-bond-offcanvas-open` +
  `aria-controls="bond-offcanvas"`, `data-bond-menu`…

## CSS / JS

- One block `.bond-<name>`, BEM, tokens only, mobile first, ≥44px targets,
  `--bond-duration*` for motion. Stylelint must pass.
- JS: `import { onReady } from '<…>/core/scripts/lib/ready.js'`; idempotent
  init (mark with `data-…-ready`); `textContent` only; strings via `t()` from
  `lib/i18n.js` (+ add the key to `ScriptTextKeys` in Theme.ascx and `Js.*` in resx).

## Tests

Add or extend a page in `tests/fixtures/pages.mjs` (`config: { header: 'split' }`)
so it gets responsive/axe/SEO tests; add behaviour tests to
`tests/browser/behaviour.spec.mjs`; if it uses a new DNN skin object, add its
DNN markup to `SKIN_OBJECTS` in `tests/support/render.mjs`. Run
`pnpm build && pnpm test && pnpm test:browser`.

## Remove

Delete the folder, its `requires` references and config defaults; the build
must pass; note it in the release notes (`src/package/release-notes/v<version>.md`) (removing a variant clients may
select = major). `pnpm snapshot` at release makes Cleanup remove the files.
