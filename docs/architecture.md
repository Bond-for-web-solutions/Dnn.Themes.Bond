# Architecture

The Bond Theme is a **theme framework**, not a website theme: one DNN package
that every client site installs, plus a per-site **custom layer** that makes
it that client's website. The core's default look is the **Bond huisstijl
2027** (papier, koraal, antraciet, Museo Sans); a client's brand replaces it
through tokens, without touching the core.

```text
                 ┌───────────────────────────── Bond Theme package (this repo) ─────────────────────────────┐
                 │  src/core/        DNN integration, layouts, containers, auth, splash, design system      │
                 │  src/components/  component library: header/footer/navigation/... variants               │
                 │  src/config/      defaults (which variant per slot, options)                             │
                 └───────────────────────────────────────────────────────────────────────────────────────────┘
                        installed (and upgraded) on every site as Portals/_default/Skins/Bond.Theme
        ┌──────────────────────────┬──────────────────────────┬──────────────────────────┐
        │ Client A  custom/         │ Client B  custom/         │ Client C  custom/         │
        │ brand tokens, own header, │ brand tokens, centered    │ dark mode, own footer,    │
        │ custom-landing.ascx       │ header, cookie banner     │ client components         │
        └──────────────────────────┴──────────────────────────┴──────────────────────────┘
          lives on the site, never in the package: upgrades of the core cannot touch it
```

## Repository layout

```text
bond.config.json        package identity (NEVER change names), version, budgets
src/                    everything that goes into the package
  core/
    layouts/            DNN layouts: default, fullwidth, sidebar, landing, auth, splash, blank
    partials/           _registers, _head, _footer (SSI includes shared by layouts)
    controls/           the only server code: Theme.ascx, Slot.ascx, Text.ascx (compile-checked)
    containers/         Standard, Title, Heading, Fluid, Plain, Card, None
    previews/           picker images per layout/container (pnpm thumbnails)
    menus/              DDRMenu Razor templates: main, mobile, sub, footer
    authentication/     styling + enhancement of DNN's login/registration forms
    splash/             Bond splash screen stylesheet (splash layout only)
    styles/             design system: config (Sass), Bootstrap subset, tokens, bridge, base, layout, DNN
    scripts/            head.js, theme.js entry, color-mode.js, lib/ (ready, i18n)
    resources/          App_LocalResources/Bond(.nl-NL).resx, koi.json
  components/           library: <category>/<name>/component.json + .ascx/.scss/.js
    headers/{base,classic,centered,minimal}  footers/{base,columns,simple}
    navigation/{menu,offcanvas/default,breadcrumb/default,subnav/default,language/links}
    search/default  hero  forms  ui/{alerts,cards,back-to-top/default,cookie-consent/banner}
  custom/               starter client layer, shipped as custom.sample/ (see customization.md)
  assets/               fonts and images used by core CSS
  config/theme.json     runtime defaults (slot variants, options)
  package/              License, release-notes/v<version>.md
build/                  bond CLI, Stylelint plugin, JSON schemas
tests/                  integration (node:test), browser (Playwright), support (DNN emulation)
docs/                   this documentation
.claude/rules/          rules Claude Code must never break (always or per path)
.claude/skills/         Claude Code skills (workflows) for this repo
```

## Source to package map

| Source | Installed at `Portals/_default/Skins/Bond.Theme/` |
| --- | --- |
| `src/core/layouts/*.ascx` | `*.ascx` (the layouts DNN lists) |
| `src/core/partials/`, `src/core/controls/`, `src/core/menus/` | `partials/`, `controls/`, `menus/` |
| `src/core/resources/App_LocalResources/` | `App_LocalResources/` |
| `src/core/styles/skin.scss` + every component's styles | `skin.css` (DNN loads it on every layout) |
| `src/core/splash/splash.scss` | `splash.css` (DNN loads it on the splash layout only) |
| `src/core/scripts/*`, components' scripts | `resources/js/theme.js`, `head.js`, `color-mode.js` |
| `src/components/**/<slot>.ascx` | `components/**` |
| `src/config/theme.json` | `config/theme.json` |
| `src/custom/` | `custom.sample/` — **never** `custom/` |
| `src/core/containers/*.ascx` | `Portals/_default/Containers/Bond.Theme/*.ascx` |
| `src/core/previews/{layouts,containers}/*.png` | `<name>.png` + `thumbnail_<name>.png` next to each layout/container (DNN picker images) |

## Runtime model

A page is assembled by DNN from the layout. Three small server controls make
the framework configurable without code in the layouts:

- **`bond:Theme`** (`controls/Theme.ascx`, once per layout): loads
  `custom/styles/custom.css` and `custom/scripts/custom.js` when they exist,
  sets body classes (`bond-layout-<layout>`, `bond-page-home`,
  `bond-auth-page`…), the colour mode, Open Graph and JSON-LD.
