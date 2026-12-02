// Bond Theme build pipeline:
//   stage source files -> compile CSS/JS -> validate -> package -> verify the
//   package -> reports -> swap into publish/{theme,packages,reports}/.
// See docs/build-system.md. One package: the Bond Theme skin + containers.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';
import {
  repoRoot, publishRoot, Diagnostics, paint, BondError, listFiles, readNormalized, sha256, sizes, writeJson, readJson,
  rmrf, renameRetry, toPosix, rel, compareDnnVersion, isText,
} from './util.mjs';
import { loadProject, dirs, sourceRoot, CUSTOM_DIR, CUSTOM_SAMPLE_DIR, CUSTOM_LAYOUT_PREFIX } from './project.mjs';
import { loadComponents, validateComponents, stylesEntry, scriptsEntry, catalog } from './components.mjs';
import { compileScss, compileJs } from './compile.mjs';
import { checkAscx, checkMenus, resxKeys, resxName } from './dnn-checks.mjs';
import { generateManifest, checkManifestXml } from './manifest.mjs';
import { createZip, readZip } from './zip.mjs';
import { gitInfo, buildEpoch } from './git.mjs';

const require = createRequire(import.meta.url);
const pkgVersion = (name) => readJson(path.join(repoRoot, 'node_modules', name, 'package.json')).version;

