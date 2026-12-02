<%@ Control Language="C#" AutoEventWireup="false" Inherits="DotNetNuke.UI.Containers.Container" %>
<%@ Register TagPrefix="dnn" TagName="TITLE" Src="~/Admin/Containers/Title.ascx" %>
<%-- Title: the module title as an h2 above the module (keep one h1 per page: the page content). Width comes from the pane: container width in HeroPane/FluidPane too. --%>
<div class="bond-module bond-module--titled">
  <div class="bond-module__body">
    <h2 class="bond-module__title"><dnn:TITLE runat="server" ID="dnnTITLE" CssClass="bond-module__title-text" /></h2>
    <div id="ContentPane" runat="server"></div>
  </div>
</div>
