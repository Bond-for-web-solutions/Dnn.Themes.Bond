<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  sidebar: section navigation + SidebarPane next to the content (stacked on
  small screens; sidebar first in source order and on screen). Modules default
  to the Plain container because the column already sets the width.
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1">
  <bond:Slot runat="server" ID="bondBreadcrumb" Name="breadcrumb" Folder="navigation/breadcrumb" Variant="default" />
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
  <div class="container bond-sidebar-layout">
    <aside class="bond-sidebar-layout__aside">
      <bond:Slot runat="server" ID="bondSubnav" Name="subnav" Folder="navigation/subnav" Variant="default" />
      <div id="SidebarPane" class="bond-pane bond-pane--sidebar" runat="server" containertype="G" containername="Bond.Theme" containersrc="Plain.ascx"></div>
    </aside>
    <div id="ContentPane" class="bond-pane bond-pane--content bond-sidebar-layout__content" runat="server" containertype="G" containername="Bond.Theme" containersrc="Plain.ascx"></div>
  </div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="Fluid.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
