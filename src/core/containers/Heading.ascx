<%@ Control Language="C#" AutoEventWireup="false" Inherits="DotNetNuke.UI.Containers.Container" %>
<%@ Register TagPrefix="dnn" TagName="TITLE" Src="~/Admin/Containers/Title.ascx" %>
<%-- Heading: the module title as the page's h1 (login, registration and other single-module pages). No width of its own. --%>
<div class="bond-module bond-module--plain bond-module--heading">
  <h1 class="bond-module__heading"><dnn:TITLE runat="server" ID="dnnTITLE" CssClass="bond-module__heading-text" /></h1>
  <div id="ContentPane" runat="server"></div>
</div>
