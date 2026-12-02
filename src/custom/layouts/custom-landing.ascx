<!--#include file="partials/_registers.ascx" -->
<!--#include file="partials/_head.ascx" -->
<%--
  Example client layout. DNN only lists layouts at the ROOT of the skin
  folder: copy this file to Portals/_default/Skins/Bond.Theme/custom-landing.ascx
  (the "custom-" prefix is reserved for client layouts: the core never ships
  a file with that name, so upgrades cannot overwrite or remove it).
  Keep the core pane names (HeroPane, ContentPane, FluidPane, FooterPane) so
  pages can switch layouts without losing modules. Panes must stay direct
  children of the layout - never inside another runat="server" element.
  Pane widths come from the layout (ContentPane in a .container); modules
  default to the None container (Title and Card add a title).
--%>
<bond:Slot runat="server" ID="bondHeader" Name="header" Folder="headers" Variant="classic" />
<main id="bond-main" class="bond-main" tabindex="-1">
  <div id="HeroPane" class="bond-pane bond-pane--hero" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  <div class="container">
    <div id="ContentPane" class="bond-pane bond-pane--content" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
  </div>
  <div id="FluidPane" class="bond-pane bond-pane--fluid" runat="server" containertype="G" containername="Bond.Theme" containersrc="None.ascx"></div>
</main>
<!--#include file="partials/_footer.ascx" -->
