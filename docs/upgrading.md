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
| Renamed/removed token, slot, pane, layout, config key, data hook | **major** `x.0.0` + migration notes in `ReleaseNotes.txt` |

`.bond-*` class names are **not** public: clients style through tokens, so the
core may refactor its CSS in a minor release.

## Checklist for a release

1. `pnpm lint && pnpm build && pnpm validate && pnpm check:csharp && pnpm test && pnpm test:browser`
2. Review every screenshot diff: a visual change on a client site is a real change.
3. `ReleaseNotes.txt`: what changed, anything a client layer must adapt.
4. `pnpm snapshot`, commit `releases/<ver>.files.json`.
5. Install on a development site with a realistic client layer
   (`tests/fixtures/custom-acme` is a template) and check it by hand
   ([testing.md](testing.md#on-a-dnn-site)).
6. Tag `v<version>`.

## Upgrading a client site

Back up the site (or at least `Portals/_default/Skins/Bond.Theme/custom`),
install the package, increment the client resource version if pages look
stale, check the release notes for anything to adapt in `custom/`.
