<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Import Namespace="DotNetNuke.Services.Localization" %>
<%--
  Localised, HTML-encoded text for layouts and components:

    <bond:Text runat="server" Key="Nav.Main" Default="Main navigation" />

  Texts live in App_LocalResources/Bond.resx (+ Bond.<culture>.resx). Change
  them per site in DNN: Settings > Site Settings > Languages > edit "Bond.resx"
  (stored as Bond.Portal-<id>.resx, which theme upgrades never overwrite).
  Default is shown when the key is missing. Output is always encoded.

    <bond:Text runat="server" Source="Page" />

  shows the current page's name in the current language (DNN's page name, as
  in the menu) - the auth layout's h1.
--%>
<asp:Literal runat="server" ID="Output" Mode="Encode" EnableViewState="false" />
<script runat="server">
    /// <summary>Resource key in App_LocalResources/Bond.resx.</summary>
    public string Key { get; set; }

    /// <summary>Text used when the key has no value.</summary>
    public string Default { get; set; }

    /// <summary>"Page" = the current page's localized name instead of a resource text.</summary>
    public string Source { get; set; }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        if (string.Equals(this.Source, "Page", StringComparison.OrdinalIgnoreCase))
        {
            var settings = DotNetNuke.Entities.Portals.PortalSettings.Current;
            var tab = settings != null ? settings.ActiveTab : null;
            this.Output.Text = tab != null ? (tab.LocalizedTabName ?? string.Empty) : (this.Default ?? string.Empty);
            return;
        }

        string dir = this.TemplateSourceDirectory.TrimEnd('/');
        string root = dir.Substring(0, dir.LastIndexOf('/') + 1);
        string value = null;
        if (!string.IsNullOrEmpty(this.Key))
        {
            value = Localization.GetString(this.Key, root + "App_LocalResources/Bond.resx");
        }

        this.Output.Text = string.IsNullOrEmpty(value) ? (this.Default ?? string.Empty) : value;
    }
</script>
