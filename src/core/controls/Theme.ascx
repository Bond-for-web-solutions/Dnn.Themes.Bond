<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Import Namespace="System.Collections.Generic" %>
<%@ Import Namespace="System.Globalization" %>
<%@ Import Namespace="System.IO" %>
<%@ Import Namespace="System.Text" %>
<%@ Import Namespace="System.Web.Caching" %>
<%@ Import Namespace="System.Web.UI.HtmlControls" %>
<%@ Import Namespace="DotNetNuke.Common" %>
<%@ Import Namespace="DotNetNuke.Entities.Portals" %>
<%@ Import Namespace="DotNetNuke.Entities.Tabs" %>
<%@ Import Namespace="DotNetNuke.Web.Client.ClientResourceManagement" %>
<%@ Import Namespace="Newtonsoft.Json" %>
<%@ Import Namespace="Newtonsoft.Json.Linq" %>
<%--
  Bond Theme runtime. Included once per layout (partials/_page-start.ascx).

  - Loads the server-side custom layer when its files exist:
      custom/styles/custom.css   after the theme and containers, before portal.css
      custom/scripts/custom.js   at the end of the form, after the theme script
  - Body classes/attributes: bond-layout-<layout>, bond-page-home, bond-ctl-<key>,
    data-bs-theme (colour mode), data-bond-sticky-header.
  - Optional extras from config/theme.json + custom/config/theme.json:
    bootstrapJs, openGraph, structuredData, sxcQuickEdit.

  DNN already owns the <title>, description, canonical URL and robots tags
  (Page Settings > SEO): this control never duplicates them.
  No inline code render blocks (BOND310); C# 5 syntax (DNN's default compiler).
