<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../../controls/Text.ascx" %>
<%--
  Back-to-top link. Works without JavaScript (#bond-main); back-to-top.js
  shows it after scrolling and moves focus to the main landmark.
--%>
<a class="bond-back-to-top" href="#bond-main" data-bond-back-to-top>
  <span class="bond-back-to-top__icon" aria-hidden="true"></span>
  <span class="visually-hidden"><bond:Text runat="server" Key="BackToTop" Default="Back to top" /></span>
</a>
