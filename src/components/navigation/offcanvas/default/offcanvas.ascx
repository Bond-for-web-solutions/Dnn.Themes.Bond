<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="MENU" Src="~/DesktopModules/DDRMenu/Menu.ascx" %>
<%@ Register TagPrefix="dnn" TagName="USER" Src="~/Admin/Skins/User.ascx" %>
<%@ Register TagPrefix="dnn" TagName="LOGIN" Src="~/Admin/Skins/Login.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../../controls/Text.ascx" %>
<%--
  Off-canvas navigation: a native modal <dialog>. The menu buttons open it
  declaratively (commandfor + command="show-modal"), so it works without
  JavaScript in current browsers; the browser provides the focus trap, Escape
  and back gesture, the inert page, focus return and (closedby="any") a click
  on the backdrop. offcanvas.js turns it into a swipeable drawer (scroller =
  two scroll-snap stops, closed and open) and keeps aria-expanded in sync.
  Opened by any [data-bond-offcanvas-open] button with aria-controls="bond-offcanvas".
  The title is an h2: the page keeps its single h1.
--%>
<dialog id="bond-offcanvas" class="bond-offcanvas" aria-labelledby="bond-offcanvas-title" closedby="any" data-bond-offcanvas>
  <div class="bond-offcanvas__scroller">
    <div class="bond-offcanvas__sheet">
      <div class="bond-offcanvas__header">
        <h2 id="bond-offcanvas-title" class="bond-offcanvas__title"><bond:Text runat="server" Key="Nav.Menu" Default="Menu" /></h2>
        <button type="button" class="bond-offcanvas__close" commandfor="bond-offcanvas" command="close" autofocus data-bond-offcanvas-close>
          <span class="bond-offcanvas__close-icon" aria-hidden="true"></span>
          <span class="visually-hidden"><bond:Text runat="server" Key="Nav.Close" Default="Close menu" /></span>
        </button>
      </div>
      <nav class="bond-offcanvas__nav" aria-labelledby="bond-offcanvas-title">
        <dnn:MENU runat="server" ID="bondMobileMenu" MenuStyle="menus/mobile" NodeSelector="*,0,4" />
      </nav>
      <div class="bond-offcanvas__footer">
        <dnn:USER runat="server" ID="bondOffcanvasUser" CssClass="bond-offcanvas__user" />
        <dnn:LOGIN runat="server" ID="bondOffcanvasLogin" CssClass="bond-offcanvas__login" />
      </div>
    </div>
  </div>
</dialog>
