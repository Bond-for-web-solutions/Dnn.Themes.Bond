<%--
  Site footer + page-level extras, included last by every full layout.
  FooterPane is a DNN pane (contact details, social links: any module, editable
  by site admins). It sits in the layout itself because DNN only finds panes
  that are direct children of the layout (Skin.LoadPanes) - never put a pane
  inside a component or inside another runat="server" element (BOND325).
--%>
<footer class="bond-footer">
  <div class="container bond-footer__panes">
    <div id="FooterPane" class="bond-pane bond-footer__pane" runat="server" containertype="G" containername="Bond.Theme" containersrc="Plain.ascx"></div>
  </div>
  <bond:Slot runat="server" ID="bondFooter" Name="footer" Folder="footers" Variant="columns" />
</footer>
<bond:Slot runat="server" ID="bondBackToTop" Name="back-to-top" Folder="ui/back-to-top" Variant="default" />
<bond:Slot runat="server" ID="bondConsent" Name="consent" Folder="ui/cookie-consent" Variant="none" />
