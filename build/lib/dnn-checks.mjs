// Static validation of staged DNN runtime files (layouts, partials,
// containers, server controls, slot components, DDRMenu templates, texts).
// Every rule maps to a real DNN failure mode; codes are listed in
// docs/build-system.md#validation-rules. Checks run on the STAGED files, so
// they validate exactly what the package installs.
import fs from 'node:fs';
import path from 'node:path';
import { lineCol } from './util.mjs';

// Tags provided by namespace registrations used in DNN skins.
const NAMESPACE_TAGS = {
  'DotNetNuke.Web.Client.ClientResourceManagement': ['DnnCssInclude', 'DnnJsInclude', 'DnnCssExclude', 'DnnJsExclude', 'DnnHtmlInclude'],
  'DotNetNuke.Web.DDRMenu.TemplateEngine': ['TemplateArgument'],
};
const PANE_TAGS = new Set(['div', 'td', 'span', 'p', 'section', 'header', 'footer', 'main', 'article', 'aside']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SLOT_NAME = /^[a-z0-9][a-z0-9-]{0,40}$/; // same as SafeName in controls/Slot.ascx

// Public properties of the DNN skin objects, taken from the DNN v10.0.0 sources
// (admin/Skins/*.ascx.cs, admin/Containers/Title.ascx.cs, DDRMenu SkinObject).
// An attribute DNN does not know is a parser error on the live page.
// Keys: the Src of the <%@ Register %> (lower case).
const SKIN_OBJECT_PROPS = {
  '~/admin/skins/logo.ascx': ['BorderWidth', 'CssClass', 'InjectSvg', 'LinkCssClass'],
  '~/admin/skins/user.ascx': ['CssClass', 'LegacyMode', 'ShowAvatar', 'ShowInErrorPage', 'ShowUnreadMessages', 'Text', 'URL'],
  '~/admin/skins/login.ascx': ['CssClass', 'LegacyMode', 'LogoffText', 'ShowInErrorPage', 'Text'],
  '~/admin/skins/search.ascx': ['AutoSearchDelayInMilliSecond', 'ClearQueryText', 'CssClass', 'EnableWildSearch', 'MinCharRequired', 'NoResultText', 'PlaceHolderText', 'SeeMoreText', 'ShowSite', 'ShowWeb', 'SiteIconURL', 'SiteText', 'SiteToolTip', 'SiteURL', 'Submit', 'UseDropDownList', 'UseWebForSite', 'WebIconURL', 'WebText', 'WebToolTip', 'WebURL'],
  '~/admin/skins/language.ascx': ['AlternateTemplate', 'CommonFooterTemplate', 'CommonHeaderTemplate', 'CssClass', 'FooterTemplate', 'HeaderTemplate', 'ItemTemplate', 'SelectedItemTemplate', 'SeparatorTemplate', 'ShowLinks', 'ShowMenu', 'UseCurrentCultureForTemplate'],
  '~/admin/skins/breadcrumb.ascx': ['CleanerMarkup', 'CssClass', 'GroupId', 'HideWithNoBreadCrumb', 'ProfileUserId', 'RootLevel', 'Separator', 'UseTitle'],
  '~/admin/skins/copyright.ascx': ['CssClass'],
  '~/admin/skins/privacy.ascx': ['CssClass', 'Rel', 'Text'],
  '~/admin/skins/terms.ascx': ['CssClass', 'Rel', 'Text'],
  '~/admin/skins/meta.ascx': ['Content', 'HttpEquiv', 'InsertFirst', 'Name'],
  '~/admin/containers/title.ascx': ['CssClass'],
  '~/desktopmodules/ddrmenu/menu.ascx': ['ClientOptions', 'ExcludeNodes', 'IncludeContext', 'IncludeHidden', 'IncludeNodes', 'MenuStyle', 'NodeManipulator', 'NodeSelector', 'NodeXmlPath', 'TemplateArguments'],
};
const INCLUDE_PROPS = ['FilePath', 'PathNameAlias', 'Priority', 'ForceProvider'];
const BOND_CONTROL_PROPS = { 'controls/slot.ascx': ['Name', 'Folder', 'Variant'], 'controls/text.ascx': ['Key', 'Default', 'Source'], 'controls/theme.ascx': [] };
const COMMON_ATTRS = new Set(['runat', 'id', 'enableviewstate', 'visible']);

function attrs(tagText) {
  const out = {};
  for (const m of tagText.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) out[m[1].toLowerCase()] = m[2];
  return out;
}
function attrNames(tagText) {
  return [...tagText.matchAll(/([\w:-]+)\s*=\s*"[^"]*"/g)].map((m) => m[1]);
}

/** Remove server comments and server script blocks, keeping offsets (spaces). */
const blank = (s) => s.replace(/[^\n]/g, ' ');
export function markupOnly(text) {
  return text
    .replace(/<%--[\s\S]*?--%>/g, blank)
    .replace(/<script\b[^>]*\brunat\s*=\s*"server"[^>]*>[\s\S]*?<\/script>/gi, blank);
}

/** Ordered list of files reachable through `<!--#include file="..." -->`, starting with relFile. */
export function includeClosure(root, relFile, diag, stack = [], seen = new Set()) {
  if (seen.has(relFile)) return [];
  seen.add(relFile);
  const abs = path.join(root, relFile);
  const text = fs.readFileSync(abs, 'utf8');
  const out = [{ rel: relFile, abs, text }];
  for (const m of text.matchAll(/<!--\s*#include\s+(file|virtual)\s*=\s*"([^"]+)"\s*-->/gi)) {
    const loc = { file: abs, ...lineCol(text, m.index) };
    if (m[1].toLowerCase() === 'virtual') { diag.warn('BOND302', `Virtual include "${m[2]}" points outside the theme and cannot be validated.`, loc); continue; }
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(relFile), m[2].replace(/\\/g, '/')));
    if (target.startsWith('..')) { diag.error('BOND303', `Include "${m[2]}" escapes the theme folder.`, loc); continue; }
    const dir = path.join(root, path.posix.dirname(target));
    if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(path.posix.basename(target))) {
      diag.error('BOND304', `Include "${m[2]}" not found (check letter case).`, loc);
      continue;
    }
    if (stack.includes(target)) { diag.error('BOND301', `Include cycle: ${[...stack, relFile, target].join(' -> ')}`, loc); continue; }
    out.push(...includeClosure(root, target, diag, [...stack, relFile], seen));
  }
  return out;
}

