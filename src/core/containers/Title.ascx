<%@ Control Language="C#" AutoEventWireup="false" Inherits="DotNetNuke.UI.Containers.Container" %>
<%@ Register TagPrefix="dnn" TagName="TITLE" Src="~/Admin/Containers/Title.ascx" %>
<%-- Title: like Standard, with the module title as an h2 (keep one h1 per page: the page content). --%>
<div class="bond-module bond-module--titled">
  <div class="container bond-module__body">
    <h2 class="bond-module__title"><dnn:TITLE runat="server" ID="dnnTITLE" CssClass="bond-module__title-text" /></h2>
    <div id="ContentPane" runat="server"></div>
  </div>
</div>
