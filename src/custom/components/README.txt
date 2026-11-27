Client components (server-side custom layer)
=============================================

A slot loads the first file that exists:

  1. custom/components/<slot>.ascx                     replaces the slot completely
                                                       e.g. custom/components/header.ascx
  2. custom/components/<folder>/<variant>/<slot>.ascx  a client variant, selected in
                                                       custom/config/theme.json
                                                       e.g. custom/components/headers/acme/header.ascx
                                                       with  "header": "acme"
  3. components/<folder>/<variant>/<slot>.ascx         the core variants

Slots: header (headers), footer (footers), breadcrumb (navigation/breadcrumb),
subnav (navigation/subnav), search (search), language (navigation/language),
offcanvas (navigation/offcanvas), back-to-top (ui/back-to-top),
consent (ui/cookie-consent).

Start from a copy of the core variant. In a component file:
  - <%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
  - register every tag it uses; paths to the Bond controls are relative,
    e.g. from custom/components/headers/acme/: Src="../../../../controls/Text.ascx"
  - NO inline code blocks (the percent-sign tags other than directives):
    DNN then fails with a misleading 503 error
  - no panes (DNN only finds panes in the layout itself)
  - styles go in custom/styles/custom.css, scripts in custom/scripts/custom.js

Full guide: docs/customization.md in the Bond Theme repository.
