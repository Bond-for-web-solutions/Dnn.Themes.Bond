<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  splash: Bond "website under construction" screen. Select it as the site's
  default layout while a site is being built. Texts: Bond.resx (Splash.*).
  Its look is deliberately independent of the client's branding (splash.css,
  loaded by DNN on this layout only). An optional module (e.g. a contact form)
  can go in ContentPane; the pane is invisible while empty.
--%>
<main id="bond-main" class="bond-splash" tabindex="-1">
  <div class="bond-splash__inner">
    <div class="bond-splash__logo" role="img" aria-label="Bond"></div>
    <h1 class="bond-splash__title"><bond:Text runat="server" Key="Splash.Title" Default="This website is under construction" /></h1>
    <p class="bond-splash__text"><bond:Text runat="server" Key="Splash.Text" Default="We are building our new website. Please come back soon." /></p>
    <div id="ContentPane" class="bond-pane bond-splash__pane" runat="server" containertype="G" containername="Bond.Theme" containersrc="Plain.ascx"></div>
    <hr class="bond-splash__rule" />
    <p class="bond-splash__footer">
      <bond:Text runat="server" Key="Splash.Credit" Default="Website developed by" />
      <a class="bond-splash__link" href="https://www.bondforwebsolutions.nl/" target="_blank" rel="noopener">bond for web solutions</a>
    </p>
  </div>
</main>
