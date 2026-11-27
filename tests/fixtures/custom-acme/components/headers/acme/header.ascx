<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="LOGO" Src="~/Admin/Skins/Logo.ascx" %>
<%@ Register TagPrefix="bond" TagName="Slot" Src="../../../../controls/Slot.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../../controls/Text.ascx" %>
<%-- Client header variant "acme" (custom/components/headers/acme/header.ascx). --%>
<header class="acme-header" data-bond-header>
  <div class="container acme-header__bar">
    <dnn:LOGO runat="server" ID="acmeLogo" CssClass="bond-header__logo" />
    <p class="acme-header__tagline">Acme - built on the Bond Theme</p>
    <button type="button" class="bond-header__toggle" aria-controls="bond-offcanvas" aria-expanded="false" data-bond-offcanvas-open>
      <span class="bond-header__toggle-bars" aria-hidden="true"></span>
      <span class="bond-header__toggle-label"><bond:Text runat="server" Key="Nav.Menu" Default="Menu" /></span>
    </button>
  </div>
  <bond:Slot runat="server" ID="acmeOffcanvas" Name="offcanvas" Folder="navigation/offcanvas" Variant="default" />
</header>
