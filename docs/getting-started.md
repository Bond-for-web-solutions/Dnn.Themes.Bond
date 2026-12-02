# Getting started

## On your machine (once)

```bash
scripts\setup.cmd            # Windows: Node 24 + pnpm 12.14.0      (macOS/Linux: sh scripts/setup.sh)
pnpm install --frozen-lockfile
pnpm build                   # -> publish/packages/Bond.Theme_01.00.00_Install.zip
pnpm test                    # integration tests
```

Optional: the [.NET SDK](https://dotnet.microsoft.com/download) for
`pnpm check:csharp`; `npx playwright install chromium firefox` for browser tests.
In VS Code, `Ctrl+Shift+B` builds; every command is under *Terminal > Run Task*.

## A new client site, step by step

1. **Install the package.** DNN Persona Bar > Settings > Extensions > Install
   Extension > `Bond.Theme_<ver>_Install.zip`. It installs the skin
   `Bond.Theme` and the containers `Bond.Theme`.
2. **While the site is built: the Bond splash.** Site Settings > Appearance >
   Site Theme: `Bond.Theme - splash`. Visitors see "under construction"; you
   work on pages that set their own layout.
3. **Use the theme.** Site Theme: `Bond.Theme - default`; Site Container:
   `Bond.Theme - None`. Per page choose `default` or `sidebar`; per module
   `Title` (module title as h2) or `Card`.
4. **Start the client layer** in `Portals/_default/Skins/Bond.Theme/`: copy
   the folder `custom.sample` to `custom`. (Once per site. Never edit
   `custom.sample` or any core file: upgrades replace them.)
5. **Brand it.** In the repo run `pnpm brand --primary "#e23835" --secondary
   "#386bb7" --font "Inter"` and paste the block at the top of
   `custom/styles/custom.css`. Fix any `FAIL` contrast line it reports.
   Fonts: put woff2 files in `custom/assets/fonts/` and add `@font-face`.
   Logo: Site Settings > Appearance > Logo (SVG recommended).
6. **Choose components** in `custom/config/theme.json`, e.g.
   `{ "header": "centered", "footer": "simple", "consent": "banner" }`
   ([configuration.md](configuration.md)).
7. **Login and registration pages**: [authentication.md](authentication.md).
8. **Texts** (menu label, splash, cookie banner): Site Settings > Languages >
   edit `Bond.resx` for the site.
9. **Client-specific components/layouts**: [customization.md](customization.md).
10. After editing CSS/JS on a live site: Settings > Servers > Client Resource
    Management > *Increment Version* so browsers reload the files.

Upgrading later: install the newer `Bond.Theme_<ver>_Install.zip` over it.
Everything in steps 4–9 survives ([upgrading.md](upgrading.md)).

## Working on the framework itself

```bash
pnpm dev                          # rebuild on every change
```

To try a build in DNN, install the ZIP from `publish/packages/` by
hand on a development site.

Then read [architecture.md](architecture.md), [components.md](components.md)
and [css-architecture.md](css-architecture.md). Before you push:
`pnpm lint && pnpm build && pnpm check:csharp && pnpm test && pnpm test:browser`.
