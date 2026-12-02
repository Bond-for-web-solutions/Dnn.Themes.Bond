# Bond Theme

The DNN 10 theme framework of Bond for Web Solutions: **one** installable,
upgradeable package that every client site starts from, plus an
upgrade-safe **custom layer** on each site for that client's brand,
components and layouts.

- Bond huisstijl 2027 out of the box (papier, koraal, antraciet, Museo Sans,
  pill buttons, label/highlight/facet elements).
- Bootstrap 5.3 (2sxc/Koi `bs5`) driven by `--bond-*` design tokens: rebrand a
  client site without rebuilding anything; light and dark mode.
- Component variants by configuration: headers (classic, centered, minimal),
  footers (columns, simple), breadcrumb, section navigation, search, language,
  off-canvas menu, back to top, cookie consent.
- Layouts: default, sidebar (header + full-height side bar), auth, splash.
  Containers: Title, Card, None (widths come from the panes).
- Built in: Bond splash screen, styled DNN login/registration, accessibility
  (WCAG 2.2 AA), SEO (semantic markup, breadcrumb schema, Open Graph, JSON-LD),
  performance budgets.
- Guard rails: the build refuses anything that breaks DNN (code blocks,
  misplaced panes, unknown skin-object properties…) or the upgrade promise.

```bash
scripts\setup.cmd                 # once: Node 24 + pnpm (macOS/Linux: sh scripts/setup.sh)
pnpm install --frozen-lockfile
pnpm build                        # -> publish/packages/Bond.Theme_<ver>_Install.zip
pnpm test && pnpm test:browser
```

Install the ZIP in DNN (Settings > Extensions), then copy
`Portals/_default/Skins/Bond.Theme/custom.sample` to `custom` and make it the
client's site.

`src/` holds everything that goes into the package; `build/` is the bond CLI,
`tests/` the test suites, `docs/` the documentation.

| Read | For |
| --- | --- |
| [docs/getting-started.md](docs/getting-started.md) | Machine setup; a new client site step by step |
| [docs/customization.md](docs/customization.md) | The custom layer, slots, client headers/footers/layouts |
| [docs/configuration.md](docs/configuration.md) · [docs/design-tokens.md](docs/design-tokens.md) | Options and tokens |
| [docs/components.md](docs/components.md) | Component library; creating and removing components |
| [docs/authentication.md](docs/authentication.md) | Login, registration, splash |
| [docs/architecture.md](docs/architecture.md) | Structure and decisions (ADRs) |
| [docs/build-system.md](docs/build-system.md) | Commands, pipeline, every `BOND` error code |
| [docs/upgrading.md](docs/upgrading.md) | Releasing the core without breaking client sites |
| [docs/css-architecture.md](docs/css-architecture.md) · [docs/dnn-integration.md](docs/dnn-integration.md) | CSS rules; DNN facts behind the rules |
| [docs/quality.md](docs/quality.md) · [docs/testing.md](docs/testing.md) | Accessibility, SEO, performance, security; tests; troubleshooting |

Licence: MIT.
