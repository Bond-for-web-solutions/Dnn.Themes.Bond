# Customising a client site

All client work happens in the **client layer** on the site:
`Portals/_default/Skins/Bond.Theme/custom/` (start it by copying
`custom.sample` there, once). The Bond Theme package never contains a
`custom/` folder or root files named `custom-*.ascx`, so installing a newer
Bond Theme never overwrites or deletes them. This is enforced by the build
(BOND380/381) and by the Cleanup generator, and proven by
`tests/integration/upgrade.test.mjs`.

```text
custom/
  config/theme.json      which variant per slot, options          -> configuration.md
  styles/custom.css      brand tokens first, then client CSS      -> design-tokens.md
  scripts/custom.js      client JavaScript (end of the page)
  components/            client components and slot overrides     -> below
  assets/                fonts, images referenced from custom.css
  layouts/               example client layout (copy to the skin root)
custom-<name>.ascx       client layouts, at the skin ROOT (DNN only lists root .ascx)
```

| Want to change | Do this | Never |
| --- | --- | --- |
| Colours, fonts, radius, spacing, header/footer colours | Tokens in `custom/styles/custom.css` | Edit `skin.css` or target `.bond-*`/Bootstrap classes |
| Which header/footer, cookie banner, breadcrumb on/off | `custom/config/theme.json` | Edit `config/theme.json` (replaced on upgrade) |
| A header unlike any core variant | A client variant in `custom/components/headers/<name>/header.ascx` | Edit `components/headers/...` |
| Texts (menu label, splash) | Site Settings > Languages > `Bond.resx` | Edit `App_LocalResources/Bond.resx` |
| A page structure the core layouts lack | `custom-<name>.ascx` at the skin root | Edit `default.ascx` |
| Small behaviour | `custom/scripts/custom.js` | Inline `<script>` / `onclick` |

## Slots

A slot is a named place in the layouts that loads one component. Each slot
resolves at runtime, first match wins:

1. `custom/components/<slot>.ascx` — replaces the slot completely.
2. `custom/components/<folder>/<variant>/<slot>.ascx` — a client variant.
3. `components/<folder>/<variant>/<slot>.ascx` — a core variant.

`<variant>` comes from `custom/config/theme.json`, else `config/theme.json`,
else the layout's default; `"none"` switches the slot off. An unknown variant
falls back to the layout's default (no broken page).

| Slot | Folder | Core variants | Default |
| --- | --- | --- | --- |
| `header` | `headers` | `classic`, `centered`, `minimal` | `classic` |
| `footer` | `footers` | `columns`, `simple` | `columns` |
| `breadcrumb` | `navigation/breadcrumb` | `default` | `default` |
| `subnav` | `navigation/subnav` | `default` (sidebar layout) | `default` |
| `search` | `search` | `default` | `default` |
| `language` | `navigation/language` | `links` | `none` |
| `offcanvas` | `navigation/offcanvas` | `default` | `default` |
| `back-to-top` | `ui/back-to-top` | `default` | `default` |
| `consent` | `ui/cookie-consent` | `banner` | `none` |

The installed `components/catalog.json` lists them with descriptions.

## A client header (or footer)

1. Copy `components/headers/classic/header.ascx` to
   `custom/components/headers/acme/header.ascx`.
2. Fix the relative `Src` of Bond controls: one folder deeper, so
   `Src="../../../../controls/Text.ascx"` (and `Slot.ascx`).
3. Change the markup. Keep `data-bond-header` on the root element (sticky
   shadow), keep a menu button with `data-bond-offcanvas-open
   aria-controls="bond-offcanvas" commandfor="bond-offcanvas"
   command="show-modal"` if you reuse the off-canvas slot (`commandfor` opens
   the menu without JavaScript).
4. Style it in `custom/styles/custom.css` with your own prefix
   (`.acme-header`), using tokens (`var(--bond-color-primary)`).
5. Select it: `"header": "acme"` in `custom/config/theme.json`.

Rules for every component file (the same the build enforces for the core):
no inline `<% %>` blocks (DNN shows a misleading 503), register every tag you
use, no panes (they belong in the layout), no inline scripts or `onclick`.
Test it on a development site first: the build does not see the site's
`custom/` folder. Working example: `tests/fixtures/custom-acme/`.

## A client layout

Copy `custom.sample/layouts/custom-landing.ascx` to the skin root as
`custom-<name>.ascx`. Keep the core pane names (`HeroPane`, `ContentPane`,
`FluidPane`, `FooterPane`) so pages can switch layouts without losing modules,
and keep panes as direct children of the layout (never inside a
`runat="server"` element). Widths come from the layout: wrap `ContentPane` in
`<div class="container">`; give every pane `containersrc="None.ascx"` (or
`Title.ascx`/`Card.ascx`) - since 2.0.0 there is no Standard, Fluid, Plain or
Heading container. DNN lists it in the layout picker immediately.
For a picture in the picker, put `custom-<name>.png` (400×400) and
`thumbnail_custom-<name>.png` (150×150) next to it.

## Styles and scripts

`custom.css` loads after the theme and containers, before the site's
`portal.css` (Site Settings > Custom CSS, also upgrade-safe — fine for small
admin tweaks). Start it with tokens; add client classes with your own prefix.
Do not select `.bond-*` or Bootstrap classes: core class names may change in
an upgrade, tokens are the stable API. `pnpm lint` checks this for files you
keep in a repository.

`custom.js` loads at the end of every page after `theme.js`. Same rules as
the core: no `innerHTML`, `addEventListener` only, idempotent (DNN re-runs
scripts after partial postbacks).

## Keeping client work in git

The client layer lives on the site, but treat it as code: keep each client's
`custom/` folder in that client's repository (or a `clients/<name>` folder of
a project repository) and copy it to the site. Never put client work in this
framework repository.
