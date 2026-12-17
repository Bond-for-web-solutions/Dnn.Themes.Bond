# Login, registration and the splash screen

## How it works

The theme does **not** replace DNN's authentication. DNN renders its own
login, registration and password forms (all authentication providers,
CAPTCHA, validation and two-factor steps keep working); the theme styles them
(`src/core/authentication/_auth.scss`) and adds progressive enhancements
(`auth.js`): correct `autocomplete` tokens for password managers and a
"Show password" toggle (WCAG 3.3.8). The styling applies wherever DNN shows
these forms: on the dedicated auth layout and inside any layout (`?ctl=login`).

### DNN's CSS has zero impact

DNN always loads its own CSS with these forms: `default.css`, `admin.css` and
the module's `module.css` (`DesktopModules/Admin/Authentication/`,
`DesktopModules/Admin/Security/`, `Admin/Security/`). A theme cannot remove
them: only `default.css` has a name to exclude, only from DNN 10.2, and that
would also unstyle every other module on the page. So `_auth.scss` starts the
auth forms from a clean slate: one `all: revert` (specificity 0,3,0, above
every DNN auth selector) takes each element and its `::before`/`::after` back
to the browser defaults, and the theme then styles everything with tokens.
DNN's validator rule (0,3,1) gets its own reset.

`tests/browser/auth-isolation.spec.mjs` proves it on every auth page (login on
the auth, default and splash layouts, registration, password reset): each
element's computed style is identical with and without DNN's stylesheets
(vendored from a DNN 10.4 site in `tests/fixtures/dnn/`). After a DNN upgrade,
refresh those files and run the test.

Limits (DNN rules a theme cannot beat without ids or `!important`):
`#socialControls` (float, padding-top) when a social login provider is
installed, and DNN's `!important` left/top on the password strength tooltips.
DNN's hover-only field help (its icon has `tabindex="-1"`) is hidden;
`auth.js` shows the help text as a hint below the label instead.
DNN's `dnnCheckbox` jQuery plugin (dnn.jquery.js) hides every `.dnnForm`
checkbox/radio inline and draws a sprite instead; the clean slate removes that
sprite's styling, so `auth.js` opts the auth forms out (DNN's own
`normalCheckBox`/`normalRadioButton` classes) and undoes a wrap DNN already
made after a partial postback. The native box stays, in `accent-color`.
The test fixtures do not run DNN's scripts: `behaviour.spec.mjs` emulates the
plugin for "Remember login".

What `auth.js` adds, never changing values or submitting:

- `autocomplete`, `inputmode`, `enterkeyhint` and spellcheck/autocapitalize
  hints from DNN's field ids (an existing token is never replaced; DNN 10's
  hard-coded `autocomplete="off"` on the login fields is, because it shuts out
  password managers).
  A form with two password fields gets `new-password`; a registration form
  without a username field uses the e-mail field as `username`.
- The password toggle is one icon `<button aria-pressed>` named "Show password"
  (`Js.ShowPasswordLabel`, also its tooltip): an eye, eye-off while the
  password is visible. `Js.ShowPassword`/`Js.HidePassword` are no longer shown
  but stay in `Bond.resx` (public keys).
- DNN's field help (the tooltip text) as a visible hint below the label
  (`.bond-auth__hint`, linked with `aria-describedby`).
- DNN's own ASP.NET validators are mirrored into `aria-invalid` and
  `aria-describedby`; errors are announced in one polite live region
  (`data-bond-announcer`), and after a failed submit or a postback with
  errors focus moves to the first invalid field or message.
- It never adds `required` or `type="email"`: a DNN page is one `<form>`, so a
  native constraint would block every other postback on the page.

## Set up Bond login and registration pages (per site)

1. Create a page **Login** (hidden from the menu), layout `Bond.Theme - auth`,
   add the **Account Login** module. The page name is the page's `h1` (the
   auth layout renders it visually hidden: the logo is the visual title;
   modules default to the *None* container). With
   `?ctl=SendPassword` on that page the h1 stays the page name.
2. Create a page **Register** (hidden), layout `auth`, add **Account
   Registration**.
3. Site Settings > Site Behavior > Page Management: *Login Page* = Login,
   *Registration Page* = Register. DNN's login/register links now go there.
4. Optional: Site Settings > Appearance > Logo — shown above the card.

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
