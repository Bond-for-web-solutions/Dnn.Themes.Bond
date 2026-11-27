<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="dnn" TagName="PRIVACY" Src="~/Admin/Skins/Privacy.ascx" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="../../../../controls/Text.ascx" %>
<%--
  Cookie consent banner (opt-in: "consent": "banner"). A compact, non-modal
  bar at the bottom (top layer via popover="manual" where supported) that
  never blocks the page. Accept and reject are equally prominent.
  Stores only the choice in localStorage ("bond-consent") and dispatches a
  "bond:consent" event. Nothing that needs consent runs before "accept":
    <script type="text/plain" data-bond-consent="analytics" src="..."></script>
  Any element with data-bond-consent-open (e.g. a "Cookie settings" button
  in the footer pane) shows the banner again, so a choice can be changed as
  easily as it was given. Using a CMP (Cookiebot, CookieFirst) instead? Keep
  "consent": "none" and add it through DNN's Page Header Tags.
  docs/components.md#cookie-consent
--%>
<section class="bond-consent" aria-labelledby="bond-consent-title" data-bond-consent popover="manual" hidden>
  <div class="bond-consent__inner">
    <div class="bond-consent__body">
      <h2 id="bond-consent-title" class="bond-consent__title"><bond:Text runat="server" Key="Consent.Title" Default="Cookies on this website" /></h2>
      <p class="bond-consent__text">
        <bond:Text runat="server" Key="Consent.Text" Default="We use functional cookies so the site works. With your permission we also use analytics cookies to improve it." />
        <dnn:PRIVACY runat="server" ID="bondConsentPrivacy" CssClass="bond-consent__link" />
      </p>
    </div>
    <div class="bond-consent__actions">
      <button type="button" class="btn btn-primary" data-bond-consent-choice="accept"><bond:Text runat="server" Key="Consent.Accept" Default="Accept" /></button>
      <button type="button" class="btn btn-primary" data-bond-consent-choice="reject"><bond:Text runat="server" Key="Consent.Reject" Default="Only necessary" /></button>
    </div>
  </div>
</section>
