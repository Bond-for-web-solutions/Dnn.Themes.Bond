---
name: dnn-architecture
description: DNN 10 internals as used by the Bond Theme - ASCX layouts with SSI partials, panes (LoadPanes only sees direct children), containers, the three server controls (Theme/Slot/Text) in C# 5 compiled at runtime, skin objects and their DNN 10.0 properties, DDRMenu Razor menus, client resource priorities and ?cdv caching, Bond.resx localisation rules, ctl=login behaviour, Koi/2sxc. Use when editing src/core/layouts, partials, controls, containers or menus, debugging a DNN page error (503 "No sites currently exist", "Illegal characters in path", missing styles, modules in the wrong pane), or deciding where something must be loaded.
---

# DNN architecture for the Bond Theme

Docs: `docs/dnn-integration.md` (facts with sources), `docs/architecture.md`.

## Layouts

```text
<!--#include file="partials/_registers.ascx" -->   Control directive (Inherits Skin) + Register tags
<!--#include file="partials/_head.ascx" -->        viewport, head.js, theme.js, <bond:Theme>, skip link
<bond:Slot Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1"> ... panes ... </main>
<!--#include file="partials/_footer.ascx" -->      <footer> + FooterPane + footer/back-to-top/consent slots
```

- Pane = `<div id="XPane" runat="server" containertype="G"
  containername="Bond.Theme" containersrc="None.ascx">` as a DIRECT child
  of the layout (plain HTML wrappers are fine, `runat="server"` wrappers are
  not). `containersrc` must be a container the package ships (Title, Card,
  None; BOND323). Widths come from the layout (ContentPane in a `.container`),
  never from the container. Standard pane names: HeroPane, ContentPane, FluidPane, SidebarPane, FooterPane.
- `Register Src` in an included partial is relative to the LAYOUT file.
- No `<% %>` code blocks (503). Logic → `src/core/controls/*.ascx`.

## Server controls (`src/core/controls`)

C# 5 only (no `$""`, `?.`, `nameof`, expression bodies); self-contained per
file (no App_Code; Slot and Theme share an identical config reader — a test
checks it). Never write `"</script>"` inside `<script runat="server">` (ASP.NET
ends the block there; use `"</scr" + "ipt>"`). Always run `pnpm check:csharp`
(DNN 10.0.0 + 10.4.1).

## Skin objects

Allowed properties per DNN 10.0 are listed in `build/lib/dnn-checks.mjs`
(`SKIN_OBJECT_PROPS`); unknown ones are a parser error (BOND329). Useful:
LOGO `InjectSvg`, BREADCRUMB `CleanerMarkup="true"`, SEARCH `ShowSite/ShowWeb="false"`.

## Resources and texts

- DNN auto-loads `skin.css` (15) and `<layout>.css` (20). JS via
  `DnnJsInclude` (head: `DnnPageHeaderProvider`, end: `DnnFormBottomProvider`).
- Browser cache: `?cdv=`; increment the client resource version after manual edits.
- `Bond.resx`: keys with a dot stored as-is, without a dot as `Key.Text`.

## Debugging

| Symptom | Check |
| --- | --- |
| 503 "No sites currently exist" | Admin Logs; code block; C# compile error in a control/custom component |
| "Illegal characters in path" | MenuStyle without `menudef.xml` (BOND319) |
| Modules in the wrong pane | Pane missing or nested in a server element (BOND325) |
| Login page lost its h1 | `?ctl=login` in a content layout: use a login page with the auth layout |
| Variant not loading | Slot name lowercase? config value exists? invalid JSON (Admin Logs) |
