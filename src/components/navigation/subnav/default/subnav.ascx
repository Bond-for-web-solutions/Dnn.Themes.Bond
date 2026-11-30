<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="MENU" Src="~/DesktopModules/DDRMenu/Menu.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../../controls/Text.ascx" %>
<%--
  Section navigation (sidebar layout): the pages below the current top-level
  page, two levels deep (DDRMenu NodeSelector "+0,0,2").
--%>
<nav class="bond-subnav" aria-labelledby="bond-subnav-label">
  <h2 id="bond-subnav-label" class="bond-subnav__title"><bond:Text runat="server" Key="Nav.Section" Default="In this section" /></h2>
  <dnn:MENU runat="server" ID="bondSubMenu" MenuStyle="menus/sub" NodeSelector="+0,0,2" />
</nav>
