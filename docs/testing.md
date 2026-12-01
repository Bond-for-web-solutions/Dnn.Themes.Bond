# Testing

| Suite | Command | What it proves |
| --- | --- | --- |
| Lint | `pnpm lint` | Stylelint guard rails (scope, BEM, no Bootstrap restyling, client layer), ESLint security rules |
| Integration | `pnpm test` | Build and package; every DNN guard rail fails with its code; install → customise → upgrade keeps the client layer; Cleanup; brand; adding/removing components; C# compile check; fixtures in sync |
| C# compile check | `pnpm check:csharp` | `src/core/controls/*.ascx` compile against DNN 10.0.0 and 10.4.1 at C# 5 (.NET SDK needed; NuGet on first run); skipped when no `.ascx` has server code |
| Browser | `pnpm test:browser` | Chrome, Edge, Firefox: 6 viewports (phone, landscape, tablet, laptop, desktop, ultrawide, touch), no horizontal scroll, screenshots, axe WCAG 2.2 AA, keyboard, target size, menus/dialog/consent/auth behaviour, auth forms untouched by DNN's CSS (`auth-isolation.spec.mjs`), SEO structure, custom layer, dark mode, Dutch texts; Chromium: Core Web Vitals |

## How browser tests see a DNN page

`tests/support/render.mjs` assembles pages from the **built** theme the way
DNN does: includes inlined, slots resolved with the same precedence as
`Slot.ascx`, `Bond.resx` texts, panes with modules in Bond containers, DNN
skin-object markup from DNN's sources, stylesheets in the order a DNN 10.4 site
serves them with DNN's real CSS (`tests/fixtures/dnn/`: `default.css`, the
site's CSS variables, and `admin.css` + `module.css` of the login,
registration and password modules), compression like IIS. Pages are defined in
`tests/fixtures/pages.mjs`; the client-layer fixture is
`tests/fixtures/custom-acme/`. Drift tests keep the fixtures and the mirrored
slot logic in sync with the real templates (`tests/integration/sync.test.mjs`).

Screenshot baselines are per OS, browser and machine (git-ignored; a missing
one is created). A diff is a real visual change: look at
`tests/test-results/**/…-diff.png` before running `pnpm test:browser:update`.

## On a DNN site

The tests do not connect to any DNN site. Before a release, install the ZIP by
hand on a development site and check: the three server controls at runtime
(no errors in Admin Logs), slot variants from `custom/config/theme.json`,
Open Graph/JSON-LD in the page source, the login and registration pages, and
an axe run in the browser.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| 503 "No sites currently exist" after installing | A skin compile error. Check DNN's Admin Logs; most often an inline `<% %>` block or a typo in a custom component (the build would have caught it in the core). |
| Styles do not change after editing `custom.css` | DNN's `?cdv=` cache: Settings > Servers > Client Resource Management > Increment Version (or debug mode on a dev site). |
| Modules end up in ContentPane | The pane id is missing in the layout, or nested in a `runat="server"` element (BOND325). |
| A header variant does not change | Name typo in `custom/config/theme.json` (falls back to the default), or the JSON is invalid (see Admin Logs). |
| `pnpm install` fails with a trust/age error | The supply-chain policy blocked a dependency; do not weaken it — pin an older version or drop the dependency. |
| Windows build slow/EPERM | Defender scans new ZIPs; the build retries renames automatically. |
