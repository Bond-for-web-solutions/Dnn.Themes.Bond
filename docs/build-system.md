# Build system

One CLI, `build/bin/bond.mjs`, used identically by the terminal (`pnpm …`),
the VS Code tasks (`Ctrl+Shift+B`) and GitHub Actions. It turns the framework
sources into **one** DNN install package: the Bond Theme skin + its containers.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm build` | Production build → `publish/packages/Bond.Theme_<ver>_Install.zip` |
| `pnpm build:dev` | Development build: readable CSS/JS, source maps, no ZIP (`--package` adds one) |
| `pnpm dev` | Watch: rebuild on every change |
| `pnpm validate` | Re-verify `publish/` (every file, the ZIP, checksums) without rebuilding |
| `pnpm check:csharp` | Compile the server code of `controls/*.ascx` against DNN 10.0.0 and 10.4.1 at C# 5 |
| `pnpm brand --primary "#hex"` | Client brand tokens + WCAG contrast check ([design-tokens.md](design-tokens.md#pnpm-brand)) |
| `pnpm new:component <category>/<name> [--slot header]` | Scaffold a component ([components.md](components.md#create-a-component)) |
| `pnpm thumbnails` | Draw the preview images DNN shows in its theme/layout/container pickers (`src/core/previews/`); run after adding a layout or container, commit the PNGs |
| `pnpm snapshot` | Record this release's file list in `releases/` (drives DNN Cleanup on the next upgrade) |
| `pnpm clean` | Delete the build output in `publish/` |
| `pnpm menu` | Pick any of the above from a list |
| `pnpm lint` · `pnpm test` · `pnpm test:browser` | See [testing.md](testing.md) |

Errors print as `file(line,col): error BONDnnn: message`; in VS Code they
appear in the Problems panel and are clickable.

## Pipeline

```text
bond build
  1. stage sources          src/: core/, components/*.ascx, config/, assets/, custom/ -> custom.sample/
  2. compile CSS            Sass (Bootstrap 5.3 subset + core + every component, dependency order)
                            -> Lightning CSS (browser targets, minify) -> skin.css, splash.css
  3. compile JS             esbuild -> resources/js/theme.js (core + component scripts),
                            head.js, color-mode.js (classic IIFE scripts for DnnJsInclude)
  4. validate               DNN rules, slots, texts, config, client-layer guarantee,
                            file allowlist, url() resolution, secrets, size budgets
  5. package                manifest.dnn (+ Cleanup), Resources.zip, install ZIP (deterministic)
  6. verify                 re-read the ZIP: manifest <-> files <-> staged bytes
  7. reports                build-manifest.json, validation.json
  8. swap                   publish/{theme,packages,reports} (a failed build leaves the previous output intact)
```

The C# compile check is a separate step (`pnpm check:csharp`, ~20 s, needs the
.NET SDK and NuGet on first run). CI runs it on every build; run it locally
after changing `src/core/controls/*.ascx`. When no `.ascx` has server code
(`<script runat="server">`) there is nothing for DNN to compile: the check
reports "skipped" and passes without the .NET SDK.

## Output (`publish/`)

```text
theme/Skins/Bond.Theme/        exactly what DNN installs in Portals/_default/Skins/Bond.Theme
theme/Containers/Bond.Theme/   ... and in Portals/_default/Containers/Bond.Theme
packages/Bond.Theme_01.00.00_Install.zip  + SHA256SUMS
reports/build-manifest.json    git SHA, toolchain, sizes, budgets, slots, Cleanup list, every output's hash
reports/validation.json        warnings
reports/last-failure.json      only after a failed build; `validate` fails while it exists
```

`publish/` is generated: never edit it, fix the source and rebuild. It holds
only `theme/`, `packages/` and `reports/`: the build stages in `publish/.staging/` and deletes it when
it finishes, and the C# check keeps its NuGet/obj cache in
`node_modules/.cache/bond/csharp/`.

## Determinism and versions

- ZIPs are byte-identical for the same commit, lockfile and Node version on
  Windows and Linux: sorted entries, LF-normalised text, timestamps from
  `SOURCE_DATE_EPOCH` or the commit time. CI compares both platforms.
- The version is `bond.config.json` → `version` (semver, no pre-release tags:
  DNN cannot express them). `1.2.3` becomes DNN `01.02.03`.
- DNN busts browser caches with `?cdv=<client resource version>`, which every
  package install increments. File names stay stable (no content hashes).

## Releases and upgrades of the core

1. Bump `version` in `bond.config.json`, write `src/package/release-notes/v<version>.md` (shipped as `ReleaseNotes.txt`).
2. `pnpm build && pnpm validate && pnpm check:csharp && pnpm test && pnpm test:browser`.
3. `pnpm snapshot` → commit `releases/<ver>.files.json` with the release.
4. Push, then run the VS Code task **Bond: Release on GitHub** (or
   `scripts/release.ps1` in a terminal): it tags `v<version>` and the Release
   workflow verifies, builds, attests and publishes the GitHub release
   ([upgrading.md](upgrading.md#releasing)).

The next build compares the current files with every older snapshot and
emits a DNN **Cleanup** component for files the core no longer ships, so an
upgrade removes them. Client paths (`custom/`, root `custom-*.ascx`) are never
put in a Cleanup list, even if an old snapshot names them. See
[upgrading.md](upgrading.md).

## Validation rules (DNN-specific)

Every rule exists because of a real failure mode on a DNN site. The
integration test `tests/integration/rules.test.mjs` proves each guard rail fires.

| Code | Rule |
| --- | --- |
| BOND001 | Generic build error |
| BOND002 | Invalid command line |
| BOND003 | Menu cancelled / no input |
| BOND010 | Refused to delete outside the expected folder (safety guard) |
| BOND020 | Version is not plain MAJOR.MINOR.PATCH, or a part > 99 |
| BOND021 | Required `bond.config.json` → `dnn` field missing |
| BOND022 | DNN package/skin/container name with unsafe characters |
| BOND023 | `dnn.coreVersion` must look like `10.00.00` |
| BOND024 | No release notes for the version: `<dnn.releaseNotes>/v<version>.md` is missing |
| BOND030 | `bond brand`: invalid colour or radius |
| BOND040 | `new-component`: invalid id |
| BOND041 | `new-component`: component already exists |
| BOND042 | `new-component`: unknown slot |
| BOND043 | `new-component`: slot variant in the wrong folder |
| BOND110 | Sass error |
| BOND111 | CSS (Lightning CSS) error |
| BOND112 | Sass/CSS warning |
| BOND121 | `url()` points outside the theme |
| BOND130 | JavaScript bundling error |
| BOND131 | JavaScript bundling warning |
| BOND150 | .NET SDK missing for the C# compile check |
| BOND201 | Two files differ only in letter case (IIS/Windows treat them as one) |
| BOND202 | Two sources produce the same output file |
| BOND203 | `src/core/layouts/` may only contain layout `.ascx` files |
| BOND204 | A layout or container has no preview image for the DNN pickers: run `pnpm thumbnails` (drawings in `build/lib/thumbnails.mjs`) |
| BOND300 | No layouts |
| BOND301 | `<!--#include-->` cycle |
| BOND302 | Virtual include (outside the theme, cannot be validated) |
| BOND303 | Include escapes the theme folder |
| BOND304 | Include not found (letter case) |
| BOND305 | `<%@ Register Src>` does not resolve to a file in the theme |
| BOND309 | Server code (`<script runat="server">`) outside `controls/` |
| BOND310 | Inline code render block `<% %>` (DNN then fails with a misleading 503) |
| BOND311 | Not exactly one `<%@ Control %>` directive |
| BOND312 | Wrong `Inherits` (layout: Skin, container: Container, component: UserControl) |
| BOND313 | Layout/container without `ContentPane` |
| BOND314 | Duplicate server id |
| BOND315 | Tag used but not registered |
| BOND316 | `skin.css` included again (DNN registers it automatically) |
| BOND317 | `DnnCssInclude`/`DnnJsInclude` file does not exist |
| BOND318 | Include outside the theme (runtime dependency on another extension) |
| BOND319 | `MenuStyle` without `menudef.xml` (DDRMenu: "Illegal characters in path") |
| BOND320 | Menu folder with a template but no `menudef.xml` |
| BOND321 | `menudef.xml` without `<template>` |
| BOND322 | `menudef.xml` template file missing |
| BOND323 | A pane's `containername`/`containersrc` is not a container this package ships (DNN would fall back to the site default) |
| BOND325 | Pane nested inside another `runat="server"` element (DNN never finds it) |
| BOND326 | Pane inside a component/control (DNN only finds panes in the layout) |
| BOND327 | `<bond:Slot>`: missing attribute, invalid name, or default variant without its `.ascx` |
| BOND328 | `src/config/theme.json` (or the custom sample): unknown key, invalid value, missing variant |
| BOND329 | Unknown property on a DNN skin object (parser error on the live page; list from DNN 10.0.0) |
| BOND330 | Inline event handler (`onclick=`) — blocks a strict CSP |
| BOND331 | Inline `<script>` block |
| BOND332 | `javascript:` URL in markup |
| BOND333 | `Html.Raw` in a Razor template (warning: check the value) |
| BOND335 | `<bond:Text>` without a Key (or `Source="Page"`), or a key missing from `App_LocalResources/Bond.resx` |
| BOND336 | A culture file (`Bond.nl-NL.resx`) misses translations (warning) |
| BOND340 | CSS at the skin root that matches no layout (DNN will not load it) |
| BOND350 | `@layer` in shipped CSS |
| BOND360 | Possible secret in a shipped file |
| BOND361 | File type not on the package allowlist (e.g. `.aspx`, `.cs`, `.dll`) |
| BOND362 | Source map in a production build |
| BOND364 | `url()` in CSS does not resolve to a packaged file |
| BOND370 | Budget configured for an output that does not exist (warning) |
| BOND371 | Size budget exceeded (`bond.config.json` → `budgets`) |
| BOND380 | The package would contain a path in `custom/` (client layer) |
| BOND381 | The package would contain a root `custom-*.ascx` (client layouts) |
| BOND382 | A client layout sample not named `custom-*.ascx` |
| BOND390 | Validation failed (summary) |
| BOND391 | Could not move the new build into `publish/` (previous output restored) |
| BOND401 | Component folder name invalid |
| BOND402 | `component.json` invalid or missing title/description |
| BOND403 | `styles`/`scripts` entry missing or wrong type |
| BOND404 | `requires` an unknown component |
| BOND405 | `menus` names a menu that does not exist |
| BOND406 | `slot` incomplete or not matching the folder |
| BOND407 | Slot component without its `<slot>.ascx` |
| BOND408 | Extra `.ascx` in a component folder |
| BOND409 | `.ascx` under `src/components/` without `component.json` |
| BOND410 | Dependency cycle between components |
| BOND500 | A layout and a container with the same name (case-insensitive) |
| BOND510 | Unsafe ZIP entry name |
| BOND511 | ZIP too large / too many entries (no ZIP64) |
| BOND512 | Duplicate ZIP entry |
| BOND513 | Corrupt ZIP |
| BOND514 | ZIP entry CRC/size mismatch |
| BOND520 | Install ZIP has no `manifest.dnn` |
| BOND521 | `manifest.dnn` malformed |
| BOND522 | Manifest references a file the ZIP does not contain |
| BOND523 | Unexpected file in the install ZIP |
| BOND524 | Nested ZIP entry count differs |
| BOND525 | Nested ZIP misses a file |
| BOND526 | Packaged file differs from the staged file |
| BOND590 | Package verification failed (summary) |
| BOND600 | `validate`: no build output |
| BOND601 | `validate`: the last build failed |
| BOND602 | `validate`: validation status not "passed" |
| BOND603 | `validate`: published version differs from source (warning) |
| BOND604 | `validate`: unexpected published file |
| BOND605 | `validate`: published file missing |
| BOND606 | `validate`: published file changed since the build |
| BOND607 | `validate`: package missing |
| BOND608 | `validate`: package checksum differs |
| BOND609 | `validate`: SHA256SUMS missing or outdated |
| BOND610 | `validate`: published file not in the package |
| BOND611 | `validate`: production build without a package |
| BOND800 | `snapshot`: no production build |
| BOND801 | `snapshot`: build is not a production build of the current version |
| BOND999 | Unexpected error (bug) — the previous output is left untouched |
