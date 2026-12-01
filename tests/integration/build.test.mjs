// Build + package: what DNN installs, determinism, budgets, dev builds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readZip } from '../../build/lib/zip.mjs';
import { bond, tmp, out, skinOut, packageFile } from './helpers.mjs';

const publish = tmp('pub');
const first = bond(['build'], { publish });

test('production build succeeds', () => {
  assert.equal(first.status, 0, first.out);
});

test('package: manifest, layouts, containers, nested resources', () => {
  const zip = new Map(readZip(fs.readFileSync(packageFile(publish))).map((e) => [e.name, e.data]));
  const manifest = zip.get('manifest.dnn').toString('utf8');
  const version = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'bond.config.json'), 'utf8')).version;
  const dnnVersion = version.split('.').map((n) => n.padStart(2, '0')).join('.');
  assert.ok(manifest.includes(`<package name="Bond.Theme" type="Skin" version="${dnnVersion}">`), `manifest has version ${dnnVersion}`);
  assert.match(zip.get('ReleaseNotes.txt').toString('utf8'), new RegExp(`^# Bond Theme ${version.replaceAll('.', '\\.')}\\n`), 'ReleaseNotes.txt is this version\'s release-notes/v<version>.md');
  assert.match(manifest, /<package name="Bond\.Theme\.Containers" type="Container"/);
  assert.match(manifest, /<dependency type="CoreVersion">10\.00\.00<\/dependency>/);
  for (const l of ['default', 'fullwidth', 'sidebar', 'landing', 'auth', 'splash', 'blank']) assert.ok(zip.has(`${l}.ascx`), `layout ${l}`);
  for (const c of ['Standard', 'Title', 'Heading', 'Fluid', 'Plain', 'Card', 'None']) assert.ok(zip.has(`${c}.ascx`), `container ${c}`);
  const resources = readZip(zip.get('Resources.zip')).map((e) => e.name);
  for (const f of ['skin.css', 'splash.css', 'resources/js/theme.js', 'resources/js/head.js', 'controls/Slot.ascx', 'controls/Theme.ascx', 'controls/Text.ascx',
    'App_LocalResources/Bond.resx', 'App_LocalResources/Bond.nl-NL.resx', 'config/theme.json', 'components/catalog.json', 'koi.json',
    'menus/main/menudef.xml', 'custom.sample/config/theme.json', 'custom.sample/styles/custom.css',
    'resources/vendor/bootstrap/bootstrap.bundle.min.js']) assert.ok(resources.includes(f), `Resources.zip has ${f}`);
});

test('upgrade guarantee: nothing under custom/ and no root custom-*.ascx in the package', () => {
  const zip = readZip(fs.readFileSync(packageFile(publish)));
  const names = [...zip.map((e) => e.name), ...readZip(zip.find((e) => e.name === 'Resources.zip').data).map((e) => e.name)];
  assert.deepEqual(names.filter((n) => /^custom\//i.test(n) || /^custom-[^/]*$/i.test(n)), []);
});

test('no source-only files ship (scss, component.json, md, maps)', () => {
  const files = fs.readdirSync(skinOut(publish), { recursive: true }).map(String);
  assert.deepEqual(files.filter((f) => /\.(scss|md|map)$/.test(f) || f.endsWith('component.json')), []);
});

test('Koi tells 2sxc the framework is Bootstrap 5', () => {
  assert.equal(JSON.parse(fs.readFileSync(path.join(skinOut(publish), 'koi.json'), 'utf8')).default.cssFramework, 'bs5');
});

test('catalog lists every slot and its variants', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(skinOut(publish), 'components', 'catalog.json'), 'utf8'));
  assert.deepEqual(Object.keys(cat.slots.header.variants).sort(), ['centered', 'classic', 'minimal']);
  assert.deepEqual(Object.keys(cat.slots.footer.variants).sort(), ['columns', 'simple']);
  for (const s of ['breadcrumb', 'subnav', 'search', 'language', 'offcanvas', 'back-to-top', 'consent']) assert.ok(cat.slots[s], s);
});

test('budgets recorded and respected', () => {
  const bm = JSON.parse(fs.readFileSync(path.join(out(publish), 'reports', 'build-manifest.json'), 'utf8'));
  for (const [file, r] of Object.entries(bm.budgets)) assert.ok(r.brotli <= r.budget.brotli, `${file} ${r.brotli} > ${r.budget.brotli}`);
  assert.ok(bm.budgets['resources/js/theme.js'].brotli < 4800);
});

test('deterministic: the same sources give a byte-identical package', () => {
  const again = tmp('pub');
  const res = bond(['build'], { publish: again });
  assert.equal(res.status, 0, res.out);
  assert.ok(fs.readFileSync(packageFile(publish)).equals(fs.readFileSync(packageFile(again))));
});

test('validate re-verifies the published output and detects tampering', () => {
  assert.equal(bond(['validate'], { publish }).status, 0);
  const copy = tmp('pub');
  fs.cpSync(publish, copy, { recursive: true });
  fs.appendFileSync(path.join(skinOut(copy), 'skin.css'), '/* tampered */');
  const res = bond(['validate'], { publish: copy });
  assert.equal(res.status, 1);
  assert.match(res.out, /BOND606/);
});

test('development build: readable output, source maps, no ZIP', () => {
  const dev = tmp('pub');
  const res = bond(['build', '--mode', 'development'], { publish: dev });
  assert.equal(res.status, 0, res.out);
  assert.ok(fs.existsSync(path.join(skinOut(dev), 'skin.css.map')));
  assert.ok(fs.existsSync(path.join(skinOut(dev), 'resources', 'js', 'theme.js.map')));
  assert.ok(!fs.existsSync(path.join(out(dev), 'packages')));
  assert.match(fs.readFileSync(path.join(skinOut(dev), 'skin.css'), 'utf8'), /\n {2}--bond-color-primary: #fc9f82;/);
});

test('CSS keeps the Bootstrap licence banner and has no @layer', () => {
  const css = fs.readFileSync(path.join(skinOut(publish), 'skin.css'), 'utf8');
  assert.match(css.slice(0, 300), /includes Bootstrap 5\.3\.\d+ \(MIT/);
  assert.doesNotMatch(css, /@layer/);
});
