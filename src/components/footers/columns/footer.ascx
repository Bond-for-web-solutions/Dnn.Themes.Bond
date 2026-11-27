<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="LOGO" Src="~/Admin/Skins/Logo.ascx" %>
<%@ Register TagPrefix="dnn" TagName="MENU" Src="~/DesktopModules/DDRMenu/Menu.ascx" %>
<%@ Register TagPrefix="dnn" TagName="COPYRIGHT" Src="~/Admin/Skins/Copyright.ascx" %>
<%@ Register TagPrefix="dnn" TagName="PRIVACY" Src="~/Admin/Skins/Privacy.ascx" %>
<%@ Register TagPrefix="dnn" TagName="TERMS" Src="~/Admin/Skins/Terms.ascx" %>
<%@ Register TagPrefix="dnn" TagName="LOGIN" Src="~/Admin/Skins/Login.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../controls/Text.ascx" %>
<%--
  Footer "columns": logo + tagline, the top-level pages, then a bottom bar
  with copyright (Site Settings > Copyright), privacy, terms and login.
  Contact details / social links: add a module to FooterPane (above this).
--%>
<div class="bond-footer__main">
  <div class="container bond-footer__columns">
    <div class="bond-footer__column bond-footer__column--brand">
      <dnn:LOGO runat="server" ID="bondFooterLogo" CssClass="bond-footer__logo" LinkCssClass="bond-footer__brand-link" />
      <p class="bond-footer__tagline"><bond:Text runat="server" Key="Footer.Tagline" Default="" /></p>
    </div>
    <nav class="bond-footer__column bond-footer__column--menu" aria-labelledby="bond-footer-menu-label">
      <h2 id="bond-footer-menu-label" class="bond-footer__heading"><bond:Text runat="server" Key="Footer.MenuTitle" Default="Pages" /></h2>
      <dnn:MENU runat="server" ID="bondFooterMenu" MenuStyle="menus/footer" NodeSelector="*,0,0" />
    </nav>
  </div>
</div>
<div class="bond-footer__bottom">
  <div class="container bond-footer__bottom-inner">
    <p class="bond-footer__copyright"><dnn:COPYRIGHT runat="server" ID="bondCopyright" CssClass="bond-footer__copyright-text" /></p>
    <ul class="bond-footer__links">
      <li><dnn:PRIVACY runat="server" ID="bondPrivacy" CssClass="bond-footer__link" /></li>
      <li><dnn:TERMS runat="server" ID="bondTerms" CssClass="bond-footer__link" /></li>
      <li><dnn:LOGIN runat="server" ID="bondFooterLogin" CssClass="bond-footer__link" /></li>
    </ul>
  </div>
</div>
