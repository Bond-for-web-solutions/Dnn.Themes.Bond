<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  auth: Bond login / registration / password pages: the site logo above a
  centred card (Site Settings > Appearance > Logo). Put DNN's Account Login or
  Account Registration module in ContentPane and pick the page in
  Site Settings > Site Behavior > Login Page / Registration Page.
  DNN's own forms are kept (providers, validation, 2FA, CAPTCHA keep working);
  the theme only styles them (core/authentication). The page name is the
  (visually hidden) h1 (name the page "Log in", "Create an account"...). docs/authentication.md
--%>
<main id="bond-main" class="bond-auth-layout" tabindex="-1">
  <div class="bond-auth-layout__brand">
    <dnn:LOGO runat="server" ID="bondAuthLogo" CssClass="bond-auth-layout__logo" />
  </div>
  <div class="bond-auth-layout__card">
    <h1 class="bond-auth-layout__title visually-hidden"><bond:Text runat="server" Source="Page" /></h1>
    <div id="ContentPane" class="bond-pane bond-auth-layout__content" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  </div>
</main>
<bond:Slot runat="server" ID="bondConsent" Name="consent" Folder="ui/cookie-consent" Variant="none" />
