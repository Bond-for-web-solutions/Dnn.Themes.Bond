Bond Theme - client layer (custom/)
===================================

This folder is shipped as "custom.sample". To start a client site:

  1. In Portals/_default/Skins/Bond.Theme/ copy the folder custom.sample
     to a new folder named custom  (once per site).
  2. Brand it in custom/styles/custom.css (tokens), choose components in
     custom/config/theme.json, add client components in custom/components/.

Upgrade guarantee: the Bond Theme package never contains a "custom" folder or
root files named "custom-*.ascx", so installing a newer Bond Theme never
overwrites or deletes them (the build refuses a package that would).
custom.sample itself IS replaced on upgrade - do not edit it.

  custom/config/theme.json     which header, footer, colour mode, extras
  custom/styles/custom.css     brand tokens + client CSS (loaded after the theme)
  custom/scripts/custom.js     client JavaScript (loaded after the theme)
  custom/components/           client components and slot overrides
  custom/layouts/              example client layout (copy to the skin root)
  custom/assets/               client fonts and images (referenced from custom.css)

Texts (menu labels, splash, cookie banner): Site Settings > Languages,
edit "Bond.resx" - stored per site, also upgrade safe.
After changing CSS/JS on a live site, increment the client resource version
(Settings > Servers > Client Resource Management) so browsers reload it.
