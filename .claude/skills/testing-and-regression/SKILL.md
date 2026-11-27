---
name: testing-and-regression
description: Write and run Bond Theme tests - integration tests (node:test) for packaging, guard rails, the upgrade/custom-layer promise and tools; Playwright browser tests on DNN-emulated pages (responsive, axe WCAG 2.2 AA, keyboard, behaviour, SEO, Core Web Vitals, custom layer); the C# compile check. Use when adding a layout/component/rule, when a test fails, when screenshot baselines differ, or when asked whether a change is safe for installed client sites.
---

# Testing and regression

Docs: `docs/testing.md`.

| Suite | Command | Files |
| --- | --- | --- |
| Integration | `pnpm test` | `tests/integration/*.test.mjs` |
| Browser | `pnpm test:browser` (`--project chrome`, `-g name`) | `tests/browser/*.spec.mjs` |
| CWV | (in browser run, project `quality`) | `performance.spec.mjs` |
| C# | `pnpm check:csharp` | `build/lib/csharp.mjs` |

## Patterns

- Break a copy of the sources: `sourceCopy()` + `bond(['build'], { src, publish: tmp('pub') })`
  (helpers in `tests/integration/helpers.mjs`). New build rule ⇒ add a case
  to `rules.test.mjs`.
- Install/upgrade semantics: `installPackage(zip, fakeSite())` applies
  manifest.dnn like DNN (Cleanup, skin files, Resources.zip).
- Browser pages: `tests/fixtures/pages.mjs` (layout, panes → modules +
  container, `config`, `custom`, `culture`); module HTML in
  `tests/fixtures/modules/`; DNN skin-object markup in
  `tests/support/render.mjs` (`SKIN_OBJECTS`), menu output in
  `tests/fixtures/menus/` (kept in sync with the Razor by `sync.test.mjs`).
- DNN-owned problems (e.g. `__doPostBack` links, ctl=login without h1) are
  reported as annotations, not hidden: keep that distinction.

## Screenshot diffs

Baselines are per machine (git-ignored). A diff = every client site changes:
open `tests/test-results/**/*-diff.png`, confirm it is intended, then
`pnpm test:browser:update`. Never update to make a red test green without
looking.

## Done means

lint + build + validate + test + test:browser green, check:csharp after
control changes, no new axe violations, budgets met.
