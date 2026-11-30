<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="LANGUAGE" Src="~/Admin/Skins/Language.ascx" %>
<%--
  Language switcher (multilingual sites): DNN's own language skin object as
  links. Enable with "language": "links" in custom/config/theme.json.
--%>
<div class="bond-language">
  <dnn:LANGUAGE runat="server" ID="bondLanguageLinks" ShowLinks="true" ShowMenu="false" CssClass="bond-language__links" />
</div>
