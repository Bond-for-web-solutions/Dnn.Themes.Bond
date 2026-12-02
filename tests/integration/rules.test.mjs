// Guard rails: every rule that keeps the framework from being broken must
// fail the build with its code. Each case breaks a copy of the sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bond, tmp, sourceCopy } from './helpers.mjs';

function breakAndBuild(mutate) {
  const src = sourceCopy();
  mutate(src, (rel, fn) => {
    const p = path.join(src, ...rel.split('/'));
    fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  });
  return bond(['build'], { src, publish: tmp('pub') });
}

const CASES = [
  ['BOND024', 'no release notes for the version', (src, edit) => edit('bond.config.json', (s) => s.replace(/"version": "[^"]+"/, '"version": "99.0.0"'))],
  ['BOND310', 'inline code block in a layout', (src, edit) => edit('src/core/layouts/default.ascx', (s) => s.replace('<main', '<%= DateTime.Now %>\n<main'))],
  ['BOND309', 'server code outside controls/', (src, edit) => edit('src/components/footers/simple/footer.ascx', (s) => `${s}\n<script runat="server">protected void X() {}</script>\n`)],
  ['BOND325', 'pane inside a runat=server element (DNN never finds it)', (src, edit) => edit('src/core/layouts/default.ascx', (s) => s.replace('<main id="bond-main" class="bond-main" tabindex="-1">', '<main id="bond-main" class="bond-main" tabindex="-1" runat="server">'))],
  ['BOND326', 'pane inside a component', (src, edit) => edit('src/components/footers/simple/footer.ascx', (s) => `${s}\n<div id="FooterExtraPane" runat="server"></div>\n`)],
  ['BOND313', 'layout without ContentPane', (src, edit) => edit('src/core/layouts/auth.ascx', (s) => s.replace('id="ContentPane"', 'id="MainPane"'))],
  ['BOND323', 'pane defaults to a container the package does not ship', (src, edit) => edit('src/core/layouts/default.ascx', (s) => s.replace('containersrc="None.ascx"', 'containersrc="Standard.ascx"'))],
  ['BOND329', 'unknown skin object property (DNN parser error)', (src, edit) => edit('src/components/navigation/breadcrumb/default/breadcrumb.ascx', (s) => s.replace('CleanerMarkup="true"', 'CleanerMarkup="true" ShowHome="true"'))],
  ['BOND315', 'unregistered tag', (src, edit) => edit('src/components/footers/simple/footer.ascx', (s) => s.replace(/<%@ Register TagPrefix="dnn" TagName="TERMS" Src="~\/Admin\/Skins\/Terms\.ascx" %>\r?\n/, ''))],
  ['BOND319', 'menu style without menudef.xml', (src, edit) => edit('src/components/footers/columns/footer.ascx', (s) => s.replace('MenuStyle="menus/footer"', 'MenuStyle="menus/bottom"'))],
  ['BOND327', 'slot default variant that does not exist', (src, edit) => edit('src/core/layouts/default.ascx', (s) => s.replace('Folder="headers" Variant="classic"', 'Folder="headers" Variant="fancy"'))],
  ['BOND328', 'config selects a variant that does not exist', (src, edit) => edit('src/config/theme.json', (s) => s.replace('"header": "classic"', '"header": "fancy"'))],
  ['BOND328', 'config with an unknown setting', (src, edit) => edit('src/config/theme.json', (s) => s.replace('"stickyHeader": true', '"stickyHeader": true,\n  "stickyFooter": true'))],
  ['BOND335', 'text key missing from Bond.resx', (src, edit) => edit('src/components/ui/back-to-top/default/back-to-top.ascx', (s) => s.replace('Key="BackToTop"', 'Key="Back.To.Top"'))],
  ['BOND335', 'page-name text with a Key as well', (src, edit) => edit('src/core/layouts/auth.ascx', (s) => s.replace('Source="Page"', 'Source="Page" Key="Nav.Main"'))],
  ['BOND305', 'Register Src that resolves to nothing', (src, edit) => edit('src/components/headers/minimal/header.ascx', (s) => s.replace('Src="../../../controls/Text.ascx"', 'Src="../../controls/Text.ascx"'))],
  ['BOND305', 'Register Src in an include resolves from the include, not the layout (DNN 10.4 503)', (src, edit) => edit('src/core/partials/_registers.ascx', (s) => s.replace('Src="../controls/Theme.ascx"', 'Src="controls/Theme.ascx"'))],
  ['BOND331', 'inline <script> (CSP)', (src, edit) => edit('src/components/footers/simple/footer.ascx', (s) => `${s}\n<script>alert(1)</script>\n`)],
  ['BOND330', 'inline event handler (CSP)', (src, edit) => edit('src/components/ui/back-to-top/default/back-to-top.ascx', (s) => s.replace('data-bond-back-to-top>', 'data-bond-back-to-top onclick="x()">'))],
  ['BOND404', 'component requires an unknown component', (src, edit) => edit('src/components/footers/simple/component.json', (s) => s.replace('"footers/base"', '"footers/missing"'))],
  ['BOND407', 'slot component without its .ascx', (src) => fs.rmSync(path.join(src, 'src', 'components', 'footers', 'simple', 'footer.ascx'))],
  ['BOND409', '.ascx in components/ without component.json', (src) => { fs.mkdirSync(path.join(src, 'src', 'components', 'ui', 'stray')); fs.writeFileSync(path.join(src, 'src', 'components', 'ui', 'stray', 'x.ascx'), '<%@ Control Language="C#" Inherits="System.Web.UI.UserControl" %>'); }],
  ['BOND364', 'url() in CSS to a missing file', (src, edit) => edit('src/components/hero/_hero.scss', (s) => `${s}\n.bond-hero--pattern {\n  background-image: url("assets/images/missing.png");\n}\n`)],
  ['BOND110', 'Sass syntax error', (src, edit) => edit('src/components/hero/_hero.scss', (s) => `${s}\n.bond-hero--broken {\n`)],
  ['BOND130', 'JavaScript syntax error', (src, edit) => edit('src/components/ui/alerts/alerts.js', (s) => `${s}\nfunction (\n`)],
  ['BOND361', 'server-executable file type in the package', (src) => fs.writeFileSync(path.join(src, 'src', 'assets', 'shell.aspx'), '<%@ Page %>')],
  ['BOND360', 'secret in a shipped file', (src) => fs.writeFileSync(path.join(src, 'src', 'assets', 'notes.txt'), 'key: -----BEGIN RSA PRIVATE KEY-----')],
  ['BOND371', 'size budget exceeded', (src, edit) => edit('bond.config.json', (s) => s.replace('"resources/js/theme.js": { "brotli": 4900 }', '"resources/js/theme.js": { "brotli": 500 }'))],
  ['BOND204', 'layout without a preview image for the DNN picker', (src) => fs.rmSync(path.join(src, 'src', 'core', 'previews', 'layouts', 'thumbnail_sidebar.png'))],
  ['BOND500', 'layout and container with the same name', (src) => {
    const core = path.join(src, 'src', 'core');
    fs.copyFileSync(path.join(core, 'containers', 'None.ascx'), path.join(core, 'containers', 'Default.ascx'));
    for (const p of ['', 'thumbnail_']) fs.copyFileSync(path.join(core, 'previews', 'containers', `${p}None.png`), path.join(core, 'previews', 'containers', `${p}Default.png`));
  }],
];

for (const [code, what, mutate] of CASES) {
  test(`${code}: ${what}`, () => {
    const res = breakAndBuild(mutate);
    assert.equal(res.status, 1, `build should fail\n${res.out}`);
    assert.match(res.out, new RegExp(`${code}\\b`), res.out);
  });
}

test('a failed build leaves the previous good output untouched', () => {
  const src = sourceCopy();
  const publish = tmp('pub');
  assert.equal(bond(['build'], { src, publish }).status, 0);
  const pkgDir = path.join(publish, 'packages');
  const before = fs.readdirSync(pkgDir);
  fs.appendFileSync(path.join(src, 'src', 'core', 'layouts', 'default.ascx'), '<%= 1 %>');
  const res = bond(['build'], { src, publish });
  assert.equal(res.status, 1);
  assert.deepEqual(fs.readdirSync(pkgDir), before);
  assert.ok(fs.existsSync(path.join(publish, 'reports', 'last-failure.json')));
  assert.match(bond(['validate'], { src, publish }).out, /BOND601/);
});
