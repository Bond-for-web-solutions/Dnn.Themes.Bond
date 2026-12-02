// DNN page emulator for browser tests. Assembles a page from the BUILT theme
// (publish/theme) the way DNN does at runtime:
//   - layout .ascx with its <!--#include--> partials inlined (as ASP.NET does)
//   - <bond:Slot> resolved with the same precedence as controls/Slot.ascx
//     (custom/components/<slot>.ascx > custom variant > core variant > default)
//   - <bond:Text> from App_LocalResources/Bond[.culture].resx
//   - panes -> modules wrapped in Bond containers, DNNEmptyPane when empty
//   - DNN skin objects -> the markup DNN 10 renders for them (from DNN sources)
//   - stylesheets in the order a DNN 10.4 site serves them: the site's CSS
//     variables -> default.css (5) -> admin.css + module.css of DNN's admin
//     modules on the page (login, registration, password) -> skin.css (15) ->
//     <layout>.css (20) -> custom.css (32); head.js in <head>, theme.js and
//     custom.js at the end of the form
// What cannot be emulated (C# in controls/*.ascx) is compile-checked instead
// (bond check-csharp); running them inside DNN is checked by hand on a site.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../fixtures/pages.mjs';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const publish = process.env.BOND_PUBLISH_ROOT ? path.resolve(process.env.BOND_PUBLISH_ROOT) : path.join(repoRoot, 'publish');
const bondConfig = JSON.parse(fs.readFileSync(path.join(repoRoot, 'bond.config.json'), 'utf8'));
export const skinDir = path.join(publish, 'theme', 'Skins', bondConfig.dnn.skinName);
export const containerDir = path.join(publish, 'theme', 'Containers', bondConfig.dnn.containerName);
const fixtures = path.join(repoRoot, 'tests', 'fixtures');
const SAFE = /^[a-z0-9][a-z0-9-]{0,40}$/;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const attrs = (s) => Object.fromEntries([...String(s).matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1].toLowerCase(), m[2]]));
const read = (f) => fs.readFileSync(f, 'utf8');

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(read(file).replace(new RegExp(`^${String.fromCharCode(0xfeff)}`), '')) : {};
}

