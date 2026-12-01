---
name: framework-architecture
description: Structure and invariants of the Bond Theme framework - core vs components vs the server-side custom layer, the source-to-package map, the upgrade promise (custom/ never shipped), the public API (tokens, slots, config keys, panes, hooks), semver rules and the architecture decisions. Use before moving or adding files between src/core/, src/components/, src/config/, src/custom/, src/assets/, when changing bond.config.json, a public name, or anything that could affect installed client sites on upgrade.
---

# Bond Theme framework architecture

Read `docs/architecture.md` (map + ADRs) and `docs/upgrading.md` (public API).

## Mental model

- **Core** (`src/core/`): DNN integration, layouts, containers, the 3 server
  controls, design system, auth, splash. Changes reach every client site.
- **Component library** (`src/components/`): variants loaded by `<bond:Slot>`, or
  library CSS/JS. Selected per site by configuration.
- **Custom layer**: lives ON EACH SITE in `<skin>/custom/` (+ root
  `custom-*.ascx`). This repo only ships the starter as `custom.sample/`.
- Shipped defaults: `src/config/theme.json`. Package identity: `bond.config.json`.
- Default look: the Bond huisstijl 2027 (token defaults, Museo Sans, Bond
  wordmark on the splash). Client brands replace it through tokens (ADR-11).

## Invariants (check every change against them)

1. Nothing the package ships may be named `custom/...` or `custom-*.ascx` at
   the skin root (BOND380/381). Cleanup never lists client paths.
2. `dnn.packageName`, `skinName`, `containerName` never change.
3. Public API changes = major version: `--bond-*` token names/meaning, slot
   names+folders, config keys, pane names (`HeroPane ContentPane FluidPane
   SidebarPane FooterPane`), layout/container file names, `data-bond-*`
   hooks, `Bond.resx` keys. Adding is minor; renaming/removing is major +
   migration notes in `release-notes/v<version>.md`. `.bond-*` classes are internal.
4. Panes live directly in layouts only.
5. Server code only in `src/core/controls/*.ascx`, compile-checked.
6. Client work never enters this repo (it belongs to the client's repo).

## Where does a change go?

| Change | Place |
| --- | --- |
| New page structure for all sites | `src/core/layouts/<name>.ascx` + a drawing in `build/lib/thumbnails.mjs`, then `pnpm thumbnails` (BOND204) (+ docs, fixture page) |
| New container | `src/core/containers/<Name>.ascx` + drawing + `pnpm thumbnails` |
| New header/footer/... variant | `src/components/<folder>/<variant>/` via `pnpm new:component ... --slot` |
| Reusable content styling | library component (`src/components/<category>/<name>/`) |
| New token | `src/core/styles/_tokens.scss` (+ dark block if derived, + bridge if Bootstrap uses it, + docs/design-tokens.md) |
| New runtime option | `controls/Theme.ascx` + `CONFIG_OPTIONS` in `build/lib/build.mjs` + schema + docs/configuration.md |
| New text | `Bond.resx` + `Bond.nl-NL.resx` |
| Breakpoints, Bootstrap parts | `src/core/styles/_config.scss`, `_bootstrap.scss` (affects all sites) |
| Something one client needs | NOT here: that client's `custom/` |

## Before finishing

`pnpm lint && pnpm build && pnpm test && pnpm test:browser`; `pnpm
check:csharp` if controls changed; screenshot diffs reviewed; docs updated in
the same change.
