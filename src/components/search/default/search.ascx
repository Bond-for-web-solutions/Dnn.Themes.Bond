<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="SEARCH" Src="~/Admin/Skins/Search.ascx" %>
<%--
  Site search: DNN's own search box (results page = Site Settings > Search
  Results page; live suggestions included). Only "site" search, no web search.
  <search> is the search landmark (no role="search" needed).
--%>
<search class="bond-search">
  <dnn:SEARCH runat="server" ID="bondSearchBox" ShowSite="false" ShowWeb="false" CssClass="bond-search__button" />
</search>
