# Login, registration and the splash screen

## How it works

The theme does **not** replace DNN's authentication. DNN renders its own
login, registration and password forms (all authentication providers,
CAPTCHA, validation and two-factor steps keep working); the theme styles them
(`src/core/authentication/_auth.scss`) and adds progressive enhancements
(`auth.js`): correct `autocomplete` tokens for password managers and a
"Show password" toggle (WCAG 3.3.8). The styling applies wherever DNN shows
these forms: on the dedicated auth layout and inside any layout (`?ctl=login`).

What `auth.js` adds, never changing values or submitting:

- `autocomplete`, `inputmode`, `enterkeyhint` and spellcheck/autocapitalize
  hints from DNN's field ids (an existing `autocomplete` is never replaced).
  A form with two password fields gets `new-password`; a registration form
  without a username field uses the e-mail field as `username`.
- The password toggle is one icon `<button aria-pressed>` named "Show password"
  (`Js.ShowPasswordLabel`, also its tooltip): an eye, eye-off while the
  password is visible. `Js.ShowPassword`/`Js.HidePassword` are no longer shown
  but stay in `Bond.resx` (public keys).
- DNN's own ASP.NET validators are mirrored into `aria-invalid` and
  `aria-describedby`; errors are announced in one polite live region
  (`data-bond-announcer`), and after a failed submit or a postback with
  errors focus moves to the first invalid field or message.
- It never adds `required` or `type="email"`: a DNN page is one `<form>`, so a
  native constraint would block every other postback on the page.

## Set up Bond login and registration pages (per site)

1. Create a page **Login** (hidden from the menu), layout `Bond.Theme - auth`,
   add the **Account Login** module. Its module title becomes the page's `h1`
   (container *Heading*, the auth layout's default).
2. Create a page **Register** (hidden), layout `auth`, add **Account
   Registration**.
3. Site Settings > Site Behavior > Page Management: *Login Page* = Login,
   *Registration Page* = Register. DNN's login/register links now go there.
4. Optional: Site Settings > Appearance > Logo — shown on top of the card.

Without step 3, DNN shows its login control inside the current page's layout
(`?ctl=login`). It is styled too, but that view has no `h1` (DNN replaces the
page content) — a DNN limitation; the dedicated page avoids it.

## The splash screen

Site Settings > Appearance > Site Theme: `Bond.Theme - splash` while a site is
under construction. It shows the Bond credit ("Website developed by bond for
web solutions") in Bond's own look, independent of the client brand. Texts:
`Splash.*` keys in `Bond.resx` (Dutch included). A module in its ContentPane
(e.g. a contact form) appears under the text; the pane is hidden while empty.
Log in at `/login` (or `?ctl=login`) to keep working on the site.
