<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="BREADCRUMB" Src="~/Admin/Skins/Breadcrumb.ascx" %>
<%--
  Breadcrumb: DNN's own skin object with CleanerMarkup (DNN 10): it renders
  <nav aria-label><ol> with schema.org BreadcrumbList microdata and
  aria-current="page" on the last item. Hidden on top-level pages.
  Separators are drawn in CSS.
--%>
<div class="bond-breadcrumb">
  <div class="container">
    <dnn:BREADCRUMB runat="server" ID="bondBreadcrumbTrail" CleanerMarkup="true" RootLevel="0" HideWithNoBreadCrumb="true" CssClass="bond-breadcrumb__link" />
  </div>
</div>