- **`bond:Slot`** (`controls/Slot.ascx`): a named place (header, footer,
  breadcrumb…) that loads one component variant, chosen by
  `custom/config/theme.json` > `config/theme.json` > the layout's default,
  with client overrides first ([customization.md](customization.md#slots)).
- **`bond:Text`** (`controls/Text.ascx`): encoded, localised text from
  `Bond.resx`, overridable per site in DNN's language editor.

Styling: `skin.css` = Bootstrap 5.3 subset + Bond core + all components, all
driven by `--bond-*` tokens. The client layer changes tokens in `custom.css`,
which loads after the theme ([design-tokens.md](design-tokens.md)).

## Architecture decisions

**ADR-1 One package, a server-side client layer.** Every site installs the
same `Bond.Theme` package; client work lives in `<skin>/custom/` on the site.
The build refuses to package anything there (BOND380/381), Cleanup never lists
it, so a core upgrade cannot lose client work.
*Rejected:* one package per client built from this repo (every core fix
becomes N releases), editing core files on a site (lost on upgrade).

**ADR-2 2shine as the reference, re-implemented.** From 2shine BS5 (MIT, 2sic)
we took Bootstrap 5 + 2sxc/Koi compatibility, layout variants sharing one page
structure, body classes and DDRMenu templates. We did not copy its code: it
relies on inline `<% %>` blocks, which this repo forbids (BOND310, below) and
which made Bond sites return a misleading 503.

**ADR-3 Bootstrap 5.3 from Sass, branded at runtime.** 2sxc apps render
Bootstrap markup; Koi reports `bs5` (`koi.json`). Bootstrap is compiled once
(only the parts in `_bootstrap.scss`); client branding never needs Sass: the
bridge (`_bridge.scss`) maps `--bond-*` tokens onto Bootstrap's `--bs-*`
variables and component variables. *Trade-off:* colours used with opacity need
an `-rgb` twin token (`pnpm brand` writes them).

**ADR-4 Variants through slots, not separate themes.** A header is a
component variant chosen by configuration. New variants are folders; layouts
stay unchanged. Panes are the exception: DNN only finds panes that are direct
children of the layout (`Skin.LoadPanes`), so panes never live in components
(BOND325/326).

**ADR-5 No inline code blocks; minimal, compile-checked C#.** DNN injects
controls into skins; ASP.NET then throws "Controls collection cannot be
modified" for any control with `<% %>` blocks, shown by DNN as a 503. All
logic is in three controls in `src/core/controls/` (BOND309 elsewhere), written in
C# 5 and compiled in CI against DNN 10.0.0 and 10.4.1 (`pnpm check:csharp`).
Skin-object properties are checked against DNN 10.0's sources (BOND329).

**ADR-6 Use DNN, don't replace it.** DNN's own login/registration forms
(styled, not cloned: providers, CAPTCHA and 2FA keep working), breadcrumb
(clean markup + schema.org), search, language, logo, copyright, privacy,
terms. DNN owns the title, description, canonical URL and robots (Page
Settings); the theme adds only Open Graph and JSON-LD.

**ADR-7 Unlayered, namespaced CSS.** DNN's `default.css` and module CSS are
unlayered; layered rules would lose to all of them. Bond CSS is scoped by
`.bond-*` classes, BEM, no ids, no `!important`, no `@layer`; Stylelint and the
build enforce it ([css-architecture.md](css-architecture.md)).

**ADR-8 Lightning CSS + esbuild + Sass; no Vite/PostCSS.** Sass only for
Bootstrap's configuration; Lightning CSS lowers and minifies for the browser
baseline; esbuild bundles classic scripts for `DnnJsInclude`. DNN renders
server-side, so a dev server (Vite) adds nothing.

**ADR-9 Deterministic, self-verifying packages, generated manifest.** The
manifest is generated from `bond.config.json` and the layouts/containers
found; the ZIP is re-read and verified; release snapshots drive Cleanup.

**ADR-10 Supply chain.** pnpm with `minimumReleaseAge` (7 days),
`strictDepBuilds`, `trustPolicy: no-downgrade`. This rejected the `lighthouse`
npm package (a transitive dependency failed the trust check), so Lighthouse's
checks are reproduced with axe-core and Playwright, and real Lighthouse runs
are done against deployed sites in Chrome DevTools ([quality.md](quality.md)).

**ADR-11 Bond huisstijl as the default look.** The defaults of every token
are the Bond huisstijl 2027, and the core ships Museo Sans (300, 300 italic,
500, 700) and the Bond wordmark. A fresh install looks like Bond; a client
site overrides tokens (`pnpm brand`). Koraal is too light for text (2:1), so
the brand colour has two tokens: `--bond-color-primary` (fills, antraciet text
on top) and `--bond-color-primary-strong` (links, labels, focus, thin
borders). The huisstijl is light-only; dark mode is a warm technical variant
that never puts coral text on dark. *Trade-off:* a client that changes only
`--bond-color-primary` keeps Bond's papier/zand surfaces and font until it
sets those tokens too; `custom.css` in `custom.sample/` lists them.
