# Accessibility, SEO, performance and security

Targets: WCAG 2.2 AA; LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; Lighthouse 95–100
on representative pages. This page says what the theme guarantees, how it is
tested, and what depends on DNN, modules or content.

## Accessibility (WCAG 2.2 AA)

The theme provides: skip link as first tab stop; one `main` landmark plus
`header`/`nav` (labelled)/`footer`; visible focus (3 px outline, `:focus-visible`);
44 px touch targets for theme controls; disclosure menus operable by keyboard,
mouse and touch, closable with Escape (also hover-opened, WCAG 1.4.13);
the mobile menu as a native modal `<dialog>` (focus trap, Escape, focus
return); reduced motion respected; AA contrast in light and dark defaults;
`autocomplete` and show-password on DNN's login/registration forms; texts
localisable (`Bond.resx`, English + Dutch).

Tested: axe-core (WCAG 2.0/2.1/2.2 A+AA + best practices) on every test page,
desktop and mobile, menu open; keyboard tests; target sizes
(`tests/browser/a11y.spec.mjs`). Client responsibility: brand colours
(`pnpm brand` checks them), alt texts and heading order in content.

## SEO and indexing

All content and navigation are server-rendered (crawlable without JS, tested);
semantic landmarks; one `h1` per page from content (the theme renders none
except the auth layout, which shows the page name as the h1); breadcrumb with schema.org
`BreadcrumbList`; `lang` from DNN; Open Graph; JSON-LD `Organization` +
`WebSite` on the home page. DNN owns title, description, canonical URL,
robots and sitemap: configure them per page (Page Settings > SEO) and per site
(Site Settings > SEO). Tested in `tests/browser/seo.spec.mjs`.

## Performance and Core Web Vitals

- One stylesheet (`skin.css`, ~24 KB brotli) and one deferred script at the end
  of the page (`theme.js`, ~4.8 KB brotli, budget 4.9 KB - raised from 4.8 in 2.0.0 for the search focus helper and the auth checkbox fix); the only head script is 0.2 KB.
  Size budgets in `bond.config.json` fail the build (BOND371).
- Museo Sans (huisstijl) ships self-hosted as woff2 with `font-display: swap`;
  client fonts the same way.
- Hero images as real `<img>` with `width`/`height` and `fetchpriority="high"`
  (LCP, CLS); all fixture images have dimensions (tested).
- Bootstrap JS off by default.
- Lab test (`tests/browser/performance.spec.mjs`, Chromium, 4× CPU, 1.6 Mbps,
  150 ms RTT, compressed like IIS): LCP, CLS, blocking time per page, and an
  interaction-latency check (INP proxy).

On the server: enable IIS static + dynamic compression (Brotli/gzip) and
long `clientCache` for `/Portals` — the lab numbers assume it.

### Theme vs DNN vs modules

A real DNN page also loads DNN's `default.css`, jQuery and ASP.NET AJAX
(~100 KB), plus each module's CSS/JS. Those are outside the theme's control
and are the usual reason a DNN site scores below 95 in Lighthouse
"Performance" on mobile. Measure the theme with the lab tests; measure a real
site with Lighthouse in Chrome DevTools (Incognito, Mobile, no extensions) or
PageSpeed Insights, and attribute findings by the file URL:
`/Skins/Bond.Theme/` = theme, `/Resources/`, `/DesktopModules/` = DNN/modules.
`head.js` removes DNN's deprecated `unload` handler (Best Practices, bfcache).

## Security

- No server-side input handling; three small controls, compile-checked;
  output encoded (`<bond:Text>` = `Literal Mode="Encode"`, attributes through
  ASP.NET controls, JSON-LD with HTML-escaping, Razor `@` encoding).
- Theme JS: `textContent`/properties only, `addEventListener`, no `innerHTML`
  or `eval` (ESLint `no-unsanitized` + restricted syntax); no inline scripts or
  handlers in markup (BOND330–332), so a strict CSP is possible (`script-src
  'self'` plus what DNN core needs).
- Authentication stays DNN's (no cloned forms, no credentials touched).
- Package: file-type allowlist (no `.aspx`, `.dll`…), secret scan, no remote
  `url()`, deterministic and verified ZIP, provenance attestation on releases.
- Supply chain: pinned dependencies, `minimumReleaseAge` 7 days, install
  scripts blocked, `trustPolicy: no-downgrade`, `pnpm audit`, gitleaks in CI.
- No tool in this repo writes to a DNN site; packages are installed by hand.
