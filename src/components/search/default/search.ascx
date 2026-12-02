<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="SEARCH" Src="~/Admin/Skins/Search.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../controls/Text.ascx" %>
<%--
  Site search: a search icon in the header that opens DNN's own search box
  (results page = Site Settings > Search Results page; live suggestions
  included). Only "site" search, no web search. The panel is a native popover
  (popovertarget): open/close, Escape, a click outside and aria-expanded work
  without script; search.js only moves the cursor into the field. Browsers
  without popovers show the field itself. <search> is the search landmark.
--%>
<search class="bond-search">
  <button type="button" class="bond-search__toggle" popovertarget="bond-search-panel">
    <span class="bond-search__icon" aria-hidden="true"></span>
    <span class="visually-hidden"><bond:Text runat="server" Key="Search.Open" Default="Search" /></span>
  </button>
  <div id="bond-search-panel" class="bond-search__panel" popover="auto">
    <dnn:SEARCH runat="server" ID="bondSearchBox" ShowSite="false" ShowWeb="false" CssClass="bond-search__button" />
  </div>
</search>
