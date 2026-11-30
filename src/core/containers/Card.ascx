<%@ Control Language="C#" AutoEventWireup="false" Inherits="DotNetNuke.UI.Containers.Container" %>
<%@ Register TagPrefix="dnn" TagName="TITLE" Src="~/Admin/Containers/Title.ascx" %>
<%-- Card: a bordered Bootstrap card with the module title. Best in Plain-width panes (sidebar, columns). --%>
<div class="bond-module bond-module--plain">
  <div class="card bond-card">
    <div class="card-body">
      <h2 class="card-title bond-card__title"><dnn:TITLE runat="server" ID="dnnTITLE" CssClass="bond-card__title-text" /></h2>
      <div id="ContentPane" runat="server"></div>
    </div>
  </div>
</div>
