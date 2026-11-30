# Configuration

Two JSON files, read on the server by `controls/Slot.ascx` and
`controls/Theme.ascx` (cached, reloaded automatically when a file changes):

1. `config/theme.json` — the framework defaults. Shipped with every upgrade:
   do not edit it on a site.
2. `custom/config/theme.json` — the client's choices. Only the keys it sets
   override the defaults. Upgrade-safe.

A broken `custom/config/theme.json` never takes the site down: it is ignored
and the error is written to DNN's Admin Logs. Keys starting with `$` are
comments. In VS Code the JSON schema (`build/schema/theme-config.schema.json`)
completes and checks the keys.

## Slots

`header`, `footer`, `breadcrumb`, `subnav`, `search`, `language`,
`offcanvas`, `back-to-top`, `consent`: a variant name or `"none"`. See
[customization.md](customization.md#slots) for variants and resolution.

## Options

| Key | Values | Default | Effect |
| --- | --- | --- | --- |
| `colorMode` | `light`, `dark`, `auto` | `light` | `data-bs-theme` on `<body>`; `auto` follows the visitor's OS (small head script) |
| `stickyHeader` | `true`/`false` | `true` | Header stays at the top while scrolling |
| `bootstrapJs` | `true`/`false` | `false` | Loads Bootstrap's bundle (collapse, dropdown, modal, carousel) for 2sxc apps that need it (~23 KB brotli) |
| `openGraph` | `true`/`false` | `true` | `og:*` and `twitter:card` meta from the page and site settings |
| `structuredData` | `true`/`false` | `true` | JSON-LD `Organization` + `WebSite` on the home page |
| `sxcQuickEdit` | `true`/`false` | `true` | 2sxc Quick-Edit on empty pages when 2sxc is installed |

Example `custom/config/theme.json`:

```json
{
  "header": "centered",
  "footer": "simple",
  "consent": "banner",
  "colorMode": "auto",
  "bootstrapJs": true
}
```

## Build-time configuration (framework developers only)

`bond.config.json` (package identity, version, size budgets) and
`src/core/styles/_config.scss` (breakpoints, container steps, which Bootstrap
parts are compiled). Changing these changes every client site on its next
upgrade. **Never change** `dnn.packageName`, `skinName` or `containerName`:
installed sites upgrade by these names.
