<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  landing: home and campaign pages. No breadcrumb; the hero starts right under
  the header. The body gets bond-layout-landing so a client can tune the header.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main bond-main--landing" tabindex="-1">
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
  <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="Standard.ascx"></div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
