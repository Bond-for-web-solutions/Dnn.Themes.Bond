<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="LOGO" Src="~/Admin/Skins/Logo.ascx" %>
<%@ Register TagPrefix="bond" TagName="Slot" Src="../../../controls/Slot.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../controls/Text.ascx" %>
<%--
  Header "minimal": logo + menu button on every screen size; the whole
  navigation (and account links) lives in the off-canvas dialog.
--%>
<header class="bond-header bond-header--minimal" data-bond-header>
  <div class="container bond-header__bar">
    <div class="bond-header__brand">
      <dnn:LOGO runat="server" ID="bondLogo" CssClass="bond-header__logo" LinkCssClass="bond-header__brand-link" InjectSvg="true" />
    </div>
    <div class="bond-header__actions">
      <bond:Slot runat="server" ID="bondSearch" Name="search" Folder="search" Variant="default" />
      <button type="button" class="bond-header__toggle" commandfor="bond-offcanvas" command="show-modal" aria-controls="bond-offcanvas" aria-expanded="false" data-bond-offcanvas-open>
        <span class="bond-header__toggle-bars" aria-hidden="true"></span>
        <span class="bond-header__toggle-label"><bond:Text runat="server" Key="Nav.Menu" Default="Menu" /></span>
      </button>
    </div>
  </div>
  <bond:Slot runat="server" ID="bondOffcanvas" Name="offcanvas" Folder="navigation/offcanvas" Variant="default" />
</header>
