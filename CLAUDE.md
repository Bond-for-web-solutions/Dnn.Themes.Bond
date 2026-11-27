# Bond Theme (DNN 10 theme framework)

One installable, upgradeable DNN package (`Bond.Theme`) that every client
site starts from. Client work lives on each site in
`Portals/_default/Skins/Bond.Theme/custom/` and must survive every upgrade.
Read `docs/architecture.md` first.

Layout: `src/` = everything that goes into the package (`core/`,
`components/`, `config/`, `custom/` -> `custom.sample/`, `assets/`, `package/`);
tooling at the root (`build/`, `tests/`, `docs/`, `scripts/`, `bond.config.json`).

## Commands

```bash
scripts\setup.cmd | sh scripts/setup.sh    # once per machine: Node 24 + pnpm 12.14.0
pnpm install --frozen-lockfile             # pnpm not found? npm install -g pnpm@12.14.0 --allow-scripts=pnpm
pnpm build                                 # -> publish/{theme,packages,reports}
pnpm build:dev | pnpm dev                  # readable + maps, no ZIP | watch
pnpm lint && pnpm test                     # guard rails, package, upgrade safety, tools
pnpm check:csharp                          # controls/*.ascx vs DNN 10.0 + 10.4, C# 5 (.NET SDK)
pnpm test:browser                          # Playwright: responsive, a11y, behaviour, SEO, CWV, custom layer
pnpm brand --primary "#hex"                # client token block + contrast check
pnpm new:component <category>/<name> [--slot header]
pnpm thumbnails                            # picker images after adding a layout/container
pnpm menu                                  # pick a command (VS Code: Ctrl+Shift+B / Run Task)
```

## Rules (never break these)

The rules live in `.claude/rules/`, separate from the skills (rules = what
must hold; skills = how to do a task). Always loaded: `upgrade-promise`,
`dnn-sites`, `quality-bar`. Loaded when matching files are touched:
`dnn-markup` (`*.ascx`, menus), `server-controls`, `components`,
`javascript`, `css`, `dependencies`. The build enforces most of them with
`BONDnnn` codes; changing a rule means changing its check and test too.

## Where things are

| Need | Look at |
| --- | --- |
| Structure, decisions | `docs/architecture.md` |
| Custom layer, slots, client components | `docs/customization.md` |
| Error code `BONDnnn` | `docs/build-system.md#validation-rules-dnn-specific` |
| DNN facts behind the rules | `docs/dnn-integration.md` |
| Releases / upgrades | `docs/upgrading.md` |

Skills in `.claude/skills/` cover the workflows (framework architecture, DNN,
components, CSS, client customisation, build and release, testing,
performance, security review, code review).

## Environment notes

Windows dev machine: Defender holds new ZIPs for a few seconds (handled by
retries). Playwright uses the system Chrome/Edge locally and bundled Chromium
in CI; screenshot baselines are per machine. The repo has no connection to
any DNN site: the package ZIP is installed by hand in DNN.