/** Inline every include (what ASP.NET compiles), for structure checks. */
function expandIncludes(root, relFile, depth = 0) {
  if (depth > 10) return '';
  const text = fs.readFileSync(path.join(root, relFile), 'utf8');
  return text.replace(/<!--\s*#include\s+file\s*=\s*"([^"]+)"\s*-->/gi, (_m, inc) => {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(relFile), inc.replace(/\\/g, '/')));
    return fs.existsSync(path.join(root, target)) ? expandIncludes(root, target, depth + 1) : '';
  });
}

/**
 * BOND325: DNN's Skin.LoadPanes() only looks at the layout's DIRECT child
 * controls. Plain HTML around a pane is fine (literal text), but a pane inside
 * another runat="server" element is never found: its modules end up in
 * ContentPane (or disappear).
 */
function checkPaneNesting(root, relFile, diag) {
  const text = markupOnly(expandIncludes(root, relFile)).replace(/<%@[\s\S]*?%>/g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  const stack = [];
  for (const m of text.matchAll(/<(\/?)([\w]+(?::[\w]+)?)\b([^>]*?)(\/?)>/g)) {
    const [, close, name, rest, selfClose] = m;
    const tag = name.toLowerCase();
    if (close) {
      const i = stack.map((s) => s.tag).lastIndexOf(tag);
      if (i >= 0) stack.length = i;
      continue;
    }
    const a = attrs(rest);
    const server = (a.runat || '').toLowerCase() === 'server';
    if (server && a.id && PANE_TAGS.has(tag) && stack.some((s) => s.server)) {
      const parent = [...stack].reverse().find((s) => s.server);
      diag.error('BOND325', `Pane "${a.id}" is inside the server element <${parent.tag} id="${parent.id || ''}" runat="server">. DNN only finds panes that are direct children of the layout; remove runat="server" from the wrapper.`, { file: path.join(root, relFile) });
    }
    if (!selfClose && !VOID.has(tag) && !tag.includes(':')) stack.push({ tag, server, id: a.id });
  }
}

/**
 * Validate one ascx and its includes.
 * @param {'layout'|'container'|'control'} kind
 * @param {object} ctx { stagedFiles:Set, resx:Set, cspLevel, slots: Map name->Set(folder) (filled) }
 */
export function checkAscx({ root, relFile, kind, diag, stagedFiles, cspLevel, ctx, skinRelBase = '' }) {
  const files = includeClosure(root, relFile, diag);
  const main = files[0];
  const tags = new Map(); // "prefix:name" -> src (lower) or namespace
  const controls = [];
  const paneIds = new Map();

  for (const f of files) {
    const loc = (i) => ({ file: f.abs, ...lineCol(f.text, i) });
    const scan = markupOnly(f.text);
    // 1. No code render blocks (see docs/dnn-integration.md#no-code-blocks).
    for (const m of scan.matchAll(/<%(?![@-])/g)) {
      diag.error('BOND310', 'Code render block ("<%", "<%=", "<%:", "<%#"). DNN injects controls into skins, which then fails with "Controls collection cannot be modified" (shown as a misleading 503). Use a server control, a <bond:Text>, DnnCssInclude/DnnJsInclude, or CSS instead.', loc(m.index));
    }
    // 1b. Server code only in the compile-checked core controls.
    for (const m of f.text.matchAll(/<script\b[^>]*\brunat\s*=\s*"server"/gi)) {
      if (!/^controls\/[^/]+\.ascx$/i.test(f.rel)) diag.error('BOND309', 'Server code (<script runat="server">) is only allowed in controls/*.ascx, where it is compile-checked against DNN (bond check-csharp). Use a Bond control or a DNN skin object.', loc(m.index));
    }
    for (const m of f.text.matchAll(/<%@\s*Control\b([^%]*)%>/gi)) controls.push({ a: attrs(m[1]), loc: loc(m.index) });
    for (const m of f.text.matchAll(/<%@\s*Register\b([^%]*)%>/gi)) {
      const a = attrs(m[1]);
      const prefix = (a.tagprefix || '').toLowerCase();
      if (a.tagname) {
        const src = (a.src || '').replace(/\\/g, '/');
        let key = src.toLowerCase();
        if (!src.startsWith('~')) {
          // Relative user control: resolve inside the skin and check it exists.
          // ASP.NET resolves a directive's Src relative to the file that
          // CONTAINS it, also inside an SSI include (verified on DNN 10.4:
          // Src="controls/x.ascx" in partials/_registers.ascx looked for
          // partials/controls/x.ascx).
          const target = path.posix.normalize(path.posix.join(skinRelBase, path.posix.dirname(f.rel), src));
          if (target.startsWith('..') || !stagedFiles.has(target)) diag.error('BOND305', `Register Src="${src}" does not resolve to a file in the theme (${target}).`, loc(m.index));
          key = target.toLowerCase();
        }
        tags.set(`${prefix}:${a.tagname.toLowerCase()}`, key);
      }
      for (const t of NAMESPACE_TAGS[a.namespace] || []) tags.set(`${prefix}:${t.toLowerCase()}`, `ns:${a.namespace}`);
    }
    for (const m of scan.matchAll(/<(\w+)\b([^>]*)>/g)) {
      const a = attrs(m[2]);
      if ((a.runat || '').toLowerCase() !== 'server' || !a.id) continue;
      if (paneIds.has(a.id)) diag.error('BOND314', `Duplicate server id "${a.id}".`, loc(m.index));
      paneIds.set(a.id, PANE_TAGS.has(m[1].toLowerCase()));
      // A pane's default container must be one this package ships: DNN
      // otherwise falls back to the site default for every module in it.
      if (a.containersrc !== undefined && ctx?.containers && (a.containername !== ctx.containerName || !ctx.containers.has(a.containersrc.toLowerCase()))) {
        diag.error('BOND323', `Pane "${a.id}": containername="${a.containername}" containersrc="${a.containersrc}" is not a container in this package (${ctx.containerName}: ${[...ctx.containers].join(', ')}).`, loc(m.index));
      }
      if (kind === 'control' && PANE_TAGS.has(m[1].toLowerCase())) {
        diag.error('BOND326', `"${a.id}" looks like a pane, but this is a component/control: DNN only finds panes in the layout itself. Put the pane in the layout next to the slot.`, loc(m.index));
      }
    }
    if (cspLevel !== 'off') cspScan({ text: scan, file: f.abs, diag, level: cspLevel });
  }

  // 2. Exactly one Control directive inheriting the right base class.
  const expected = { layout: 'DotNetNuke.UI.Skins.Skin', container: 'DotNetNuke.UI.Containers.Container', control: 'System.Web.UI.UserControl' }[kind];
  if (controls.length !== 1) diag.error('BOND311', `Expected exactly one <%@ Control %> directive across ${relFile} and its includes (found ${controls.length}).`, { file: main.abs });
  else if ((controls[0].a.inherits || '') !== expected) diag.error('BOND312', `<%@ Control %> must have Inherits="${expected}".`, controls[0].loc);

  // 3. ContentPane.
  if (kind !== 'control' && !paneIds.has('ContentPane')) {
    diag.error('BOND313', 'No <div id="ContentPane" runat="server"> found. DNN places modules whose pane is missing into ContentPane; without one they cannot be shown or added.', { file: main.abs });
  }
  if (kind === 'layout') checkPaneNesting(root, relFile, diag);

  // 4. Tags: registered, known properties, resolvable resources, menus, slots, texts.
  for (const f of files) {
    const loc = (i) => ({ file: f.abs, ...lineCol(f.text, i) });
    const scan = markupOnly(f.text);
    for (const m of scan.matchAll(/<(\w+):(\w+)\b([^>]*)>/g)) {
      if (m[1].toLowerCase() === 'asp') continue;
      const key = `${m[1].toLowerCase()}:${m[2].toLowerCase()}`;
      if (!tags.has(key)) { diag.error('BOND315', `<${m[1]}:${m[2]}> is used but not registered in this file or its includes.`, loc(m.index)); continue; }
      const src = tags.get(key);
      const a = attrs(m[3]);
      const tag = m[2].toLowerCase();
      const allowed = src.startsWith('ns:') ? INCLUDE_PROPS : SKIN_OBJECT_PROPS[src] || BOND_CONTROL_PROPS[src.replace(/^.*?(controls\/[^/]+\.ascx)$/, '$1')];
      if (allowed) {
        for (const name of attrNames(m[3])) {
          if (COMMON_ATTRS.has(name.toLowerCase())) continue;
          if (!allowed.some((p) => p.toLowerCase() === name.toLowerCase())) {
            diag.error('BOND329', `<${m[1]}:${m[2]}> has no property "${name}" in DNN 10.0 (known: ${allowed.join(', ') || 'none'}). Unknown properties are a parser error on the live page.`, loc(m.index));
          }
        }
      }
      if ((tag === 'dnncssinclude' || tag === 'dnnjsinclude') && a.filepath) {
        const fp = a.filepath;
        if ((a.pathnamealias || '').toLowerCase() === 'skinpath') {
          if (fp.toLowerCase() === 'skin.css') diag.error('BOND316', 'skin.css is registered automatically by DNN; including it again loads it twice.', loc(m.index));
          else if (!stagedFiles.has(fp)) diag.error('BOND317', `${m[2]} FilePath="${fp}" does not exist in the staged theme (check letter case).`, loc(m.index));
        } else {
          diag.warn('BOND318', `${m[2]} FilePath="${fp}" is outside this theme - a runtime dependency on another extension.`, loc(m.index));
        }
      }
      if (tag === 'menu' && a.menustyle) {
        const def = `${a.menustyle.replace(/\\/g, '/').replace(/\/$/, '')}/menudef.xml`;
        if (!stagedFiles.has(def)) diag.error('BOND319', `MenuStyle="${a.menustyle}" needs ${def} (DDRMenu fails with "Illegal characters in path").`, loc(m.index));
      }
      if (src.endsWith('controls/slot.ascx')) {
        const { name, folder, variant } = a;
        if (!name || !folder || !variant) { diag.error('BOND327', '<bond:Slot> needs Name, Folder and Variant.', loc(m.index)); continue; }
        if (!SLOT_NAME.test(name)) diag.error('BOND327', `Slot Name "${name}" must be lowercase a-z, 0-9, dashes (it is a config key and a file name).`, loc(m.index));
        if (variant !== 'none' && !stagedFiles.has(`components/${folder}/${variant}/${name}.ascx`)) {
          diag.error('BOND327', `Slot "${name}": default variant "${variant}" needs components/${folder}/${variant}/${name}.ascx.`, loc(m.index));
        }
        if (ctx?.slots) {
          if (!ctx.slots.has(name)) ctx.slots.set(name, new Set());
          ctx.slots.get(name).add(folder);
        }
      }
      if (src.endsWith('controls/text.ascx') && ctx?.resx) {
        if (a.source !== undefined) {
          if (a.source.toLowerCase() !== 'page' || a.key) diag.error('BOND335', '<bond:Text> Source can only be "Page" (the page name), without a Key.', loc(m.index));
        } else if (!a.key) diag.error('BOND335', '<bond:Text> needs a Key (or Source="Page").', loc(m.index));
        else if (!ctx.resx.has(resxName(a.key))) diag.error('BOND335', `Text key "${a.key}" is not in App_LocalResources/Bond.resx (as "${resxName(a.key)}").`, loc(m.index));
      }
    }
  }
  return { files: files.map((f) => f.rel) };
}

/** DNN appends ".Text" to keys without a dot (LocalizationProvider.GetString). */
export const resxName = (key) => (key.includes('.') ? key : `${key}.Text`);

/** Names of the <data> entries in a .resx file. */
export function resxKeys(file) {
  const text = fs.readFileSync(file, 'utf8');
  return new Set([...text.matchAll(/<data\s+name="([^"]+)"/g)].map((m) => m[1]));
}

export function cspScan({ text, file, diag, level }) {
  const report = (code, msg, i) => diag.add(level === 'error' ? 'error' : 'warning', code, msg, { file, ...lineCol(text, i) });
  const scan = text.replace(/<!--[\s\S]*?-->/g, blank).replace(/@\*[\s\S]*?\*@/g, blank);
  for (const m of scan.matchAll(/\son[a-z]+\s*=\s*["']/gi)) report('BOND330', `Inline event handler (${m[0].trim()}) blocks a strict Content-Security-Policy; bind events in a bundled script.`, m.index);
  for (const m of scan.matchAll(/<script\b(?![^>]*\bsrc=)(?![^>]*\brunat\s*=\s*"server")/gi)) report('BOND331', 'Inline <script> block; move it into the theme bundle (src/core/scripts or a component script).', m.index);
  for (const m of scan.matchAll(/(href|src)\s*=\s*["']\s*javascript:/gi)) report('BOND332', 'javascript: URL; use a <button> or a bundled event handler.', m.index);
}

/** DDRMenu: every menu folder with a template needs menudef.xml whose <template> exists. */
export function checkMenus({ root, diag, stagedFiles, cspLevel, resx }) {
  const dirs = new Set([...stagedFiles].filter((f) => f.startsWith('menus/') && /\.(cshtml|vbhtml|xslt?|html?|txt)$/i.test(f)).map((f) => path.posix.dirname(f)));
  for (const f of stagedFiles) if (f.startsWith('menus/') && f.endsWith('/menudef.xml')) dirs.add(path.posix.dirname(f));
  for (const dir of [...dirs].sort()) {
    const def = `${dir}/menudef.xml`;
    if (!stagedFiles.has(def)) { diag.error('BOND320', `${dir}/ has a menu template but no menudef.xml.`, { file: path.join(root, dir) }); continue; }
    const xml = fs.readFileSync(path.join(root, def), 'utf8');
    const t = /<template>\s*([^<\s]+)\s*<\/template>/i.exec(xml);
    if (!t) diag.error('BOND321', 'menudef.xml has no <template>.', { file: path.join(root, def) });
    else if (!stagedFiles.has(`${dir}/${t[1]}`)) diag.error('BOND322', `menudef.xml template "${t[1]}" not found in ${dir}/ (check letter case).`, { file: path.join(root, def) });
  }
  for (const f of [...stagedFiles].filter((x) => x.endsWith('.cshtml'))) {
    const abs = path.join(root, f);
    const text = fs.readFileSync(abs, 'utf8');
    if (cspLevel !== 'off') cspScan({ text, file: abs, diag, level: cspLevel });
    for (const m of text.matchAll(/@Html\.Raw\s*\(/g)) diag.warn('BOND333', 'Html.Raw bypasses Razor HTML encoding; make sure the value cannot contain user input.', { file: abs, ...lineCol(text, m.index) });
    if (resx) {
      for (const m of text.matchAll(/Localization\.GetString\(\s*"([^"]+)"/g)) {
        if (!resx.has(resxName(m[1]))) diag.error('BOND335', `Text key "${m[1]}" is not in App_LocalResources/Bond.resx.`, { file: abs, ...lineCol(text, m.index) });
      }
    }
  }
}
