---
paths:
  - "src/**/*.ascx"
  - "src/**/*.cshtml"
  - "src/core/menus/**"
---

# DNN markup (layouts, partials, containers, components, menus)

- No inline `<% %>` / `<%= %>` / `<%# %>` blocks anywhere: DNN then fails
  with a misleading 503 "No sites currently exist" (BOND310).
- Server code only in `src/core/controls/*.ascx` (BOND309).
- Panes only as direct children of a layout; never in components, partials
  or inside a `runat="server"` element - DNN's `LoadPanes` does not look
  there (BOND325/326). Every layout has a `ContentPane` (BOND313).
- Only skin-object properties that exist in DNN 10.0 (BOND329); every tag
  registered (BOND315); `Register Src` must resolve (BOND305).
- Don't replace DNN functionality (login, breadcrumb, search, canonical,
  title, description): style and enhance it.
- No inline `<script>`, `on*=` handlers or `javascript:` URLs (BOND330-332).
- DDRMenu templates: each menu has `menudef.xml`; output encoded with `@`;
  `Html.Raw` needs a justification (BOND333).
