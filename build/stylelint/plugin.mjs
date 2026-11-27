// Stylelint rules that keep the Bond Theme framework intact
// (docs/css-architecture.md). Applied to core/**/*.scss, components/**/*.scss
// and custom/**/*.css.
//
// bond/selector-scope       Every selector is scoped by a top-level .bond-* class,
//                           so nothing leaks into DNN modules or the admin UI.
//                           Exceptions: core/styles/_base.scss (element defaults)
//                           and core/styles/_bridge.scss (Bootstrap variables);
//                           ":root"/"[data-bs-theme]" blocks with only tokens.
// bond/bem                  .bond-* classes follow block__element--modifier.
// bond/no-bootstrap-restyle Bootstrap classes (.btn, .card, .container, ...) are
//                           customised through --bs-* variables in _bridge.scss
//                           only - never restyled elsewhere.
// bond/custom-layer         Client CSS (custom/) never targets .bond-* or
//                           Bootstrap classes: it changes tokens, and styles its
//                           own client-prefixed classes.
// Deliberate exceptions need a described disable comment:
//   /* stylelint-disable-next-line bond/selector-scope -- why */
import path from 'node:path';
import stylelint from 'stylelint';
import selectorParser from 'postcss-selector-parser';

const BEM = /^bond-[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
// Bootstrap component/layout classes (prefixes). Utilities (.d-flex, .mb-3) are
// used in markup only and are not listed: Bond CSS never selects them anyway.
const BOOTSTRAP = /^(btn|btn-.+|card|card-.+|container|container-.+|row|col|col-.+|g-\d|gx-\d|gy-\d|nav|nav-.+|navbar.*|dropdown.*|form-.+|input-group.*|alert|alert-.+|accordion.*|modal.*|badge|pagination|page-.+|list-group.*|table|table-.+|breadcrumb.*|offcanvas.*|close|btn-close|visually-hidden.*)$/;
const STATE = /^(is|has)-[a-z0-9-]+$/;

const norm = (f) => (f ? f.split(path.sep).join('/') : '');
const fileKind = (file) => {
  const f = norm(file);
  if (/\/core\/styles\/_base\.scss$/.test(f)) return 'base';
  if (/\/core\/styles\/_bridge\.scss$/.test(f)) return 'bridge';
  if (/\/custom\//.test(f)) return 'custom';
  if (/\/(core|components)\//.test(f)) return 'bond';
  return null;
};

const isTokenBlock = (rule) => /^(:root|\[data-bs-theme(=["']?\w+["']?)?\])(\s*,\s*(:root|\[data-bs-theme(=["']?\w+["']?)?\]))*$/.test(rule.selector.trim())
  && rule.nodes.every((n) => n.type === 'comment' || (n.type === 'decl' && n.prop.startsWith('--')) || (n.type === 'atrule' && ['include', 'each'].includes(n.name)));

function parse(selector) {
  // Sass interpolation (#{$scope}) stands for a scoped selector list; parse a placeholder.
  try { return selectorParser().astSync(selector.replace(/#\{[^}]*\}/g, '.bond-interpolated')); } catch { return null; }
}

function inKeyframes(rule) {
  return rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name);
}

function makeRule(name, check) {
  const ruleName = `bond/${name}`;
  const plugin = stylelint.createPlugin(ruleName, (enabled) => (root, result) => {
    if (!stylelint.utils.validateOptions(result, ruleName, { actual: enabled, possible: [true, false] }) || !enabled) return;
    const kind = fileKind(root.source?.input?.file);
    if (!kind) return;
    const report = (node, message, word) => stylelint.utils.report({ ruleName, result, node, message: `${message} (${ruleName})`, word });
    root.walkRules((rule) => {
      if (inKeyframes(rule)) return;
      const parsed = parse(rule.selector);
      if (!parsed) return;
      check({ rule, parsed, kind, report });
    });
  });
  plugin.ruleName = ruleName;
  return plugin;
}

const selectorScope = makeRule('selector-scope', ({ rule, parsed, kind, report }) => {
  if (kind === 'base' || kind === 'bridge' || kind === 'custom' || isTokenBlock(rule)) return;
  parsed.each((sel) => {
    const topLevel = sel.nodes.filter((n) => n.type === 'class').map((n) => n.value);
    if (!topLevel.some((c) => c.startsWith('bond-'))) {
      report(rule, `Selector "${String(sel).trim()}" is not scoped by a .bond-* class; global CSS leaks into DNN modules and the admin UI. Element defaults belong in src/core/styles/_base.scss.`);
    }
  });
});

const bem = makeRule('bem', ({ rule, parsed, report }) => {
  parsed.walkClasses((c) => {
    if (c.value.startsWith('bond-') && c.value !== 'bond-interpolated' && !BEM.test(c.value)) {
      report(rule, `Class ".${c.value}" must follow bond-block__element--modifier (lowercase, dashes).`, c.value);
    }
  });
});

const noBootstrapRestyle = makeRule('no-bootstrap-restyle', ({ rule, parsed, kind, report }) => {
  if (kind === 'custom') return; // covered by bond/custom-layer
  const classes = [];
  parsed.walkClasses((c) => { if (BOOTSTRAP.test(c.value)) classes.push(c.value); });
  if (!classes.length) return;
  if (kind !== 'bridge') {
    report(rule, `".${classes[0]}" is a Bootstrap class. Change it through --bond-* tokens (mapped in src/core/styles/_bridge.scss), or style a .bond-* class of your own.`, classes[0]);
    return;
  }
  for (const n of rule.nodes) {
    if (n.type === 'decl' && !n.prop.startsWith('--') && !(n.prop === 'max-width' && classes.every((c) => c.startsWith('container')))) {
      report(n, `_bridge.scss may only set Bootstrap's --bs-* variables on Bootstrap classes (found "${n.prop}").`, n.prop);
    }
  }
});

const customLayer = makeRule('custom-layer', ({ rule, parsed, kind, report }) => {
  if (kind !== 'custom' || isTokenBlock(rule)) return;
  parsed.each((sel) => {
    let bad = null;
    sel.walkClasses((c) => { if (!bad && (c.value.startsWith('bond-') || BOOTSTRAP.test(c.value))) bad = c.value; });
    if (bad) report(rule, `Client CSS must not target ".${bad}" (core/Bootstrap class): override --bond-* tokens instead, or add a client-prefixed class. Core classes may change in an upgrade; tokens are the stable API.`, bad);
    const hasClass = sel.nodes.some((n) => n.type === 'class' || n.type === 'attribute' || (n.type === 'pseudo' && n.value === ':root'));
    if (!hasClass) report(rule, `Selector "${String(sel).trim()}" is unscoped; scope client CSS by a client-prefixed class.`);
  });
});

export default [selectorScope, bem, noBootstrapRestyle, customLayer];
export { STATE };