--%>
<asp:PlaceHolder runat="server" ID="Resources" />
<asp:PlaceHolder runat="server" ID="QuickEdit" />
<script runat="server">
    private const int CustomCssPriority = 32;   // DNN: skin.css 15, layout 20, containers 25/30, portal.css 35
    private const int CustomJsPriority = 200;   // after the theme bundle (100)
    private const string QuickEditControl = "~/DesktopModules/ToSic.Sxc/DnnWebForms/Skins/QuickEdit.ascx";

    private Dictionary<string, string> config;
    private string root;

    protected override void OnInit(EventArgs e)
    {
        base.OnInit(e);
        this.root = SkinRoot(this.TemplateSourceDirectory);
        this.config = LoadConfig(this.root);

        if (this.FileExists("custom/styles/custom.css"))
        {
            var css = new DnnCssInclude();
            css.FilePath = this.root + "custom/styles/custom.css";
            css.Priority = CustomCssPriority;
            this.Resources.Controls.Add(css);
        }

        if (this.FileExists("custom/scripts/custom.js"))
        {
            this.Resources.Controls.Add(Script(this.root + "custom/scripts/custom.js", CustomJsPriority, "DnnFormBottomProvider"));
        }

        if (this.Setting("bootstrapJs") == "true" && this.FileExists("resources/vendor/bootstrap/bootstrap.bundle.min.js"))
        {
            this.Resources.Controls.Add(Script(this.root + "resources/vendor/bootstrap/bootstrap.bundle.min.js", 90, "DnnFormBottomProvider"));
        }

        if (this.Setting("colorMode") == "auto")
        {
            // Sets data-bs-theme on <html> before the body renders (no flash).
            this.Resources.Controls.Add(Script(this.root + "resources/js/color-mode.js", 2, "DnnPageHeaderProvider"));
        }

        if (this.Setting("sxcQuickEdit") != "false" && File.Exists(this.Server.MapPath(QuickEditControl)))
        {
            try
            {
                this.QuickEdit.Controls.Add(this.LoadControl(QuickEditControl));
            }
            catch (Exception ex)
            {
                DotNetNuke.Services.Exceptions.Exceptions.LogException(ex);
            }
        }
    }

    protected override void OnPreRender(EventArgs e)
    {
        base.OnPreRender(e);
        this.DecorateBody();
        this.AddColorScheme();
        if (this.Setting("openGraph") != "false") this.AddOpenGraph();
        if (this.Setting("structuredData") != "false") this.AddStructuredData();
    }

    private void DecorateBody()
    {
        var body = this.Page.FindControl("Body") as HtmlGenericControl;
        if (body == null) return;

        PortalSettings portal = PortalSettings.Current;
        DotNetNuke.Entities.Tabs.TabInfo tab = portal.ActiveTab;
        var classes = new List<string>();
        classes.Add("bond-theme");
        classes.Add("bond-layout-" + CssToken(this.LayoutName()));
        classes.Add("bond-page-" + tab.TabID.ToString(CultureInfo.InvariantCulture));
        classes.Add("bond-level-" + (tab.Level + 1).ToString(CultureInfo.InvariantCulture));
        if (tab.TabID == portal.HomeTabId) classes.Add("bond-page-home");

        string ctl = this.Request.QueryString["ctl"];
        if (!string.IsNullOrEmpty(ctl))
        {
            string key = CssToken(ctl);
            classes.Add("bond-ctl-" + key);
            if (key == "login" || key == "register" || key == "sendpassword" || key == "passwordreset") classes.Add("bond-auth-page");
        }

        string existing = body.Attributes["class"];
        body.Attributes["class"] = (string.IsNullOrEmpty(existing) ? string.Empty : existing + " ") + string.Join(" ", classes.ToArray());

        string mode = this.Setting("colorMode");
        if (mode == "light" || mode == "dark") body.Attributes["data-bs-theme"] = mode;
        if (this.Setting("stickyHeader") != "false") body.Attributes["data-bond-sticky-header"] = "true";

        // UI texts for scripts (core/scripts/lib/i18n.js). HtmlControl encodes attribute values.
        var texts = new JObject();
        string resx = this.root + "App_LocalResources/Bond.resx";
        foreach (string key in ScriptTextKeys)
        {
            string value = DotNetNuke.Services.Localization.Localization.GetString("Js." + key, resx);
            if (!string.IsNullOrEmpty(value)) texts[key] = value;
        }

        if (texts.Count > 0) body.Attributes["data-bond-i18n"] = texts.ToString(Formatting.None);
    }

    /// <summary>Bond.resx keys ("Js." + name) that scripts may need. Keep in sync with core/scripts.</summary>
    private static readonly string[] ScriptTextKeys = new[]
    {
        "ShowPassword", "HidePassword", "ShowPasswordLabel", "OpenSubmenu", "CloseSubmenu",
    };

    /// <summary>
    /// meta color-scheme: the browser paints the canvas and native controls in
    /// the configured scheme before skin.css arrives (no light flash on a dark
    /// site). "light" (huisstijl default), "dark", or "light dark" for "auto".
    /// </summary>
    private void AddColorScheme()
    {
        if (this.Page.Header == null) return;
        string mode = this.Setting("colorMode");
        string scheme = mode == "dark" ? "dark" : (mode == "auto" ? "light dark" : "light");
        this.Meta("color-scheme", scheme, "name");
    }

    private void AddOpenGraph()
    {
        if (this.Page.Header == null) return;
        PortalSettings portal = PortalSettings.Current;
        DotNetNuke.Entities.Tabs.TabInfo tab = portal.ActiveTab;
        string url = this.AbsoluteUrl(DotNetNuke.Common.Globals.NavigateURL(tab.TabID));
        string description = !string.IsNullOrEmpty(tab.Description) ? tab.Description : portal.Description;

        this.Meta("og:type", tab.TabID == portal.HomeTabId ? "website" : "article");
        this.Meta("og:site_name", portal.PortalName);
        this.Meta("og:title", this.Page.Title);
        this.Meta("og:url", url);
        if (!string.IsNullOrEmpty(description)) this.Meta("og:description", description);
        string logo = this.LogoUrl(portal);
        if (logo != null) this.Meta("og:image", logo);
        this.Meta("twitter:card", "summary_large_image", "name");
    }

    private void AddStructuredData()
    {
        if (this.Page.Header == null) return;
        PortalSettings portal = PortalSettings.Current;
        if (portal.ActiveTab.TabID != portal.HomeTabId) return;

        string home = this.AbsoluteUrl(DotNetNuke.Common.Globals.NavigateURL(portal.HomeTabId));
        var organization = new JObject();
        organization["@type"] = "Organization";
        organization["name"] = portal.PortalName;
        organization["url"] = home;
        string logo = this.LogoUrl(portal);
        if (logo != null) organization["logo"] = logo;

        var website = new JObject();
        website["@type"] = "WebSite";
        website["name"] = portal.PortalName;
        website["url"] = home;

        var graph = new JObject();
        graph["@context"] = "https://schema.org";
        graph["@graph"] = new JArray(organization, website);

        // EscapeHtml turns < > & ' " into \uXXXX: nothing in a portal name can end the script element.
        var settings = new JsonSerializerSettings();
        settings.StringEscapeHandling = StringEscapeHandling.EscapeHtml;
        string json = JsonConvert.SerializeObject(graph, Formatting.None, settings);
        // "</scr" + "ipt>": the literal closing tag would end this <script runat="server"> block for the ASP.NET parser.
        this.Page.Header.Controls.Add(new LiteralControl("<script type=\"application/ld+json\">" + json + "</scr" + "ipt>"));
    }

    private void Meta(string property, string content)
    {
        this.Meta(property, content, "property");
    }

    private void Meta(string property, string content, string attribute)
    {
        if (string.IsNullOrEmpty(content)) return;
        var meta = new HtmlMeta();
        meta.Attributes[attribute] = property;   // HtmlControl attributes are HTML-encoded on render
        meta.Content = content;
        this.Page.Header.Controls.Add(meta);
    }

    private string LogoUrl(PortalSettings portal)
    {
        if (string.IsNullOrEmpty(portal.LogoFile)) return null;
        return this.AbsoluteUrl(portal.HomeDirectory + portal.LogoFile);
    }

    private string AbsoluteUrl(string url)
    {
        if (string.IsNullOrEmpty(url)) return url;
        if (url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) return url;
        Uri request = this.Request.Url;
        return request.GetLeftPart(UriPartial.Authority) + (url.StartsWith("/", StringComparison.Ordinal) ? url : "/" + url);
    }

    /// <summary>File name of the layout (skin .ascx) this control is placed in, e.g. "default".</summary>
    private string LayoutName()
    {
        Control c = this.Parent;
        while (c != null && !(c is DotNetNuke.UI.Skins.Skin)) c = c.Parent;
        var skin = c as TemplateControl;
        string path = skin != null ? skin.AppRelativeVirtualPath : null;
        return string.IsNullOrEmpty(path) ? "unknown" : Path.GetFileNameWithoutExtension(path);
    }

    private static string CssToken(string value)
    {
        var sb = new StringBuilder();
        foreach (char ch in (value ?? string.Empty).ToLowerInvariant())
        {
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-') sb.Append(ch);
            if (sb.Length >= 40) break;
        }

        return sb.Length == 0 ? "x" : sb.ToString();
    }

    private static DnnJsInclude Script(string path, int priority, string provider)
    {
        var js = new DnnJsInclude();
        js.FilePath = path;
        js.Priority = priority;
        js.ForceProvider = provider;
        return js;
    }

    private bool FileExists(string relativePath)
    {
        return File.Exists(this.Server.MapPath(this.root + relativePath));
    }

    private string Setting(string key)
    {
        string value;
        return this.config.TryGetValue(key, out value) ? (value ?? string.Empty).ToLowerInvariant() : string.Empty;
    }

    /// <summary>"/Portals/_default/Skins/Bond.Theme/controls" -> "/Portals/_default/Skins/Bond.Theme/".</summary>
    private static string SkinRoot(string controlsDirectory)
    {
        string dir = controlsDirectory.TrimEnd('/');
        return dir.Substring(0, dir.LastIndexOf('/') + 1);
    }

    // ---- configuration (same reader as Slot.ascx) --------------------------
    private static Dictionary<string, string> LoadConfig(string root)
    {
        string key = "Bond.Theme.Config|" + root;
        var cached = HttpRuntime.Cache[key] as Dictionary<string, string>;
        if (cached != null) return cached;

        string defaults = HttpContext.Current.Server.MapPath(root + "config/theme.json");
        string custom = HttpContext.Current.Server.MapPath(root + "custom/config/theme.json");
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        Merge(result, defaults);
        Merge(result, custom);
        HttpRuntime.Cache.Insert(key, result, new CacheDependency(new[] { defaults, custom }));
        return result;
    }

    private static void Merge(Dictionary<string, string> target, string file)
    {
        if (!File.Exists(file)) return;
        try
        {
            JObject json = JObject.Parse(File.ReadAllText(file));
            foreach (JProperty p in json.Properties())
            {
                if (p.Name.StartsWith("$", StringComparison.Ordinal)) continue;
                JValue v = p.Value as JValue;
                if (v == null || v.Value == null) continue;
                if (v.Type == JTokenType.Boolean) target[p.Name] = (bool)v.Value ? "true" : "false";
                else target[p.Name] = Convert.ToString(v.Value, CultureInfo.InvariantCulture).Trim();
            }
        }
        catch (Exception ex)
        {
            // A broken custom file must never take the site down: keep the defaults
            // and report it in DNN's Admin Logs.
            DotNetNuke.Services.Exceptions.Exceptions.LogException(new InvalidOperationException("Bond Theme: ignoring invalid configuration file " + file, ex));
        }
    }
</script>
