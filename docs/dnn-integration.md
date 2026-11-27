# DNN integration facts

Verified against the DNN Platform sources (10.0.0 and develop, 10.4.x). Each
fact explains a rule or a design choice in this repository.

| Fact | Consequence here |
| --- | --- |
| DNN adds controls to the skin (control panel, resources). A control with inline `<% %>` blocks then throws "The Controls collection cannot be modified", which DNN shows as a 503 "No sites currently exist". | No code blocks anywhere (BOND310). Logic lives in `src/core/controls/*.ascx` server code only (BOND309). |
| `Skin.LoadPanes()` iterates only the skin's **direct** child controls. | Panes are direct children of the layout, never inside a `runat="server"` element (BOND325) or a user control/component (BOND326). |
| Modules whose pane does not exist are placed in `ContentPane`. | Every layout and container has a `ContentPane` (BOND313). All layouts share pane names. |
| DNN registers `<skin>/skin.css` (priority 15) and `<skin>/<layout>.css` (20) automatically. | `skin.css` is never included again (BOND316); `splash.css` is loaded by DNN on the splash layout only. |
| `?cdv=<CRM version>` is appended to every registered resource; installing a package increments it. | Stable file names; after editing files by hand, increment the version (Settings > Servers). |
| DNN 10.0–10.2 `DnnCssInclude`/`DnnJsInclude` derive from the Client Dependency Framework; later 10.x from DNN's own ResourceManager. | Controls use only `FilePath`, `PathNameAlias`, `Priority`, `ForceProvider`; compile-checked against both 10.0.0 and 10.4.1. |
| `dnn:TEXT` reads `App_LocalResources/<layout file>.resx` (per layout). | Bond uses its own `<bond:Text>`, reading one `Bond.resx` (site overrides via the language editor: `Bond.Portal-<id>.resx`). |
| `Localization.GetString` appends `.Text` only to keys without a dot. | Bond.resx stores `SkipLink.Text` but `Nav.Main`; the build applies the same rule (BOND335). |
| `Globals.IsAdminSkin()`: `?ctl=login` without `mid` renders in the current page's skin. | Auth styles apply on every layout; `bond:Theme` adds `bond-auth-page`. Dedicated login page recommended. |
| `<body id="Body" runat="server">` in `Default.aspx`. | `bond:Theme` sets classes and data attributes on it in `PreRender`. |
| DNN 10 manages the canonical link, title, description and robots (`PageService`, Page Settings > SEO). | The theme does not duplicate them; it adds Open Graph and JSON-LD only. |
| Breadcrumb `CleanerMarkup="true"` (DNN 10) renders `<nav aria-label><ol>` with schema.org microdata and `aria-current`. | Breadcrumb component uses it; separators in CSS. |
| Logo `InjectSvg="true"` inlines SVG logos. | Headers use it; set an SVG logo in Site Settings. |
| DNN renders `LinkButton`s (login, search, register) as `javascript:__doPostBack` links. | A DNN limitation; browser tests report them separately from theme markup. |
| DNN's `default.css` is unlayered with an element reset (`div{padding:0}`, `a{color}`) and floats form labels at 32%. | Bond CSS is unlayered (no `@layer`); auth styles reset the floated labels with one `.bond-theme` scope. |
| DNN Cleanup components delete listed files on upgrade; nothing else is deleted. | Release snapshots drive Cleanup; client paths are never listed. |
| A skin folder's layouts are the `.ascx` files at its root. | Client layouts go at the root as `custom-*.ascx` (reserved prefix). |
| DDRMenu resolves `MenuStyle` relative to the skin folder and needs `menudef.xml`. | Menus in `menus/<name>/`; BOND319–322. |

## Koi and 2sxc

`koi.json` declares `"cssFramework": "bs5"`: 2sxc apps pick their Bootstrap 5
editions. Bootstrap's JavaScript is optional (`"bootstrapJs": true`) because
most pages do not need it. `bond:Theme` loads 2sxc's Quick-Edit control on
empty pages when 2sxc is installed (`sxcQuickEdit`).
