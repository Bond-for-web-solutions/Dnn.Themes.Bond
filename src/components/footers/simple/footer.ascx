<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="COPYRIGHT" Src="~/Admin/Skins/Copyright.ascx" %>
<%@ Register TagPrefix="dnn" TagName="PRIVACY" Src="~/Admin/Skins/Privacy.ascx" %>
<%@ Register TagPrefix="dnn" TagName="TERMS" Src="~/Admin/Skins/Terms.ascx" %>
<%@ Register TagPrefix="dnn" TagName="LOGIN" Src="~/Admin/Skins/Login.ascx" %>
<%--
  Footer "simple": one bar with copyright, privacy, terms and login.
--%>
<div class="bond-footer__bottom">
  <div class="container bond-footer__bottom-inner">
    <p class="bond-footer__copyright"><dnn:COPYRIGHT runat="server" ID="bondCopyright" CssClass="bond-footer__copyright-text" /></p>
    <ul class="bond-footer__links">
      <li><dnn:PRIVACY runat="server" ID="bondPrivacy" CssClass="bond-footer__link" /></li>
      <li><dnn:TERMS runat="server" ID="bondTerms" CssClass="bond-footer__link" /></li>
      <li><dnn:LOGIN runat="server" ID="bondFooterLogin" CssClass="bond-footer__link" /></li>
    </ul>
  </div>
</div>
