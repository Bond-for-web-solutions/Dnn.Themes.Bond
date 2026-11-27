// Component registry: every folder below components/ with a component.json
// is a component. Its id is the folder path ("headers/classic").
//
// component.json (schema: build/schema/component.schema.json):
//   title, description
//   slot      { name, folder, variant }  for a slot variant: the build ships
//             components/<folder>/<variant>/<name>.ascx and the runtime
//             loads it through <bond:Slot Name=... Folder=...>
//   styles    [".scss" files]  compiled into skin.css (dependency order)
//   scripts   [".js" files]    bundled into resources/js/theme.js
//   requires  [component ids]  other components this one needs
//   menus     [core/menus/<name>]  DDRMenu templates it renders
import fs from 'node:fs';
import path from 'node:path';
import { BondError, listFiles, readJson, toPosix } from './util.mjs';
import { dirs } from './project.mjs';

const ID = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*){0,3}$/;
const KEYS = new Set(['$schema', '$comment', 'title', 'description', 'slot', 'styles', 'scripts', 'requires', 'menus']);

/** @returns {Map<string, object>} id -> component */
export function loadComponents(root = dirs.components) {
  const out = new Map();
  for (const f of listFiles(root).filter((x) => x.endsWith('/component.json') || x === 'component.json')) {
    const id = path.posix.dirname(f);
    const file = path.join(root, ...f.split('/'));
    const json = readJson(file);
    out.set(id, { id, dir: path.dirname(file), file, json });
  }
  return out;
}

/** Validate contracts; returns problems as { code, message, file }. */
export function validateComponents(components) {
  const problems = [];
  const p = (code, message, file) => problems.push({ code, message, file });
  const slots = new Map();
  for (const c of components.values()) {
    const j = c.json;
    if (!ID.test(c.id)) p('BOND401', `Component folder "${c.id}" must be lowercase a-z, 0-9 and dashes.`, c.file);
    for (const k of Object.keys(j)) if (!KEYS.has(k)) p('BOND402', `Unknown key "${k}" in component.json.`, c.file);
    if (!j.title || !j.description) p('BOND402', 'component.json needs "title" and "description".', c.file);
    for (const kind of ['styles', 'scripts']) {
      for (const f of j[kind] || []) {
        const abs = path.join(c.dir, f);
        if (f.includes('..') || !fs.existsSync(abs)) p('BOND403', `${kind} entry "${f}" not found in ${c.id}/.`, c.file);
        if (kind === 'styles' && !/^_[\w-]+\.scss$/.test(path.basename(f))) p('BOND403', `Style "${f}" must be a Sass partial (_name.scss).`, c.file);
        if (kind === 'scripts' && !f.endsWith('.js')) p('BOND403', `Script "${f}" must be a .js file.`, c.file);
      }
    }
    for (const r of j.requires || []) if (!components.has(r)) p('BOND404', `Requires unknown component "${r}".`, c.file);
    for (const m of j.menus || []) {
      if (!fs.existsSync(path.join(dirs.menus, m, 'menudef.xml'))) p('BOND405', `Menu "${m}" does not exist (src/core/menus/${m}/menudef.xml).`, c.file);
    }
    if (j.slot) {
      const { name, folder, variant } = j.slot;
      if (!name || !folder || !variant) p('BOND406', 'slot needs name, folder and variant.', c.file);
      else {
        if (`${folder}/${variant}` !== c.id) p('BOND406', `slot folder/variant "${folder}/${variant}" must match the component folder "${c.id}".`, c.file);
        if (!fs.existsSync(path.join(c.dir, `${name}.ascx`))) p('BOND407', `Slot component needs ${c.id}/${name}.ascx.`, c.file);
        const key = `${name}|${folder}`;
        if (!slots.has(key)) slots.set(key, []);
        slots.get(key).push(variant);
      }
    }
    // Every .ascx inside a component must be its slot file.
    for (const f of fs.readdirSync(c.dir).filter((x) => x.endsWith('.ascx'))) {
      if (!j.slot || f !== `${j.slot.name}.ascx`) p('BOND408', `${c.id}/${f} is not this component's slot file; only "<slot>.ascx" is loaded at runtime.`, c.file);
    }
  }
  // Folders that contain .ascx but no component.json are invisible to the build.
  for (const f of listFiles(dirs.components).filter((x) => x.endsWith('.ascx'))) {
    if (!components.has(path.posix.dirname(f))) p('BOND409', `src/components/${f} has no component.json next to it.`, path.join(dirs.components, f));
  }
  try { order(components); } catch (e) { p('BOND410', e.message, dirs.components); }
  return { problems, slots };
}

/** Topological order (requires first), ties alphabetical: deterministic CSS/JS order. */
export function order(components) {
  const out = [];
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') throw new BondError(`Dependency cycle: ${[...trail, id].join(' -> ')}`, 'BOND410');
    state.set(id, 'visiting');
    for (const r of [...(components.get(id)?.json.requires || [])].sort()) if (components.has(r)) visit(r, [...trail, id]);
    state.set(id, 'done');
    out.push(components.get(id));
  };
  for (const id of [...components.keys()].sort()) visit(id, []);
  return out;
}

/** Sass imports for every component's styles (dependency order), relative to `baseDir`. */
export function stylesEntry(components, baseDir) {
  return order(components).flatMap((c) => (c.json.styles || []).map((s) => {
    const rel = toPosix(path.relative(baseDir, path.join(c.dir, s))).replace(/(^|\/)_([^/]+)\.scss$/, '$1$2');
    return `// ${c.id}\n@import "${rel}";`;
  })).join('\n') + '\n';
}

/** JS source importing every component's scripts, in dependency order. */
export function scriptsEntry(components) {
  return order(components).flatMap((c) => (c.json.scripts || []).map((s) => `import ${JSON.stringify(toPosix(path.join(c.dir, s)))};`)).join('\n') + '\n';
}

/** Machine-readable list shipped as <skin>/components/catalog.json (what a site can select). */
export function catalog(components) {
  const slots = {};
  const library = [];
  for (const c of order(components)) {
    const j = c.json;
    if (j.slot) {
      const s = (slots[j.slot.name] ||= { folder: j.slot.folder, variants: {} });
      s.variants[j.slot.variant] = { title: j.title, description: j.description, requires: j.requires || [] };
    } else {
      library.push({ id: c.id, title: j.title, description: j.description });
    }
  }
  return { $comment: 'Generated by the Bond Theme build. Select a variant per slot in custom/config/theme.json ("none" switches a slot off).', slots, library };
}

export function readComponentJson(file) {
  try { return readJson(file); } catch (e) { throw new BondError(`Invalid JSON: ${e.message}`, 'BOND402', { file }); }
}