export function resx(culture) {
  const load = (f) => (fs.existsSync(f) ? Object.fromEntries([...read(f).matchAll(/<data\s+name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g)].map((m) => [m[1], m[2].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')])) : {});
  const base = load(path.join(skinDir, 'App_LocalResources', 'Bond.resx'));
  return culture ? { ...base, ...load(path.join(skinDir, 'App_LocalResources', `Bond.${culture}.resx`)) } : base;
}
const resxName = (key) => (key.includes('.') ? key : `${key}.Text`);

/** Mirror of controls/Slot.ascx Resolve() (kept in sync by tests/integration/fixtures.test.mjs). */
export function resolveSlot({ name, folder, variant: fallbackVariant }, config, customDir) {
  if (!SAFE.test(name)) return null;
  const candidates = [];
  if (customDir) candidates.push(path.join(customDir, 'components', `${name}.ascx`));
  let variant = config[name] || fallbackVariant;
  if (!variant) return null;
  variant = String(variant).trim().toLowerCase();
  if (variant === 'none' || !SAFE.test(variant)) return null;
  if (customDir) candidates.push(path.join(customDir, 'components', folder, variant, `${name}.ascx`));
  candidates.push(path.join(skinDir, 'components', folder, variant, `${name}.ascx`));
  for (const c of candidates) if (fs.existsSync(c)) return c;
  const fb = (fallbackVariant || '').toLowerCase();
  if (!fb || fb === variant || !SAFE.test(fb)) return null;
  const core = path.join(skinDir, 'components', folder, fb, `${name}.ascx`);
  return fs.existsSync(core) ? core : null;
}

function expandIncludes(file, depth = 0) {
  if (depth > 10) return '';
  return read(file).replace(/<!--\s*#include\s+file\s*=\s*"([^"]+)"\s*-->/gi, (_m, inc) => expandIncludes(path.join(path.dirname(file), inc), depth + 1));
}

const stripServer = (text) => text
  .replace(/<%--[\s\S]*?--%>/g, '')
  .replace(/<%@[\s\S]*?%>/g, '')
  .replace(/<script\b[^>]*runat="server"[^>]*>[\s\S]*?<\/script>/gi, '');

let moduleCounter = 400;

// Markup DNN 10 renders for its skin objects (from the DNN Platform sources).
const SKIN_OBJECTS = {
  logo: (a) => `<a id="dnn_dnnLOGO_hypLogo" title="Acme" aria-label="Acme" href="/"${a.linkcssclass ? ` class="${esc(a.linkcssclass)}"` : ''}><img id="dnn_dnnLOGO_imgLogo" src="/fixtures/img/logo.svg" alt="Acme" width="180" height="44"${a.cssclass ? ` class="${esc(a.cssclass)}"` : ''}></a>`,
  menu: (a) => {
    const f = path.join(fixtures, 'menus', `${path.posix.basename(a.menustyle || '')}.html`);
    return fs.existsSync(f) ? read(f).replace(/<!--[\s\S]*?-->/, '') : `<!-- no fixture for ${esc(a.menustyle)} -->`;
  },
  login: (a) => `<a id="dnn_dnnLOGIN_loginLink" title="Login" class="${esc(a.cssclass || 'SkinObject')}" rel="nofollow" href="/login?returnurl=%2f">Login</a>`,
  user: (a) => `<a id="dnn_dnnUSER_registerLink" title="Register" class="${esc(a.cssclass || 'SkinObject')}" rel="nofollow" href="/register?returnurl=%2f">Register</a>`,
  search: (a) => `<span id="dnn_dnnSearch_ClassicSearch"><span class="searchInputContainer" data-moreresults="See More Results" data-noresult="No Results Found"><input name="dnn$dnnSearch$txtSearch" type="text" maxlength="255" size="20" id="dnn_dnnSearch_txtSearch" class="NormalTextBox" aria-label="Search" autocomplete="off" placeholder="Search..."><a class="dnnSearchBoxClearText" title="Clear search text"></a></span><a id="dnn_dnnSearch_cmdSearch" class="${esc(a.cssclass || 'SkinObject')}" href="javascript:__doPostBack('dnn$dnnSearch$cmdSearch','')">Search</a></span><script type="text/plain">/* emulated: DNN renders its searchSkinObject init script here, inside the skin object */ dnn.searchSkinObject.init();</script>`,
  breadcrumb: (a, page) => (page.level < 2 ? '' : `<nav class="dnnBreadcrumb" aria-label="Breadcrumb"><ol itemscope itemtype="https://schema.org/BreadcrumbList"><li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem"><a href="/services" class="${esc(a.cssclass)}" itemprop="item"><span itemprop="name">Services</span></a><meta itemprop="position" content="1" /></li><li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem" aria-current="page"><a href="/services/hosting" class="${esc(a.cssclass)}" itemprop="item"><span itemprop="name">${esc(page.title)}</span></a><meta itemprop="position" content="2" /></li></ol></nav>`),
  copyright: (a) => `<span id="dnn_dnnCopyright_lblCopyright" class="${esc(a.cssclass)}">Copyright 2026 by Acme</span>`,
  privacy: (a) => `<a id="dnn_dnnPrivacy_hypPrivacy" class="${esc(a.cssclass)}" rel="nofollow" href="/privacy">Privacy Statement</a>`,
  terms: (a) => `<a id="dnn_dnnTerms_hypTerms" class="${esc(a.cssclass)}" rel="nofollow" href="/terms">Terms Of Use</a>`,
  language: () => '<div class="language-object"><span class="Language selected" title="English"><a href="/">English</a></span><span class="Language" title="Nederlands"><a href="/nl-nl">Nederlands</a></span></div>',
};

function renderControls(text, ctx, depth = 0) {
  if (depth > 6) return text;
  return text.replace(/<(\w+):(\w+)\b([^>]*?)\/>/g, (_m, prefix, tag, rest) => {
    const a = attrs(rest);
    const t = tag.toLowerCase();
    if (prefix === 'bond' && t === 'theme') return '';
    if (prefix === 'bond' && t === 'text' && /^page$/i.test(a.source || '')) return esc(ctx.page.title);
    if (prefix === 'bond' && t === 'text') return esc(ctx.texts[resxName(a.key || '')] || a.default || '');
    if (prefix === 'bond' && t === 'slot') {
      const file = resolveSlot({ name: a.name, folder: a.folder, variant: a.variant }, ctx.config, ctx.customDir);
      ctx.slots[a.name] = file ? path.relative(repoRoot, file).split(path.sep).join('/') : null;
      return file ? renderControls(stripServer(read(file)), ctx, depth + 1) : '';
    }
    if (prefix === 'dnn' && t === 'meta') { ctx.head.push(`<meta name="${esc(a.name)}" content="${esc(a.content)}">`); return ''; }
    if (prefix === 'dnn' && t === 'dnnjsinclude') {
      const src = `/skin/${ctx.customId}/${a.filepath}`;
      (/head/i.test(a.forceprovider || '') ? ctx.headScripts : ctx.bodyScripts).push(src);
      return '';
    }
    if (prefix === 'dnn' && t === 'dnncssinclude') { ctx.styles.push(`/skin/${ctx.customId}/${a.filepath}`); return ''; }
    if (prefix === 'dnn' && SKIN_OBJECTS[t]) return SKIN_OBJECTS[t](a, ctx.page);
    if (prefix === 'dnn' && t === 'title') return `<span class="${esc(a.cssclass)}">${esc(ctx.moduleTitle || 'Module')}</span>`;
    return `<!-- unrendered ${prefix}:${tag} -->`;
  });
}

// DNN's own admin modules: the stylesheets DNN registers with them (vendored in
// tests/fixtures/dnn, order as served by a DNN 10.4 site) and their module
// wrapper (no HTML module "Normal" span).
const DNN_MODULES = {
  login: ['admin.css', 'authentication-module.css'],
  register: ['admin.css', 'registration-module.css'],
  sendpassword: ['admin.css', 'security-module.css'],
};

function renderModule({ module, container = 'None', title }, ctx) {
  const id = ++moduleCounter;
  const html = read(path.join(fixtures, 'modules', `${module}.html`)).replace(/^<!--[\s\S]*?-->\s*/, '');
  const dnnCss = DNN_MODULES[module];
  for (const f of dnnCss || []) if (!ctx.dnnStyles.includes(`/dnn/${f}`)) ctx.dnnStyles.push(`/dnn/${f}`);
  const content = dnnCss
    ? `<div id="dnn_ctr${id}_ContentPane"><div id="dnn_ctr${id}_ModuleContent" class="DNNModuleContent ModC">${html}</div></div>`
    : `<div id="dnn_ctr${id}_ContentPane"><div id="dnn_ctr${id}_ModuleContent" class="DNNModuleContent ModDNNHTMLC"><div id="dnn_ctr${id}_HtmlModule_lblContent" class="Normal">${html}</div></div></div>`;
  let markup = stripServer(read(path.join(containerDir, `${container}.ascx`)));
  markup = renderControls(markup, { ...ctx, moduleTitle: title || module });
  markup = markup.replace(/<div id="ContentPane" runat="server"><\/div>/, content);
  return `<div class="DnnModule ${dnnCss ? 'DnnModule-Admin' : 'DnnModule-DNN_HTML'} DnnModule-${id}"><a name="${id}"></a>${markup}</div>`;
}

function renderPanes(text, ctx) {
  return text.replace(/<(div|section|aside|main|header|footer|span|p|article|td)\b([^>]*?)\brunat="server"([^>]*)><\/\1>/g, (_m, tag, before, after) => {
    const a = attrs(`${before} ${after}`);
    const modules = (ctx.page.panes || {})[a.id] || [];
    const cls = `${a.class || ''}${modules.length ? '' : ' DNNEmptyPane'}`.trim();
    return `<${tag} id="dnn_${a.id}" class="${esc(cls)}">${modules.map((mod) => renderModule(mod, ctx)).join('')}</${tag}>`;
  });
}

/** @returns {{ html: string, slots: object, config: object }} */
export function renderPage(name) {
  const page = PAGES[name];
  if (!page) return null;
  const customDir = page.custom ? path.join(fixtures, page.custom) : null;
  const config = { ...readJson(path.join(skinDir, 'config', 'theme.json')), ...(page.config || {}), ...(customDir ? readJson(path.join(customDir, 'config', 'theme.json')) : {}) };
  for (const k of Object.keys(config)) if (k.startsWith('$')) delete config[k];
  const texts = resx(page.culture);
  const ctx = { page, config, customDir, customId: page.custom || 'none', texts, head: [], headScripts: [], bodyScripts: [], styles: [], dnnStyles: [], slots: {} };

  let body = stripServer(expandIncludes(path.join(skinDir, `${page.layout}.ascx`)));
  body = renderControls(body, ctx);
  body = renderPanes(body, ctx);
  body = body.replace(/\s+runat="server"/g, '').replace(/\s+containertype="G"|\s+containername="[^"]*"|\s+containersrc="[^"]*"/g, '');

  // controls/Theme.ascx (C#) equivalents.
  const bodyClasses = ['bond-theme', `bond-layout-${page.layout}`, 'bond-page-58', `bond-level-${(page.level || 0) + 1}`];
  if (page.home) bodyClasses.push('bond-page-home');
  if (page.ctl) { bodyClasses.push(`bond-ctl-${page.ctl.toLowerCase()}`); bodyClasses.push('bond-auth-page'); }
  const bodyAttrs = [`id="Body"`, `class="${bodyClasses.join(' ')}"`];
  if (config.colorMode === 'light' || config.colorMode === 'dark') bodyAttrs.push(`data-bs-theme="${config.colorMode}"`);
  if (config.stickyHeader !== false) bodyAttrs.push('data-bond-sticky-header="true"');
  const i18n = Object.fromEntries(Object.entries(texts).filter(([k]) => k.startsWith('Js.')).map(([k, v]) => [k.slice(3), v]));
  bodyAttrs.push(`data-bond-i18n="${esc(JSON.stringify(i18n))}"`);
  if (config.colorMode === 'auto') ctx.headScripts.push(`/skin/${ctx.customId}/resources/js/color-mode.js`);

  const css = ['/dnn/dnn-css-variables.css', '/dnn/default.css', ...ctx.dnnStyles, '/dnn/search-skin-object.css', `/skin/${ctx.customId}/skin.css`];
  if (fs.existsSync(path.join(skinDir, `${page.layout}.css`))) css.push(`/skin/${ctx.customId}/${page.layout}.css`);
  css.push(...ctx.styles);
  if (customDir && fs.existsSync(path.join(customDir, 'styles', 'custom.css'))) css.push(`/skin/${ctx.customId}/custom/styles/custom.css`);
  if (customDir && fs.existsSync(path.join(customDir, 'scripts', 'custom.js'))) ctx.bodyScripts.push(`/skin/${ctx.customId}/custom/scripts/custom.js`);
  const lang = (page.culture || 'en-US');

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(page.title)} | Acme</title>
<meta name="description" content="Acme: a sample client site on the Bond Theme (${esc(name)}).">
${ctx.head.join('\n')}
${css.map((h) => `<link rel="stylesheet" href="${h}">`).join('\n')}
${ctx.headScripts.map((s) => `<script src="${s}"></script>`).join('\n')}
</head>
<body ${bodyAttrs.join(' ')}>
<form method="post" action="/" id="Form" enctype="multipart/form-data">
${body}
${ctx.bodyScripts.map((s) => `<script src="${s}"></script>`).join('\n')}
</form>
</body>
</html>`;
  return { html, slots: ctx.slots, config };
}

/** Static file for /skin/<customId>/<path>: the client layer overlays custom/ like on a real site. */
export function skinFile(customId, rel) {
  const parts = rel.split('/');
  if (parts[0] === 'custom') {
    if (customId === 'none') return null;
    const dir = path.join(fixtures, customId);
    const abs = path.resolve(dir, ...parts.slice(1));
    return abs.startsWith(dir + path.sep) ? abs : null;
  }
  const abs = path.resolve(skinDir, ...parts);
  return abs.startsWith(skinDir + path.sep) ? abs : null;
}
