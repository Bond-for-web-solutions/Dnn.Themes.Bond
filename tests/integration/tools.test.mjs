// Developer tools: brand tokens, component scaffolding (adding and removing
// components end-to-end), the C# compile check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { brandCss, contrast, parseHex } from '../../build/lib/brand.mjs';
import { ascxToCSharp } from '../../build/lib/csharp.mjs';
import { bond, tmp, sourceCopy, skinOut, repoRoot } from './helpers.mjs';

test('brand: tokens with -rgb twins, readable on-colours, WCAG contrast report', () => {
  const { css, checks } = brandCss({ primary: '#1f5f8b', secondary: '#ffd23f', font: 'Inter', radius: '.75rem' });
  assert.match(css, /--bond-color-primary: #1f5f8b;/);
  assert.match(css, /--bond-color-primary-rgb: 31, 95, 139;/);
  assert.match(css, /--bond-color-on-primary: #ffffff;/);
  assert.match(css, /--bond-color-on-secondary: #383e42;/, 'dark text on a light yellow');
  assert.match(css, /--bond-color-hover-mix: #000;/, 'white button text: hover darkens');
  assert.match(css, /--bond-color-primary-strong: #1f5f8b;/, 'a dark brand colour is its own text shade');
  assert.match(css, /--bond-font-weight-body: 400;/, 'client fonts get a regular body weight');
  assert.match(css, /--bond-font-body: "Inter", system-ui/);
  assert.ok(checks.every((c) => c.pass), JSON.stringify(checks));
});

test('brand: a light brand colour gets an accessible text shade (like koraal -> koraal-diep)', () => {
  const { css } = brandCss({ primary: '#ffb3c7', background: '#ffffff' });
  assert.match(css, /--bond-color-on-primary: #383e42;/);
  assert.match(css, /--bond-color-hover-mix: #fff;/, 'dark button text: hover lightens');
  const strong = /--bond-color-primary-strong: (#[0-9a-f]{6})/.exec(css)[1];
  assert.notEqual(strong, '#ffb3c7');
  assert.ok(contrast(parseHex(strong), [255, 255, 255]) >= 4.5);
});

test('brand: rejects invalid input', () => {
  assert.throws(() => brandCss({ primary: 'red' }), /hex colour/);
  assert.throws(() => brandCss({ primary: '#123456', radius: 'big' }), /radius/);
});

test('adding a component (new header variant) and removing one, end to end', () => {
  const src = sourceCopy();
  let res = bond(['new-component', 'headers/split', '--slot', 'header'], { src });
  assert.equal(res.status, 0, res.out);
  for (const f of ['component.json', '_split.scss', 'split.js', 'header.ascx']) assert.ok(fs.existsSync(path.join(src, 'src', 'components', 'headers', 'split', f)), f);
  // a developer fills in the component and selects it
  fs.writeFileSync(path.join(src, 'src', 'components', 'headers', 'split', '_split.scss'), '.bond-split {\n  padding-block: var(--bond-space-4);\n}\n');
  fs.writeFileSync(path.join(src, 'src', 'config', 'theme.json'), fs.readFileSync(path.join(src, 'src', 'config', 'theme.json'), 'utf8').replace('"header": "classic"', '"header": "split"'));
  const publish = tmp('pub');
  res = bond(['build'], { src, publish });
  assert.equal(res.status, 0, res.out);
  assert.ok(fs.existsSync(path.join(skinOut(publish), 'components', 'headers', 'split', 'header.ascx')));
  assert.match(fs.readFileSync(path.join(skinOut(publish), 'skin.css'), 'utf8'), /\.bond-split\{/);
  const cat = JSON.parse(fs.readFileSync(path.join(skinOut(publish), 'components', 'catalog.json'), 'utf8'));
  assert.ok(cat.slots.header.variants.split);

  // removing a variant that the configuration still selects must fail loudly
  fs.rmSync(path.join(src, 'src', 'components', 'headers', 'split'), { recursive: true });
  res = bond(['build'], { src, publish: tmp('pub') });
  assert.equal(res.status, 1);
  assert.match(res.out, /BOND328/);
  // ...and succeeds once the configuration no longer uses it
  fs.writeFileSync(path.join(src, 'src', 'config', 'theme.json'), fs.readFileSync(path.join(src, 'src', 'config', 'theme.json'), 'utf8').replace('"header": "split"', '"header": "classic"'));
  assert.equal(bond(['build'], { src, publish: tmp('pub') }).status, 0);
});

test('new-component: library component and argument checks', () => {
  const src = sourceCopy();
  assert.equal(bond(['new-component', 'ui/quote'], { src }).status, 0);
  assert.ok(fs.existsSync(path.join(src, 'src', 'components', 'ui', 'quote', 'quote.js')));
  assert.match(bond(['new-component', 'Bad Name'], { src }).out, /BOND040/);
  assert.match(bond(['new-component', 'ui/quote'], { src }).out, /BOND041/);
  assert.match(bond(['new-component', 'ui/topbar', '--slot', 'header'], { src }).out, /BOND043/);
});

test('C# generator: base class, imports, control fields, line mapping', () => {
  const cs = ascxToCSharp('C:/x/Slot.ascx', '<%@ Control Language="C#" Inherits="System.Web.UI.UserControl" %>\n<%@ Import Namespace="System.IO" %>\n<asp:PlaceHolder runat="server" ID="Holder" />\n<script runat="server">\n  protected void X() { Holder.Visible = File.Exists("a"); }\n</script>\n', 1);
  assert.match(cs, /class Ascx1_Slot : global::System\.Web\.UI\.UserControl/);
  assert.match(cs, /using System\.IO;/);
  assert.match(cs, /protected global::System\.Web\.UI\.WebControls\.PlaceHolder Holder;/);
  assert.match(cs, /#line 4 "C:\/x\/Slot\.ascx"/);
  assert.equal(ascxToCSharp('x.ascx', '<div></div>', 2), null);
});

const hasDotnet = spawnSync('dotnet', ['--version'], { encoding: 'utf8' }).status === 0;
test('C# compile check: controls compile against DNN 10.0 and 10.4 (C# 5)', { skip: !hasDotnet && 'no .NET SDK on this machine (CI runs it)', timeout: 600_000 }, () => {
  const res = spawnSync(process.execPath, [path.join(repoRoot, 'build', 'bin', 'bond.mjs'), 'check-csharp'], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(res.status, 0, `${res.stdout}${res.stderr}`);
});
