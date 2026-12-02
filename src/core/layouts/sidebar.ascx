<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  sidebar: the header on top, then a real side bar at the page edge: section
  navigation + SidebarPane in a full-height column (sticky below the header,
  scrolls on its own when long), the page beside it. Stacked on small screens,
  side bar first in source order and on screen.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<div class="bond-sidebar-layout">
  <aside class="bond-sidebar-layout__aside">
    <div class="bond-sidebar-layout__inner">
      <bond:Slot runat="server" ID="bondSubnav" Name="subnav" Folder="navigation/subnav" Variant="default" />
      <div id="SidebarPane" class="bond-pane bond-pane--sidebar" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
    </div>
  </aside>
  <main id="bond-main" class="bond-main bond-sidebar-layout__main" tabindex="-1">
    <bond:Slot runat="server" ID="bondBreadcrumb" Name="breadcrumb" Folder="navigation/breadcrumb" Variant="default" />
    <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
    <div class="bond-sidebar-layout__content">
      <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
    </div>
    <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  </main>
</div>
<!--#include file="partials/_footer.ascx" -->
