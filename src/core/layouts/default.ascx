<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  default: header, breadcrumb, full-width hero, content on container width,
  full-width bottom. Widths come from the panes, not the module containers:
  HeroPane and FluidPane are edge to edge, ContentPane is on container width
  with the module rhythm. Modules default to the None container (Title adds an
  h2, Card a bordered card). All layouts share pane names, so switching a
  page's layout keeps its modules.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1">
  <bond:Slot runat="server" ID="bondBreadcrumb" Name="breadcrumb" Folder="navigation/breadcrumb" Variant="default" />
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  <div class="container">
    <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  </div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
