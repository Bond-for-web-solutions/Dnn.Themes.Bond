---
paths:
  - "src/core/controls/**"
---

# Server controls (Theme.ascx, Slot.ascx, Text.ascx)

- C# 5 only (DNN compiles these at runtime): no `$""`, `?.`, `nameof`,
  expression-bodied members or other C# 6+ syntax.
- Only APIs present in both DNN 10.0 and the latest 10.x; run
  `pnpm check:csharp` after every change.
- DNN's web.config imports `Microsoft.VisualBasic` and other namespaces into
  every control, so short names like `TabInfo` and `Globals` are ambiguous
  (CS0104 on a real site). Write DNN types fully qualified
  (`DotNetNuke.Entities.Tabs.TabInfo`, `DotNetNuke.Common.Globals`).
- Register `Src` in an SSI-included file resolves from that file's folder
  (`partials/` uses `../controls/...`), not from the layout.
- Encode all output (`Literal Mode="Encode"`, HtmlControl attributes,
  `JsonConvert` with `StringEscapeHandling.EscapeHtml` for JSON-LD).
- Validate slot/variant names before building paths; only files under the
  skin folder; `File.Exists` before `LoadControl`.
- Invalid config is logged and ignored, never thrown to the page.
- Keep the slot resolution order in sync with `tests/support/render.mjs`
  (`tests/integration/sync.test.mjs` checks it).
