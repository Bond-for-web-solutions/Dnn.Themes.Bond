---
name: dnn-security-review
description: Security review for the Bond Theme - server code in src/core/controls (encoding, file paths, config parsing, JSON-LD escaping), Razor encoding in DDRMenu templates, DOM XSS in theme/component/custom JS, CSP compatibility (no inline scripts/handlers), secrets and file types in the package, supply chain (pnpm policy, new dependencies, Actions pinning, NuGet refs of the C# check), and clean path safety. Use before merging changes to src/core/controls, *.cshtml, scripts, package.json/pnpm files, .github/workflows or build/lib/{ops,util,zip,csharp}.mjs, or when asked for a security review.
---

# Security review

Docs: `docs/quality.md#security`.

## Server code (`src/core/controls/*.ascx`)

- Output: `Literal Mode="Encode"`, HtmlControl attributes (encoded by ASP.NET),
  `HtmlMeta.Content`; never concatenate user/page data into raw HTML.
  JSON-LD via `JsonConvert` with `StringEscapeHandling.EscapeHtml`.
- Paths: slot/variant names validated by regex before building paths; only
  files under the skin folder; `File.Exists` before `LoadControl`.
- Config: invalid JSON is logged and ignored (never throws to the page).
- No query-string values reach markup except sanitised tokens (`CssToken`).

## Razor menus

Use `@` (encoded). `Html.Raw` triggers BOND333: justify or remove. Attribute
values null → omitted.

## JavaScript

ESLint (`no-unsanitized`, no innerHTML/outerHTML/insertAdjacentHTML, no eval,
no on* properties). Consent re-creates scripts from attributes/text only.
CSP: BOND330–332 forbid inline handlers, inline scripts, `javascript:` URLs
in theme markup.

## Package and supply chain

File-type allowlist (BOND361), secret scan (BOND360), no remote `url()`.
Dependencies: exact versions, ≥ 7 days old, install scripts blocked
(`allowBuilds`), `trustPolicy: no-downgrade` — never weaken
`pnpm-workspace.yaml` to make an install pass. Actions pinned by SHA.
The C# check restores DotNetNuke.* / Newtonsoft / ClientDependency from
nuget.org at fixed versions; nothing from it ships.

## Clean

`bond clean` only deletes inside `publish/` (`rmrf` asserts the path). No
tool in this repo writes to a DNN site.
