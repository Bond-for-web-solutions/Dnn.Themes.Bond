// The core promise: a site installs the base package, developers customise
// it on the server (custom/, custom-*.ascx, texts), and a newer Bond Theme
// installs over it without losing any of that - while files the core removed
// are cleaned up. Simulated with DNN's install semantics (helpers.installPackage).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bond, tmp, sourceCopy, fakeSite, installPackage, packageFile, skinOut, snapshotDir } from './helpers.mjs';

const SKIN = 'Portals/_default/Skins/Bond.Theme';

test('install -> client customises on the server -> upgrade to the next minor keeps every customisation', () => {
  const site = fakeSite();
  const skin = path.join(site, ...SKIN.split('/'));

  // 1. Base package (the current version).
  const src = sourceCopy();
  const pub1 = tmp('pub');
  let res = bond(['build'], { src, publish: pub1 });
  assert.equal(res.status, 0, res.out);
  installPackage(packageFile(pub1), site);
  assert.ok(fs.existsSync(path.join(skin, 'default.ascx')));
  assert.ok(fs.existsSync(path.join(skin, 'custom.sample', 'styles', 'custom.css')));
  assert.ok(!fs.existsSync(path.join(skin, 'custom')), 'the package never creates custom/');

  // Release bookkeeping: snapshot the base version (what `bond snapshot` writes).
  res = bond(['snapshot'], { src, publish: pub1 });
  assert.equal(res.status, 0, res.out);

  // 2. The developer works on the site: client layer from the sample + edits.
  fs.cpSync(path.join(skin, 'custom.sample'), path.join(skin, 'custom'), { recursive: true });
  fs.appendFileSync(path.join(skin, 'custom', 'styles', 'custom.css'), '\n:root { --bond-color-primary: #6a1b9a; }\n');
  fs.writeFileSync(path.join(skin, 'custom', 'config', 'theme.json'), JSON.stringify({ header: 'minimal', footer: 'simple' }));
  fs.mkdirSync(path.join(skin, 'custom', 'components', 'headers', 'acme'), { recursive: true });
  fs.writeFileSync(path.join(skin, 'custom', 'components', 'headers', 'acme', 'header.ascx'), '<%@ Control Language="C#" Inherits="System.Web.UI.UserControl" %>\n<header class="acme-header"></header>\n');
  fs.copyFileSync(path.join(skin, 'custom.sample', 'layouts', 'custom-landing.ascx'), path.join(skin, 'custom-landing.ascx'));
  const clientLayer = snapshotDir(path.join(skin, 'custom'));
  const clientLayout = fs.readFileSync(path.join(skin, 'custom-landing.ascx'));

  // 3. The next core minor: a component removed (search/default), a style changed.
  const configFile = path.join(src, 'bond.config.json');
  const config = fs.readFileSync(configFile, 'utf8');
  const [major, minor] = JSON.parse(config).version.split('.').map(Number);
  const next = `${major}.${minor + 1}.0`;
  fs.writeFileSync(configFile, config.replace(/"version": "[^"]+"/, `"version": "${next}"`));
  fs.writeFileSync(path.join(src, 'src', 'package', 'release-notes', `v${next}.md`), `# Bond Theme ${next}\n\nSearch component removed.\n`);
  fs.rmSync(path.join(src, 'src', 'components', 'search'), { recursive: true });
  for (const f of ['components/headers/classic/component.json', 'components/headers/centered/component.json', 'components/headers/minimal/component.json']) {
    const p = path.join(src, 'src', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/,?\s*"search\/default"/, ''));
  }
  for (const f of ['components/headers/classic/header.ascx', 'components/headers/centered/header.ascx', 'components/headers/minimal/header.ascx']) {
    const p = path.join(src, 'src', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\s*<bond:Slot runat="server" ID="bondSearch"[^>]*\/>/, ''));
  }
  fs.writeFileSync(path.join(src, 'src', 'config', 'theme.json'), fs.readFileSync(path.join(src, 'src', 'config', 'theme.json'), 'utf8').replace(/ {2}"search": "default",\r?\n/, ''));
  const pub2 = tmp('pub');
  res = bond(['build'], { src, publish: pub2 });
  assert.equal(res.status, 0, res.out);
  const manifest = fs.readFileSync(path.join(path.dirname(packageFile(pub2)), '..', 'theme', '..', 'reports', 'build-manifest.json'), 'utf8');
  assert.match(manifest, /components\/search\/default\/search\.ascx/, 'Cleanup lists the removed component');

  // 4. Upgrade the site.
  const applied = installPackage(packageFile(pub2), site);
  assert.ok(applied.deleted.includes(`${SKIN}/components/search/default/search.ascx`), 'removed core file cleaned up');
  // DNN's Cleanup deletes files (empty folders may stay, as on a real site).
  assert.deepEqual(Object.keys(snapshotDir(path.join(skin, 'components', 'search'))), [], 'no stale core component files left');
  assert.deepEqual(applied.written.filter((f) => f.startsWith(`${SKIN}/custom/`) || f.startsWith(`${SKIN}/custom-`)), [], 'upgrade wrote nothing into the client layer');
  assert.deepEqual(snapshotDir(path.join(skin, 'custom')), clientLayer, 'custom/ is byte-for-byte unchanged');
  assert.ok(fs.readFileSync(path.join(skin, 'custom-landing.ascx')).equals(clientLayout), 'client layout unchanged');
  assert.ok(applied.deleted.every((f) => !/\/custom(\/|-)/.test(f)), 'Cleanup never deletes client files');
  // custom.sample is the core's template and IS refreshed.
  assert.ok(applied.written.includes(`${SKIN}/custom.sample/styles/custom.css`));
});

test('the build refuses to package anything inside the client layer', () => {
  const src = sourceCopy();
  // A core layout named like a client layout would be overwritten on every client site.
  fs.copyFileSync(path.join(src, 'src', 'core', 'layouts', 'default.ascx'), path.join(src, 'src', 'core', 'layouts', 'custom-home.ascx'));
  const res = bond(['build'], { src, publish: tmp('pub') });
  assert.equal(res.status, 1);
  assert.match(res.out, /BOND381/);
});

test('Cleanup is never generated for client paths, even if an old snapshot lists them', () => {
  const src = sourceCopy();
  const pub = tmp('pub');
  fs.mkdirSync(path.join(src, 'releases'), { recursive: true });
  fs.writeFileSync(path.join(src, 'releases', '00.09.00.files.json'), JSON.stringify({ version: '00.09.00', skin: ['custom/styles/custom.css', 'custom-old.ascx', 'resources/js/old.js'], container: [] }));
  const res = bond(['build'], { src, publish: pub });
  assert.equal(res.status, 0, res.out);
  const bm = JSON.parse(fs.readFileSync(path.join(skinOut(pub), '..', '..', '..', 'reports', 'build-manifest.json'), 'utf8'));
  assert.deepEqual(bm.cleanup.skin, ['resources/js/old.js']);
});
