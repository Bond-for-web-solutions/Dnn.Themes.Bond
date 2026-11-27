<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="LOGO" Src="~/Admin/Skins/Logo.ascx" %>
<%@ Register TagPrefix="dnn" TagName="MENU" Src="~/DesktopModules/DDRMenu/Menu.ascx" %>
<%@ Register TagPrefix="dnn" TagName="USER" Src="~/Admin/Skins/User.ascx" %>
<%@ Register TagPrefix="dnn" TagName="LOGIN" Src="~/Admin/Skins/Login.ascx" %>
<%@ Register TagPrefix="bond" TagName="Slot" Src="../../../controls/Slot.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../controls/Text.ascx" %>
<%--
  Header "classic": logo left, main menu + search + account right.
  Below the lg breakpoint the menu moves into the off-canvas dialog.
  Logo = Site Settings > Appearance > Logo (SVG is inlined).
--%>
<header class="bond-header bond-header--classic" data-bond-header>
  <div class="container bond-header__bar">
    <div class="bond-header__brand">
      <dnn:LOGO runat="server" ID="bondLogo" CssClass="bond-header__logo" LinkCssClass="bond-header__brand-link" InjectSvg="true" />
    </div>
    <nav class="bond-header__nav" aria-labelledby="bond-nav-main-label">
      <span id="bond-nav-main-label" class="visually-hidden"><bond:Text runat="server" Key="Nav.Main" Default="Main navigation" /></span>
      <dnn:MENU runat="server" ID="bondMainMenu" MenuStyle="menus/main" NodeSelector="*,0,2" />
    </nav>
    <div class="bond-header__actions">
      <bond:Slot runat="server" ID="bondSearch" Name="search" Folder="search" Variant="default" />
      <bond:Slot runat="server" ID="bondLanguage" Name="language" Folder="navigation/language" Variant="none" />
      <div class="bond-header__account">
        <dnn:USER runat="server" ID="bondUser" CssClass="bond-header__user" />
        <dnn:LOGIN runat="server" ID="bondLogin" CssClass="bond-header__login" />
      </div>
      <button type="button" class="bond-header__toggle" commandfor="bond-offcanvas" command="show-modal" aria-controls="bond-offcanvas" aria-expanded="false" data-bond-offcanvas-open>
        <span class="bond-header__toggle-bars" aria-hidden="true"></span>
        <span class="bond-header__toggle-label"><bond:Text runat="server" Key="Nav.Menu" Default="Menu" /></span>
      </button>
    </div>
  </div>
  <bond:Slot runat="server" ID="bondOffcanvas" Name="offcanvas" Folder="navigation/offcanvas" Variant="default" />
</header>
