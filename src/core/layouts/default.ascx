<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  default: header, breadcrumb, full-width hero, content on container width,
  full-width bottom. Pane widths come from the module container: Standard and
  Title = container width, Fluid = edge to edge, Plain = no width of its own.
  All layouts share pane names, so switching a page's layout keeps its modules.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1">
  <bond:Slot runat="server" ID="bondBreadcrumb" Name="breadcrumb" Folder="navigation/breadcrumb" Variant="default" />
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
  <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="Standard.ascx"></div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