// ALLOWLIST of file types the package may ship. Anything else (.aspx/.ashx/
// .asmx handlers IIS would execute, scripts, binaries, keys, sources) is refused.
const ALLOWED_EXT = new Set(['.ascx', '.cshtml', '.xml', '.css', '.js', '.map', '.json', '.resx', '.txt',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg', '.ico', '.woff2', '.woff']);
const SOURCE_ONLY = (name) => /\.(md|markdown|scss)$/i.test(name) || name === 'component.json';
const SECRET_PATTERNS = [
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/, 'private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key id'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'GitHub token'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/, 'Slack token'],
  [/\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/, 'Stripe live key'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, 'JSON Web Token'],
  [/(?:^|[;"'\s])(?:password|pwd)\s*=\s*[^;"'\s<>]{3,}\s*;/i, 'connection-string password'],
  [/\bAccountKey=[A-Za-z0-9+/=]{20,}/, 'Azure storage key'],
];
// Runtime options in config/theme.json besides the slot names (docs/configuration.md).
export const CONFIG_OPTIONS = {
  colorMode: ['light', 'dark', 'auto'],
  stickyHeader: 'boolean',
  bootstrapJs: 'boolean',
  openGraph: 'boolean',
  structuredData: 'boolean',
  sxcQuickEdit: 'boolean',
};

/** The build output folders, directly in publish/ (one package, so no wrapper folder). */
export const OUT_DIRS = ['theme', 'packages', 'reports'];

export function outPaths() {
  const out = publishRoot;
  return { out, theme: path.join(out, 'theme'), packages: path.join(out, 'packages'), reports: path.join(out, 'reports') };
}

class Stage {
  constructor(roots) { this.roots = roots; this.files = new Map(); }
  key(root, p) { return `${root}:${p}`; }
  put(root, p, data, origin, src) {
    const k = this.key(root, p);
    const clash = [...this.files.keys()].find((x) => x.toLowerCase() === k.toLowerCase() && x !== k);
    if (clash) throw new BondError(`"${p}" collides with "${clash.split(':')[1]}" on case-insensitive file systems (IIS/Windows).`, 'BOND201');
    if (this.files.has(k)) throw new BondError(`Two sources produce ${root}/${p}: ${rel(this.files.get(k).src || this.files.get(k).origin)} and ${rel(src || origin)}.`, 'BOND202');
    this.files.set(k, { root, path: p, data, origin, src });
  }
  has(root, p) { return this.files.has(this.key(root, p)); }
  list(root) { return [...this.files.values()].filter((f) => f.root === root).sort((a, b) => (a.path < b.path ? -1 : 1)); }
  write() {
    for (const f of this.files.values()) {
      const abs = path.join(this.roots[f.root], ...f.path.split('/'));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, f.data);
    }
  }
}

function copyTree(stage, srcDir, root, prefix, origin, { prod, filter = () => true } = {}) {
  for (const f of listFiles(srcDir)) {
    const name = path.posix.basename(f);
    if (SOURCE_ONLY(name) || (prod && name.endsWith('.map')) || !filter(f)) continue;
    const src = path.join(srcDir, ...f.split('/'));
    stage.put(root, prefix ? `${prefix}/${f}` : f, readNormalized(src), origin, src);
  }
}

function loadSnapshots() {
  if (!fs.existsSync(dirs.releases)) return [];
  return fs.readdirSync(dirs.releases).filter((f) => /^\d{2}\.\d{2}\.\d{2}\.files\.json$/.test(f)).map((f) => readJson(path.join(dirs.releases, f)));
}

/** Files shipped by an earlier release but no longer produced -> DNN Cleanup component. */
function computeCleanup(project, stage) {
  const current = { skin: new Set(stage.list('skin').map((f) => f.path.toLowerCase())), container: new Set(stage.list('container').map((f) => f.path.toLowerCase())) };
  const removed = { skin: new Set(), container: new Set() };
  for (const snap of loadSnapshots()) {
    if (compareDnnVersion(snap.version, project.dnnVersion) >= 0) continue;
    for (const kind of ['skin', 'container']) for (const f of snap[kind] || []) if (!current[kind].has(f.toLowerCase())) removed[kind].add(f);
  }
  // Defence in depth: never let an upgrade delete the client layer.
  for (const f of removed.skin) if (isCustomPath(f)) removed.skin.delete(f);
  return { skin: [...removed.skin].sort(), container: [...removed.container].sort() };
}

/** Paths in the installed skin folder that belong to the client, never to the package. */
export function isCustomPath(p) {
  const lower = p.toLowerCase();
  return lower === CUSTOM_DIR || lower.startsWith(`${CUSTOM_DIR}/`) || (!lower.includes('/') && lower.startsWith(CUSTOM_LAYOUT_PREFIX));
}

function stageSources(stage, { prod, components }) {
  // Layouts at the skin root (the files DNN lists in the layout picker).
  for (const f of listFiles(dirs.layouts)) {
    if (f.includes('/') || !f.endsWith('.ascx')) throw new BondError(`core/layouts/ may only contain .ascx layouts (found ${f}).`, 'BOND203', { file: path.join(dirs.layouts, f) });
    stage.put('skin', f, readNormalized(path.join(dirs.layouts, f)), 'core/layouts', path.join(dirs.layouts, f));
  }
  copyTree(stage, dirs.partials, 'skin', 'partials', 'core/partials', { prod });
  copyTree(stage, dirs.controls, 'skin', 'controls', 'core/controls', { prod });
  copyTree(stage, dirs.menus, 'skin', 'menus', 'core/menus', { prod });
  copyTree(stage, path.join(dirs.resources, 'App_LocalResources'), 'skin', 'App_LocalResources', 'core/resources', { prod });
  stage.put('skin', 'koi.json', readNormalized(path.join(dirs.resources, 'koi.json')), 'core/resources', path.join(dirs.resources, 'koi.json'));
  copyTree(stage, dirs.components, 'skin', 'components', 'components', { prod, filter: (f) => f.endsWith('.ascx') });
  stage.put('skin', 'components/catalog.json', Buffer.from(JSON.stringify(catalog(components), null, 2) + '\n'), 'build');
  stage.put('skin', 'config/theme.json', readNormalized(path.join(dirs.config, 'theme.json')), 'config', path.join(dirs.config, 'theme.json'));
  copyTree(stage, dirs.assets, 'skin', 'assets', 'assets', { prod });
  copyTree(stage, dirs.custom, 'skin', CUSTOM_SAMPLE_DIR, 'custom', { prod });
  // Bootstrap's own bundle (incl. Popper), loaded only with "bootstrapJs": true.
  const bsDist = path.join(path.dirname(require.resolve('bootstrap/package.json')), 'dist', 'js', 'bootstrap.bundle.min.js');
  stage.put('skin', 'resources/vendor/bootstrap/bootstrap.bundle.min.js', fs.readFileSync(bsDist), `bootstrap@${pkgVersion('bootstrap')}`, bsDist);
  copyTree(stage, dirs.containers, 'container', '', 'core/containers', { prod });
  stagePreviews(stage);
}

// Preview images for DNN's theme/layout/container pickers: <name>.png and
// thumbnail_<name>.png next to every layout and container (bond thumbnails).
function stagePreviews(stage) {
  for (const [root, kind, dir] of [['skin', 'layouts', dirs.layouts], ['container', 'containers', dirs.containers]]) {
    // custom-* names belong to the client layer and are refused by BOND381.
    for (const f of listFiles(dir).filter((x) => !x.includes('/') && x.endsWith('.ascx') && !x.toLowerCase().startsWith(CUSTOM_LAYOUT_PREFIX))) {
      const name = f.slice(0, -5);
      for (const file of [`${name}.png`, `thumbnail_${name}.png`]) {
        const src = path.join(dirs.previews, kind, file);
        if (!fs.existsSync(src)) throw new BondError(`${kind.slice(0, -1)} "${name}" has no preview image ${file}: run "pnpm thumbnails" (DNN shows a blank tile in its picker otherwise).`, 'BOND204', { file: path.join(dir, f) });
        stage.put(root, file, fs.readFileSync(src), 'core/previews', src);
      }
    }
  }
}

function scanSecrets(stage, roots, diag) {
  for (const f of stage.files.values()) {
    if (!isText(f.path) || f.path.startsWith('resources/vendor/')) continue;
    const text = f.data.toString('utf8');
    for (const [re, label] of SECRET_PATTERNS) {
      if (re.test(text)) diag.error('BOND360', `Possible ${label} in shipped file - remove it; secrets must never reach a theme package.`, { file: path.join(roots[f.root], f.path) });
    }
  }
}

function validateConfig(file, slotsUsed, stagedFiles, diag, { sample = false } = {}) {
  let json;
  try { json = readJson(file); } catch (e) { diag.error('BOND328', `Invalid JSON: ${e.message}`, { file }); return; }
  for (const [key, value] of Object.entries(json)) {
    if (key.startsWith('$')) continue;
    if (slotsUsed.has(key)) {
      if (typeof value !== 'string') { diag.error('BOND328', `"${key}" must be a variant name or "none".`, { file }); continue; }
      if (value === 'none') continue;
      const ok = [...slotsUsed.get(key)].some((folder) => stagedFiles.has(`components/${folder}/${value}/${key}.ascx`));
      if (!ok) (sample ? diag.warn.bind(diag) : diag.error.bind(diag))('BOND328', `"${key}": "${value}" is not a core variant (${[...slotsUsed.get(key)].map((f) => `components/${f}/<variant>/${key}.ascx`).join(', ')}).`, { file });
    } else if (CONFIG_OPTIONS[key]) {
      const rule = CONFIG_OPTIONS[key];
      if (rule === 'boolean' ? typeof value !== 'boolean' : !rule.includes(value)) diag.error('BOND328', `"${key}" must be ${rule === 'boolean' ? 'true or false' : rule.map((r) => `"${r}"`).join(' | ')}.`, { file });
    } else {
      diag.error('BOND328', `Unknown setting "${key}". Slots: ${[...slotsUsed.keys()].sort().join(', ')}; options: ${Object.keys(CONFIG_OPTIONS).join(', ')}.`, { file });
    }
  }
}

function validateStage({ project, stage, roots, diag, prod, cssOutputs, componentProblems }) {
  const cspLevel = 'error';
  const skinFiles = new Set(stage.list('skin').map((f) => f.path));
  const containerFiles = new Set(stage.list('container').map((f) => f.path));
  const layouts = [...skinFiles].filter((f) => !f.includes('/') && f.toLowerCase().endsWith('.ascx')).sort();
  const containers = [...containerFiles].filter((f) => !f.includes('/') && f.toLowerCase().endsWith('.ascx')).sort();
  if (!layouts.length) diag.error('BOND300', 'No layouts: expected at least one core/layouts/*.ascx.', { file: dirs.layouts });

  for (const p of componentProblems) diag.error(p.code, p.message, { file: p.file });

  // The upgrade guarantee: the package never touches the client layer.
  for (const f of skinFiles) {
    if (isCustomPath(f)) diag.error(f.includes('/') ? 'BOND380' : 'BOND381', `The package would install "${f}", which belongs to the client layer (custom/ and root custom-*.ascx are never shipped, so upgrades cannot overwrite client work).`, { file: project.configFile });
  }

  const resxFile = path.join(roots.skin, 'App_LocalResources', 'Bond.resx');
  const resx = fs.existsSync(resxFile) ? resxKeys(resxFile) : new Set();
  if (!resx.size) diag.error('BOND335', 'App_LocalResources/Bond.resx is missing or empty.', { file: path.join(dirs.resources, 'App_LocalResources', 'Bond.resx') });
  for (const f of skinFiles) {
    const m = /^App_LocalResources\/Bond\.([\w-]+)\.resx$/.exec(f);
    if (!m) continue;
    const keys = resxKeys(path.join(roots.skin, f));
    const missing = [...resx].filter((k) => !keys.has(k));
    if (missing.length) diag.warn('BOND336', `${f} has no translation for: ${missing.join(', ')} (falls back to Bond.resx).`, { file: path.join(roots.skin, f) });
  }
  // Script texts emitted by controls/Theme.ascx must exist.
  const themeCtl = path.join(roots.skin, 'controls', 'Theme.ascx');
  if (fs.existsSync(themeCtl)) {
    const list = /ScriptTextKeys\s*=\s*new\[\]\s*\{([^}]*)\}/.exec(fs.readFileSync(themeCtl, 'utf8'));
    for (const k of list ? [...list[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : []) {
      if (!resx.has(resxName(`Js.${k}`))) diag.error('BOND335', `Script text "Js.${k}" (controls/Theme.ascx ScriptTextKeys) is not in Bond.resx.`, { file: themeCtl });
    }
  }

  const ctx = { resx, slots: new Map(), containerName: project.dnn.containerName, containers: new Set([...containerFiles].filter((c) => c.endsWith('.ascx')).map((c) => c.toLowerCase())) };
  for (const l of layouts) checkAscx({ root: roots.skin, relFile: l, kind: 'layout', diag, stagedFiles: skinFiles, cspLevel, ctx });
  for (const c of containers) checkAscx({ root: roots.container, relFile: c, kind: 'container', diag, stagedFiles: containerFiles, cspLevel, ctx });
  for (const f of [...skinFiles].filter((x) => x.endsWith('.ascx') && (x.startsWith('controls/') || x.startsWith('components/')))) {
    checkAscx({ root: roots.skin, relFile: f, kind: 'control', diag, stagedFiles: skinFiles, cspLevel, ctx });
  }
  // custom.sample: validate as it will be used once copied (layouts at the skin root, components in place).
  for (const f of [...skinFiles].filter((x) => x.startsWith(`${CUSTOM_SAMPLE_DIR}/`) && x.endsWith('.ascx'))) {
    if (f.startsWith(`${CUSTOM_SAMPLE_DIR}/layouts/`)) {
      const name = path.posix.basename(f);
      if (!name.startsWith(CUSTOM_LAYOUT_PREFIX)) diag.error('BOND382', `Client layouts must be named "${CUSTOM_LAYOUT_PREFIX}*.ascx" (found ${name}).`, { file: path.join(roots.skin, f) });
      const probe = `__probe_${name}`;
      fs.copyFileSync(path.join(roots.skin, f), path.join(roots.skin, probe));
      try {
        checkAscx({ root: roots.skin, relFile: probe, kind: 'layout', diag, stagedFiles: skinFiles, cspLevel, ctx: { resx, containerName: ctx.containerName, containers: ctx.containers } });
      } finally { fs.rmSync(path.join(roots.skin, probe)); }
    } else {
      checkAscx({ root: roots.skin, relFile: f, kind: 'control', diag, stagedFiles: skinFiles, cspLevel, ctx: { resx } });
    }
  }
  checkMenus({ root: roots.skin, diag, stagedFiles: skinFiles, cspLevel, resx });

  validateConfig(path.join(roots.skin, 'config', 'theme.json'), ctx.slots, skinFiles, diag);
  const sampleConfig = path.join(roots.skin, CUSTOM_SAMPLE_DIR, 'config', 'theme.json');
  if (fs.existsSync(sampleConfig)) validateConfig(sampleConfig, ctx.slots, skinFiles, diag, { sample: true });

  // DNN auto-registers <skin>/skin.css (priority 15) and <skin>/<layout>.css (20).
  const layoutNames = new Set(layouts.map((l) => l.replace(/\.ascx$/i, '').toLowerCase()));
  for (const f of skinFiles) {
    if (f.includes('/') || !f.endsWith('.css') || f === 'skin.css') continue;
    if (!layoutNames.has(f.replace(/\.css$/, '').toLowerCase())) diag.warn('BOND340', `${f} sits at the skin root but matches no layout, so DNN will not load it.`, { file: path.join(roots.skin, f) });
  }

  for (const f of stage.files.values()) {
    const abs = path.join(roots[f.root], f.path);
    const ext = path.extname(f.path).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) diag.error('BOND361', `File type "${ext || '(none)'}" is not allowed in the package (allowlist in build/lib/build.mjs).`, { file: f.src || abs });
    if (prod && ext === '.map') diag.error('BOND362', 'Source maps are not shipped in production builds.', { file: abs });
    if (ext === '.css') {
      const text = f.data.toString('utf8').replace(/\/\*[\s\S]*?\*\//g, ''); // ignore comments
      if (/@layer\b/.test(text)) diag.error('BOND350', '@layer found. DNN\'s default.css and module CSS are unlayered, so layered rules lose to all of them - see docs/css-architecture.md#no-cascade-layers.', { file: f.src || abs });
      for (const m of text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
        const u = m[2].trim();
        if (/^(data:|#|[a-z]+:\/\/|\/\/)/i.test(u)) continue;
        if (/^[a-z]+:\/\//i.test(u) || u.startsWith('/')) { diag.error('BOND121', `url(${u}) points outside the theme.`, { file: f.src || abs }); continue; }
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(f.path), u.replace(/[?#].*$/, '')));
        if (!stage.has(f.root, target)) diag.error('BOND364', `url(${u}) does not resolve to a packaged file (${target}). In Sass, url() is relative to the output file (the skin root for skin.css).`, { file: cssOutputs.find((o) => o.path === f.path)?.entry || abs });
      }
    }
  }
  scanSecrets(stage, roots, diag);
  return { layouts, containers, slots: Object.fromEntries([...ctx.slots].map(([k, v]) => [k, [...v]])) };
}

function checkBudgets(project, stage, diag) {
  const results = {};
  for (const [out, budget] of Object.entries(project.config.budgets || {})) {
    const f = stage.files.get(stage.key('skin', out));
    if (!f) { diag.warn('BOND370', `Budget configured for "${out}" but no such output.`, { file: project.configFile }); continue; }
    const s = sizes(f.data);
    results[out] = { ...s, budget };
    for (const k of ['bytes', 'gzip', 'brotli']) {
      if (budget[k] != null && s[k] > budget[k]) diag.error('BOND371', `${out} is ${s[k]} ${k} bytes; budget is ${budget[k]} (bond.config.json "budgets").`, { file: project.configFile });
    }
  }
  return results;
}

function packageTheme({ project, stage, layouts, containers, cleanup, mtime, diag, mode }) {
  const d = project.dnn;
  // One Markdown file per version (dnn.releaseNotes is the folder); DNN shows it as ReleaseNotes.txt.
  const notesRel = `${d.releaseNotes}/v${project.version}.md`;
  const notesFile = path.join(sourceRoot, ...notesRel.split('/'));
  if (!fs.existsSync(notesFile)) throw new BondError(`No release notes for ${project.version}: write ${notesRel} (docs/upgrading.md#releasing).`, 'BOND024', { file: project.configFile });
  const skinRes = stage.list('skin').filter((f) => !layouts.includes(f.path));
  const contRes = stage.list('container').filter((f) => !containers.includes(f.path));
  const manifest = generateManifest({ dnn: d, version: project.dnnVersion, layouts, containers, hasSkinResources: skinRes.length > 0, hasContainerResources: contRes.length > 0, cleanup });
  const entries = [
    { name: 'manifest.dnn', data: Buffer.from(manifest, 'utf8') },
    { name: 'License.txt', data: readNormalized(path.join(sourceRoot, d.license)) },
    { name: 'ReleaseNotes.txt', data: readNormalized(notesFile) },
  ];
  const rootNames = new Set(entries.map((e) => e.name.toLowerCase()));
  for (const f of [...layouts.map((l) => stage.files.get(stage.key('skin', l))), ...containers.map((c) => stage.files.get(stage.key('container', c)))]) {
    if (rootNames.has(f.path.toLowerCase())) throw new BondError(`"${f.path}" exists as both a layout and a container (or clashes with a package file); DNN installs both from the ZIP root. Rename one.`, 'BOND500');
    rootNames.add(f.path.toLowerCase());
    entries.push({ name: f.path, data: f.data });
  }
  const nested = {};
  if (skinRes.length) {
    nested['Resources.zip'] = skinRes.map((f) => f.path);
    entries.push({ name: 'Resources.zip', data: createZip(skinRes.map((f) => ({ name: f.path, data: f.data })), { mtime }) });
  }
  if (contRes.length) {
    nested['ContainerResources.zip'] = contRes.map((f) => f.path);
    entries.push({ name: 'ContainerResources.zip', data: createZip(contRes.map((f) => ({ name: f.path, data: f.data })), { mtime }) });
  }
  const zip = createZip(entries, { mtime });
  const safe = d.packageName.replace(/[^A-Za-z0-9._-]/g, '_');
  const fileName = `${safe}_${project.dnnVersion}_Install${mode === 'production' ? '' : '-dev'}.zip`;
  verifyPackage({ zip, stage, layouts, containers, nested, diag, fileName });
  return { zip, fileName, manifest, nested };
}

/** Re-read what we just wrote and prove it is what DNN expects. */
export function verifyPackage({ zip, stage, layouts, containers, nested, diag, fileName }) {
  const loc = { file: fileName };
  const entries = new Map(readZip(zip).map((e) => [e.name, e]));
  const manifest = entries.get('manifest.dnn');
  if (!manifest) { diag.error('BOND520', 'Install ZIP has no manifest.dnn at its root.', loc); return; }
  const { problems, referenced } = checkManifestXml(manifest.data.toString('utf8'));
  for (const p of problems) diag.error('BOND521', `manifest.dnn: ${p}`, loc);
  for (const r of referenced) if (!entries.has(r)) diag.error('BOND522', `manifest.dnn references "${r}" but the ZIP does not contain it.`, loc);
  const expectedRoot = new Set(['manifest.dnn', 'License.txt', 'ReleaseNotes.txt', ...layouts, ...containers, ...Object.keys(nested)]);
  for (const name of entries.keys()) if (!expectedRoot.has(name)) diag.error('BOND523', `Unexpected file in install ZIP: ${name}`, loc);
  for (const [zipName, files] of Object.entries(nested)) {
    const root = zipName === 'Resources.zip' ? 'skin' : 'container';
    const inner = new Map(readZip(entries.get(zipName).data).map((e) => [e.name, e]));
    if (inner.size !== files.length) diag.error('BOND524', `${zipName} has ${inner.size} entries, expected ${files.length}.`, loc);
    for (const f of files) {
      const e = inner.get(f);
      if (!e) diag.error('BOND525', `${zipName} is missing ${f}.`, loc);
      else if (!e.data.equals(stage.files.get(stage.key(root, f)).data)) diag.error('BOND526', `${zipName}:${f} differs from the staged file.`, loc);
      if (root === 'skin' && isCustomPath(f)) diag.error('BOND380', `${zipName} contains client-layer path ${f}.`, loc);
    }
  }
}

/**
 * Build the Bond Theme.
 * @param {{mode?: 'production'|'development', package?: boolean}} opts
 */
export async function build(opts = {}) {
  const started = performance.now();
  const mode = opts.mode || 'production';
  const prod = mode === 'production';
  const diag = new Diagnostics();
  const project = loadProject();
  const makePackage = prod || !!opts.package;
  const info = gitInfo();
  const d = project.dnn;
  const banner = `/*! ${d.friendlyName} ${project.version} | ${info.short}${info.dirty ? '+dirty' : ''} | ${mode} | includes Bootstrap ${pkgVersion('bootstrap')} (MIT, https://getbootstrap.com) */`;

  console.log(`bond: building ${d.packageName} ${project.version} (${mode})`);
  // Staged next to the output (same volume, so the final swap is a rename) and removed afterwards.
  const staging = path.join(publishRoot, '.staging');
  sweepStaging(staging, 10 * 60 * 1000); // leftovers of an interrupted build
  fs.mkdirSync(staging, { recursive: true });
  const work = fs.mkdtempSync(path.join(staging, 'build-'));
  const paths = outPaths();
  const trash = path.join(staging, `old-${process.pid}-${Date.now()}`);
  try {
    const out = path.join(work, 'out');
    const roots = {
      skin: path.join(out, 'theme', 'Skins', d.skinName),
      container: path.join(out, 'theme', 'Containers', d.containerName),
    };
    const stage = new Stage(roots);
    const components = loadComponents();
    const { problems: componentProblems } = validateComponents(components);

    // 1. Source files.
    stageSources(stage, { prod, components });

    // 2. CSS: skin.css (Bootstrap + core + every component) and splash.css.
    const cssOutputs = [];
    const scssVirtual = { 'bond:components': stylesEntry(components, dirs.styles) };
    for (const [entry, outPath] of [[path.join(dirs.styles, 'skin.scss'), 'skin.css'], [path.join(dirs.splash, 'splash.scss'), 'splash.css']]) {
      const res = compileScss({ entry, virtual: scssVirtual, mode, outName: outPath, banner });
      for (const w of res.warnings) diag.warn('BOND112', w.message.split('\n')[0], w);
      stage.put('skin', outPath, Buffer.from(res.code, 'utf8'), 'compiler', entry);
      if (res.map) stage.put('skin', `${outPath}.map`, Buffer.from(res.map), 'compiler');
      cssOutputs.push({ path: outPath, entry });
    }

    // 3. JS: theme.js (core + components), head.js, color-mode.js.
    const jsInputs = {};
    const jsVirtual = { 'bond:components': scriptsEntry(components) };
    for (const [entry, outPath] of [
      [path.join(dirs.scripts, 'theme.js'), 'resources/js/theme.js'],
      [path.join(dirs.scripts, 'head.js'), 'resources/js/head.js'],
      [path.join(dirs.scripts, 'color-mode.js'), 'resources/js/color-mode.js'],
    ]) {
      const res = await compileJs({ entry, outName: path.posix.basename(outPath), mode, banner: outPath.endsWith('theme.js') ? banner : '', virtual: jsVirtual });
      for (const w of res.warnings) diag.warn('BOND131', w.message, w);
      stage.put('skin', outPath, res.code, 'compiler', entry);
      if (res.map) stage.put('skin', `${outPath}.map`, res.map, 'compiler');
      jsInputs[outPath] = res.inputs;
    }

    stage.write();
    // Report problems against the files developers edit, not the temp staging copy.
    const bySrc = new Map([...stage.files.values()].map((f) => [path.join(roots[f.root], ...f.path.split('/')), f.src]));
    diag.mapFile = (abs) => bySrc.get(abs) || (abs.startsWith(work) ? project.configFile : abs);

    // 4. Validate the staged runtime files.
    const { layouts, containers, slots } = validateStage({ project, stage, roots, diag, prod, cssOutputs, componentProblems });
    const budgets = prod ? checkBudgets(project, stage, diag) : {};
    if (!diag.ok) throw new BondError(`Validation failed with ${diag.errors.length} error(s).`, 'BOND390', { file: project.configFile });

    // 5. Package.
    const mtime = buildEpoch(info);
    const cleanup = computeCleanup(project, stage);
    let pkgInfo = null;
    if (makePackage) {
      const { zip, fileName, nested } = packageTheme({ project, stage, layouts, containers, cleanup, mtime, diag, mode });
      if (!diag.ok) throw new BondError(`Package verification failed with ${diag.errors.length} error(s).`, 'BOND590', { file: project.configFile });
      const pkgDir = path.join(out, 'packages');
      fs.mkdirSync(pkgDir, { recursive: true });
      fs.writeFileSync(path.join(pkgDir, fileName), zip);
      const hash = sha256(zip);
      fs.writeFileSync(path.join(pkgDir, 'SHA256SUMS'), `${hash}  ${fileName}\n`);
      pkgInfo = { file: `packages/${fileName}`, bytes: zip.length, sha256: hash, nested: Object.fromEntries(Object.entries(nested).map(([k, v]) => [k, v.length])) };
    }

    // 6. Reports (the only non-deterministic files: they record time and durations).
    const lock = path.join(repoRoot, 'pnpm-lock.yaml');
    const outputs = [...stage.files.values()].map((f) => {
      const base = f.root === 'skin' ? `Skins/${d.skinName}` : `Containers/${d.containerName}`;
      const s = /\.(css|js|svg|json|xml|ascx|cshtml|resx)$/i.test(f.path) ? sizes(f.data) : { bytes: f.data.length };
      return { path: `${base}/${f.path}`, origin: f.origin, sha256: sha256(f.data), ...s };
    }).sort((a, b) => (a.path < b.path ? -1 : 1));
    const reports = path.join(out, 'reports');
    writeJson(path.join(reports, 'build-manifest.json'), {
      schema: 2,
      packageName: d.packageName,
      version: project.version,
      dnnVersion: project.dnnVersion,
      mode,
      git: info,
      toolchain: { node: process.version, esbuild: esbuild.version, sass: pkgVersion('sass'), lightningcss: pkgVersion('lightningcss'), bootstrap: pkgVersion('bootstrap') },
      lockfileSha256: fs.existsSync(lock) ? sha256(readNormalized(lock)) : null,
      layouts, containers, slots,
      components: [...components.keys()].sort(),
      cleanup,
      jsInputs: Object.fromEntries(Object.entries(jsInputs).map(([k, v]) => [k, v.map((x) => toPosix(x))])),
      budgets,
      package: pkgInfo,
      outputs,
      builtAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - started),
    });
    writeJson(path.join(reports, 'validation.json'), {
      status: 'passed', mode, errors: [],
      warnings: diag.warnings.map(({ code, message, file, line }) => ({ code, message, file: file && toPosix(path.relative(repoRoot, file)), line })),
    });

    // 7. Swap into publish/: move all previous output folders aside (a development
    // build has no packages/, so a stale ZIP must not stay), then move the new ones in.
    fs.mkdirSync(trash, { recursive: true });
    const movedOld = [];
    const movedNew = [];
    try {
      for (const name of OUT_DIRS) {
        if (fs.existsSync(paths[name])) { renameRetry(paths[name], path.join(trash, name)); movedOld.push(name); }
      }
      for (const name of OUT_DIRS) {
        if (fs.existsSync(path.join(out, name))) { renameRetry(path.join(out, name), paths[name]); movedNew.push(name); }
      }
    } catch (err) {
      for (const name of movedNew) renameRetry(paths[name], path.join(out, name));
      for (const name of movedOld) renameRetry(path.join(trash, name), paths[name]);
      throw new BondError(`Could not move the new build into ${rel(paths.out)}: ${err.message}. Previous output restored.`, 'BOND391', { file: project.configFile });
    }
    const ms = Math.round(performance.now() - started);
    console.log(`bond: ${paint.green('OK')} in ${ms} ms -> ${rel(paths.out)}${pkgInfo ? ` (${pkgInfo.file}, sha256 ${pkgInfo.sha256.slice(0, 12)}…)` : ' (development build without ZIP; pass --package for one)'}`);
    return { ok: true, diag, pkg: pkgInfo, out: paths.out };
  } catch (err) {
    if (!(err instanceof BondError)) diag.error('BOND999', `Unexpected error: ${err && err.stack ? err.stack : err}`, { file: project.configFile });
    else if (err.code !== 'BOND390' && err.code !== 'BOND590') diag.error(err.code, err.message, err.loc);
    if (fs.existsSync(paths.reports)) {
      writeJson(path.join(paths.reports, 'last-failure.json'), {
        status: 'failed', mode, at: new Date().toISOString(),
        errors: diag.errors.map(({ code, message, file, line }) => ({ code, message, file: file && toPosix(path.relative(repoRoot, file)), line })),
        note: 'The artifacts in this folder are from the previous successful build. bond validate fails while this file exists.',
      });
    }
    console.error(`bond: ${paint.red('FAILED', process.stderr)} (${diag.errors.length} error(s)); previous output in ${rel(paths.out)} left untouched.`);
    return { ok: false, diag };
  } finally {
    removeQuietly(work);
    removeQuietly(trash);
    sweepStaging(staging, Infinity); // only drops the folder once it is empty
  }
}

/** Best effort: a file still held by antivirus must not fail a finished build; a later build retries. */
function removeQuietly(dir) {
  try {
    if (fs.existsSync(dir)) rmrf(dir, publishRoot);
  } catch (err) {
    console.warn(`bond: could not remove ${rel(dir)} (${err.code || err.message}); a later build removes it.`);
  }
}

/** Remove staging entries older than maxAgeMs (not a parallel build's), then the folder itself when empty. */
function sweepStaging(staging, maxAgeMs) {
  if (!fs.existsSync(staging)) return;
  for (const name of fs.readdirSync(staging)) {
    const abs = path.join(staging, name);
    try { if (Date.now() - fs.statSync(abs).mtimeMs > maxAgeMs) removeQuietly(abs); } catch { /* gone already */ }
  }
  try { fs.rmdirSync(staging); } catch { /* not empty: another build is running */ }
}
