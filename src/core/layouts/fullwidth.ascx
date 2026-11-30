<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  fullwidth: like default, but modules in ContentPane default to the Fluid
  container (edge to edge), for pages built from full-width 2sxc sections.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1">
  <bond:Slot runat="server" ID="bondBreadcrumb" Name="breadcrumb" Folder="navigation/breadcrumb" Variant="default" />
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
  <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
