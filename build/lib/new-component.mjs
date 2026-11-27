// `bond new-component <category/name> [--slot <slot> --folder <folder>]`:
// scaffold a component with a valid component.json, a Sass partial, an
// optional script and (for slot variants) the slot .ascx.
//
//   bond new-component ui/quote                       library component (CSS + JS)
//   bond new-component headers/split --slot header    a new header variant
import fs from 'node:fs';
import path from 'node:path';
import { BondError, toPosix } from './util.mjs';
import { dirs } from './project.mjs';

const ID = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*){1,3}$/;
const SLOT_FOLDERS = { header: 'headers', footer: 'footers', breadcrumb: 'navigation/breadcrumb', subnav: 'navigation/subnav', search: 'search', language: 'navigation/language', offcanvas: 'navigation/offcanvas', 'back-to-top': 'ui/back-to-top', consent: 'ui/cookie-consent' };

export function newComponent(id, { slot, script = true, root = dirs.components } = {}) {
  if (!id || !ID.test(id)) throw new BondError('Usage: bond new-component <category>/<name> [--slot header]. Lowercase a-z, 0-9, dashes; at least one category level.', 'BOND040');
  const dir = path.join(root, ...id.split('/'));
  if (fs.existsSync(dir)) throw new BondError(`src/components/${id} already exists.`, 'BOND041');
  const name = id.split('/').pop();
  const block = `bond-${name}`;
  const json = {
    $schema: `${'../'.repeat(id.split('/').length + 1)}build/schema/component.schema.json`,
    title: name.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
    description: 'TODO: one sentence - what it is and when to use it.',
  };
  let ascx = null;
  if (slot) {
    const folder = SLOT_FOLDERS[slot];
    if (!folder) throw new BondError(`Unknown slot "${slot}". Slots: ${Object.keys(SLOT_FOLDERS).join(', ')}.`, 'BOND042');
    const expected = `${folder}/${name}`;
    if (expected !== id) throw new BondError(`A "${slot}" variant must live in src/components/${folder}/<variant>; use "bond new-component ${expected} --slot ${slot}".`, 'BOND043');
    json.slot = { name: slot, folder, variant: name };
    const up = '../'.repeat(id.split('/').length + 1);
    ascx = `<%@ Control Language="C#" AutoEventWireup="false" Inherits="System.Web.UI.UserControl" %>
<%@ Register TagPrefix="bond" TagName="Text" Src="${up}controls/Text.ascx" %>
<%--
  ${json.title} (${slot} variant "${name}"). Select it with "${slot}": "${name}" in custom/config/theme.json.
  No inline code blocks; no panes (they belong in the layout); register every tag you use.
--%>
<div class="${block}">
</div>
`;
  }
  json.styles = [`_${name}.scss`];
  if (script) json.scripts = [`${name}.js`];

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'component.json'), JSON.stringify(json, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, `_${name}.scss`), `// ${json.title}. BEM block .${block}; colours, spacing and type from --bond-* tokens only.
.${block} {
  padding-block: var(--bond-space-4);
}
`);
  if (script) {
    const depth = '../'.repeat(id.split('/').length + 1);
    fs.writeFileSync(path.join(dir, `${name}.js`), `// ${json.title}: progressive enhancement. Idempotent (marks processed elements);
// textContent/properties only, never innerHTML.
import { onReady } from '${depth}core/scripts/lib/ready.js';

export function init${name.replace(/(^|-)(\w)/g, (_m, _d, c) => c.toUpperCase())}(root = document) {
  for (const el of root.querySelectorAll('.${block}:not([data-bond-ready])')) {
    el.setAttribute('data-bond-ready', '');
  }
}

onReady(() => init${name.replace(/(^|-)(\w)/g, (_m, _d, c) => c.toUpperCase())}());
`);
  }
  if (ascx) fs.writeFileSync(path.join(dir, `${slot}.ascx`), ascx);
  console.log(`bond: created ${toPosix(path.relative(path.dirname(root), dir))}/ (${fs.readdirSync(dir).join(', ')}). Fill in the description, then "pnpm build".`);
  return dir;
}
