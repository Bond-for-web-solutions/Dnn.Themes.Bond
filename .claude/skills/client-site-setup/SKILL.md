---
name: client-site-setup
description: Set up or customise a client website on the Bond Theme - install the package, splash while building, create the custom/ layer from custom.sample, brand tokens with pnpm brand (contrast check), choose header/footer/consent variants in custom/config/theme.json, login/registration pages, texts, client header/footer variants and custom-*.ascx layouts, and keep it upgrade-safe. Use when asked to start a new client site, rebrand a site, make "a header like X" for one client, or adapt the theme to a company's huisstijl.
---

# Client site on the Bond Theme

Docs: `docs/getting-started.md`, `docs/customization.md`,
`docs/configuration.md`, `docs/design-tokens.md`, `docs/authentication.md`.
Working example of a client layer: `tests/fixtures/custom-acme/`.

## Steps

1. Package: `pnpm build` → install `publish/packages/*.zip` in DNN
   (the user does this; never write to a DNN site yourself).
2. While building: site theme `Bond.Theme - splash`.
3. Client layer: copy `<skin>/custom.sample` → `<skin>/custom` once.
4. Brand: `pnpm brand --primary "#.." --secondary "#.." --font ".."` → paste at
   the top of `custom/styles/custom.css`. Resolve every `FAIL`. The defaults
   are the Bond huisstijl: also set the surfaces (`--bond-color-bg`,
   `-surface`, `-border`, `--bond-footer-bg`) unless the client should keep
   Bond's warm papier/zand look (the sample `custom.css` lists them).
   Dark mode needs its own `[data-bs-theme="dark"]` block if used.
5. Components: `custom/config/theme.json` (`header`, `footer`, `consent`,
   `language`, `colorMode`, `bootstrapJs`…). Values must exist (catalog:
   `<skin>/components/catalog.json`).
6. Login/Register pages with the `auth` layout + Site Settings login/registration page.
7. Texts: DNN language editor on `Bond.resx` (never edit the file).

## Client-specific header/footer/layout

- Variant: copy the closest core variant to
  `custom/components/<folder>/<name>/<slot>.ascx`, fix relative `Src` (one
  level deeper: `../../../../controls/Text.ascx`), select `"<slot>": "<name>"`.
- Full slot override: `custom/components/<slot>.ascx`.
- Layout: `custom-<name>.ascx` at the skin ROOT, core pane names, panes as
  direct children.
- Styles: client prefix (`.acme-*`) + tokens, in `custom.css`. Never select
  `.bond-*` or Bootstrap classes (they may change in an upgrade).
- Markup rules = core rules: no `<% %>`, no panes in components, register
  tags, no inline scripts. The build does not see the site's custom/ folder,
  so lint the client repo (`stylelint` with this repo's config) and test on a
  development site.

## Never

Edit core files, `config/theme.json`, `custom.sample/` or `Bond.resx` on a
site; put client files in this repository; add a client's needs to the core
unless they are generic (then: a new variant/option via
`framework-architecture` + `component-development`).
