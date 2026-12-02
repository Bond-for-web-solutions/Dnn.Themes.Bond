# Upgrading the core without breaking client sites

## What an upgrade does

Installing a newer `Bond.Theme_<ver>_Install.zip` over an existing one:

1. runs the **Cleanup** component: deletes core files that earlier releases
   shipped and this one no longer does (from `releases/*.files.json`);
2. writes every core file (layouts, controls, components, CSS/JS,
   `config/theme.json`, `custom.sample/`, `App_LocalResources/Bond*.resx`);
3. increments DNN's client resource version, so browsers fetch the new CSS/JS.

It never touches `custom/`, root `custom-*.ascx` layouts, the site's
`Bond.Portal-<id>.resx` text overrides or `portal.css`. Guarded by BOND380/381,
by the Cleanup generator and by `tests/integration/upgrade.test.mjs`, which
installs 1.0.0, customises like a developer would, upgrades, and compares the
client layer byte for byte.

## Compatibility promise (semver)

The **public API** a client layer may rely on:

- token names (`--bond-*`) and their meaning;
- slot names, folders and the `<bond:Slot>`/`<bond:Text>` controls;
- configuration keys in `theme.json`;
- pane names (`HeroPane`, `ContentPane`, `FluidPane`, `SidebarPane`, `FooterPane`);
- layout and container file names;
- `data-bond-*` hooks used by scripts (`data-bond-header`,
  `data-bond-offcanvas-open`, `data-bond-consent`…), `Bond.resx` keys.

| Change | Version |
| --- | --- |
| Bug fix, visual polish within the same tokens | patch `1.0.x` |
| New component, variant, token, option, layout | minor `1.x.0` |
| Renamed/removed token, slot, pane, layout, config key, data hook | **major** `x.0.0` + migration notes in `release-notes/v<version>.md` |

`.bond-*` class names are **not** public: clients style through tokens, so the
core may refactor its CSS in a minor release.

## Migrations

| Version | What a site must do before upgrading |
| --- | --- |
| 2.0.0 | Move pages off the removed layouts (blank, fullwidth, landing -> default) and modules off the removed containers (Standard, Heading, Fluid, Plain -> None or Title); set the site's default container to `Bond.Theme - None`; in client `custom-*.ascx` layouts replace those `containersrc` values with `None.ascx` and wrap `ContentPane` in `<div class="container">`; auth pages show the page name as h1. Full steps: `src/package/release-notes/v2.0.0.md`. |

## Checklist for a release

1. `pnpm lint && pnpm build && pnpm validate && pnpm check:csharp && pnpm test && pnpm test:browser`
2. Review every screenshot diff: a visual change on a client site is a real change.
3. `src/package/release-notes/v<version>.md` (one file per version, first line `# Bond Theme <version>`): what changed, anything a client layer must adapt. The build ships it as `ReleaseNotes.txt` (DNN shows it on install) and fails with BOND024 without it; GitHub uses it as the release text.
4. `pnpm snapshot`, commit `releases/<ver>.files.json`.
5. Install on a development site with a realistic client layer
   (`tests/fixtures/custom-acme` is a template) and check it by hand
   ([testing.md](testing.md#on-a-dnn-site)).
6. Push, then release it ([below](#releasing)).

## Releasing

A release is built and published by GitHub from a version tag - nothing built
on a PC is uploaded. Run the VS Code task **Bond: Release on GitHub**
(Ctrl+Shift+B; needs the recommended extension *Tasks Shell Input*), or
`powershell -File scripts/release.ps1` in a terminal, which asks the same:

| Step | What it offers |
| --- | --- |
| 1/4 Type | **Latest**, **Pre-release** (published, marked not ready; DNN has no `-rc` versions, so the final release takes the next version), **None** (published, not marked latest) |
| 2/4 Version | The versions in `bond.config.json` on pushed commits with no published release yet, newer than the newest one; any other can be typed |
| 3/4 Commit | The newest pushed commits whose `bond.config.json` has that version |
| 4/4 Confirm | The release spelled out - or only *Can't release* with the reason |

Before anything is pushed it refuses a version that isn't newer than the
newest release or is published already, a commit that isn't pushed, a commit
whose `bond.config.json` has another version, and `release-notes/v<version>.md` missing or whose
first line doesn't name the version. It warns (without stopping) when the
previous release's snapshot `releases/<ver>.files.json` is missing, or the
commit isn't on `origin/main`. On confirm it pushes only an annotated tag
`v<version>` (message `Release-Label: <type>`). A tag whose run failed has no
release and can be released again: the tag moves to the commit picked.

`.github/workflows/release.yml` then runs on the tag:

| Job | What it does - a failure stops everything after it |
| --- | --- |
| plan | Tag = `bond.config.json` version, notes name it, type from the tag, not published yet |
| verify | lint, build, validate, `check:csharp`, integration tests, provenance attestation of the ZIP |
| browsers | Playwright in Chromium, Edge and Firefox |
| publish | Environment `release` (give it a required reviewer): exactly the ZIP, `SHA256SUMS` and `build-manifest.json`, uploaded to a draft, checked, then published with `release-notes/v<version>.md` as notes. A failure deletes the draft. |

## Upgrading a client site

Back up the site (or at least `Portals/_default/Skins/Bond.Theme/custom`),
install the package, increment the client resource version if pages look
stale, check the release notes for anything to adapt in `custom/`.
