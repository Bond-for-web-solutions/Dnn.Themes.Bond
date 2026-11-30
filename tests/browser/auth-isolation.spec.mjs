// DNN's CSS has zero impact on the auth forms (core/authentication/_auth.scss):
// every element of DNN's login, registration and password forms - and its
// ::before/::after - computes the same style with and without DNN's own
// stylesheets (default.css, admin.css, the modules' module.css, vendored from a
// DNN 10.4 site in tests/fixtures/dnn). A DNN rule that leaks through fails here.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

const PAGES = ['login', 'login-inline', 'login-splash', 'register', 'sendpassword'];
// Same roots as $auth in _auth.scss.
const ROOTS = '.dnnForm.dnnLogin, .dnnForm.dnnRegistrationForm, .bond-auth-page .dnnForm, .bond-auth-layout .dnnForm';

function snapshot(page) {
  return page.evaluate((roots) => {
    const outer = [...document.querySelectorAll(roots)].filter((el) => !el.parentElement.closest(roots));
    const out = {};
    let n = 0;
    for (const root of outer) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        const key = `${n++} ${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}`;
        // Elements without a box in this state (hidden wrappers, DNN's help
        // icon) cannot show DNN's styling; only their presence is compared.
        if (!el.getClientRects().length) { out[key] = { rendered: 'no' }; continue; }
        for (const pseudo of [null, '::before', '::after']) {
          const cs = getComputedStyle(el, pseudo);
          if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue;
          const props = {};
          // Custom properties (DNN's --dnn-* site colours) are values, not styles:
          // they only matter where a rule uses them, and that shows up here.
          for (const p of cs) if (!p.startsWith('--')) props[p] = cs.getPropertyValue(p);
          out[key + (pseudo || '')] = props;
        }
      }
    }
    return out;
  }, ROOTS);
}

test.describe('auth forms: DNN CSS has zero impact', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const name of PAGES) {
    test(name, async ({ page }) => {
      await open(page, name);
      // Validators as ASP.NET shows them after a failed submit, so they are compared too.
      await page.evaluate(() => { for (const v of document.querySelectorAll('span.dnnFormError[style*="display"]')) v.style.display = 'inline'; });
      const dnnSheets = await page.evaluate(() => [...document.styleSheets].filter((s) => /\/dnn\//.test(s.href || '')).map((s) => s.href.replace(location.origin, '')));
      expect(dnnSheets, 'DNN stylesheets loaded like on a site').toEqual(expect.arrayContaining(['/dnn/default.css', '/dnn/admin.css']));
      const withDnn = await snapshot(page);
      expect(Object.keys(withDnn).length).toBeGreaterThan(10);
      await page.evaluate(() => { for (const s of document.styleSheets) if (/\/dnn\//.test(s.href || '')) s.disabled = true; });
      const withoutDnn = await snapshot(page);
      const diffs = [];
      for (const [el, props] of Object.entries(withDnn)) {
        const other = withoutDnn[el];
        if (!other) { diffs.push(`${el}: only rendered with DNN CSS`); continue; }
        for (const [p, v] of Object.entries(props)) if (other[p] !== v) diffs.push(`${el} { ${p}: ${v} (without DNN: ${other[p]}) }`);
      }
      for (const el of Object.keys(withoutDnn)) if (!withDnn[el]) diffs.push(`${el}: only rendered without DNN CSS`);
      expect(diffs, 'DNN CSS changes the auth forms').toEqual([]);
    });
  }
});
