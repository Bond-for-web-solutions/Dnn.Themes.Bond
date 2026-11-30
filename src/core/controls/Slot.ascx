<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Import Namespace="System.Collections.Generic" %>
<%@ Import Namespace="System.Globalization" %>
<%@ Import Namespace="System.IO" %>
<%@ Import Namespace="System.Text.RegularExpressions" %>
<%@ Import Namespace="System.Web.Caching" %>
<%@ Import Namespace="Newtonsoft.Json.Linq" %>
<%--
  Bond Theme component slot. Loads ONE component variant into this spot:

    <bond:Slot runat="server" Name="header" Folder="headers" Variant="classic" />

  Resolution (first file that exists wins; docs/customization.md#slots):
    1. custom/components/<Name>.ascx                          full override of the slot
    2. custom/components/<Folder>/<variant>/<Name>.ascx       client-specific variant
    3. components/<Folder>/<variant>/<Name>.ascx              core variant
  <variant> = custom/config/theme.json "<Name>", else config/theme.json "<Name>",
  else the Variant attribute. "none" renders nothing.

  Rules: no inline code render blocks in this file or in any component (DNN
  injects controls into skins; code blocks make that throw - BOND310).
  The C# is self-contained on purpose: a theme cannot ship App_Code, and DNN
  compiles every .ascx on its own. Theme.ascx carries the same config reader.
--%>
<asp:PlaceHolder runat="server" ID="Holder" />
<script runat="server">
    private static readonly Regex SafeName = new Regex("^[a-z0-9][a-z0-9-]{0,40}$", RegexOptions.CultureInvariant);
    private static readonly Regex SafeFolder = new Regex("^[a-z0-9][a-z0-9-]{0,40}(/[a-z0-9][a-z0-9-]{0,40}){0,2}$", RegexOptions.CultureInvariant);

    /// <summary>Slot name, also the configuration key (header, footer, breadcrumb, ...).</summary>
    public string Name { get; set; }

    /// <summary>Folder below components/ that holds the variants (headers, footers, navigation/breadcrumb).</summary>
    public string Folder { get; set; }

    /// <summary>Variant used when no configuration file names one.</summary>
    public string Variant { get; set; }

    /// <summary>The file that was loaded (empty when none); exposed for diagnostics.</summary>
    public string ResolvedPath { get; private set; }

    protected override void OnInit(EventArgs e)
    {
        base.OnInit(e);
        this.ResolvedPath = string.Empty;
        if (string.IsNullOrEmpty(this.Name) || !SafeName.IsMatch(this.Name)) return;
        if (string.IsNullOrEmpty(this.Folder) || !SafeFolder.IsMatch(this.Folder)) return;

        string path = this.Resolve();
        if (path == null) return;
        this.ResolvedPath = path;
        this.Holder.Controls.Add(this.LoadControl(path));
    }

    private string Resolve()
    {
        string root = SkinRoot(this.TemplateSourceDirectory);

        string slotOverride = root + "custom/components/" + this.Name + ".ascx";
        if (Exists(slotOverride)) return slotOverride;

        Dictionary<string, string> config = LoadConfig(root);
        string variant;
        if (!config.TryGetValue(this.Name, out variant) || string.IsNullOrEmpty(variant)) variant = this.Variant;
        if (string.IsNullOrEmpty(variant)) return null;
        variant = variant.Trim().ToLowerInvariant();
        if (variant == "none" || !SafeName.IsMatch(variant)) return null;

        foreach (string candidate in new[]
        {
            root + "custom/components/" + this.Folder + "/" + variant + "/" + this.Name + ".ascx",
            root + "components/" + this.Folder + "/" + variant + "/" + this.Name + ".ascx",
        })
        {
            if (Exists(candidate)) return candidate;
        }

        // Unknown variant in the configuration: fall back to the layout's default.
        string fallback = (this.Variant ?? string.Empty).ToLowerInvariant();
        if (fallback.Length == 0 || fallback == variant || !SafeName.IsMatch(fallback)) return null;
        string core = root + "components/" + this.Folder + "/" + fallback + "/" + this.Name + ".ascx";
        return Exists(core) ? core : null;
    }

    private static bool Exists(string virtualPath)
    {
        return File.Exists(HttpContext.Current.Server.MapPath(virtualPath));
    }

    /// <summary>"/Portals/_default/Skins/Bond.Theme/controls" -> "/Portals/_default/Skins/Bond.Theme/".</summary>
    private static string SkinRoot(string controlsDirectory)
    {
        string dir = controlsDirectory.TrimEnd('/');
        return dir.Substring(0, dir.LastIndexOf('/') + 1);
    }

    // ---- configuration (same reader as Theme.ascx) -------------------------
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
