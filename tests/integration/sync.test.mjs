// Drift checks: things that are duplicated on purpose must stay in sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import stylelint from 'stylelint';
import { repoRoot } from './helpers.mjs';

const read = (...p) => fs.readFileSync(path.join(repoRoot, ...p), 'utf8');
const classes = (html) => new Set([...html.matchAll(/class="([^"@]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => c.startsWith('bond-')));

test('menu fixtures use exactly the classes the Razor templates render', () => {
  for (const [fixture, template] of [['main', 'main/MainMenu.cshtml'], ['mobile', 'mobile/MobileMenu.cshtml'], ['sub', 'sub/SubMenu.cshtml'], ['footer', 'footer/FooterMenu.cshtml']]) {
    const cshtml = read('src', 'core', 'menus', ...template.split('/'));
    const fromTemplate = new Set([...cshtml.matchAll(/\b(bond-[a-z0-9_-]+(?:@level)?)/g)].map((m) => m[1]));
    for (const c of classes(read('tests', 'fixtures', 'menus', `${fixture}.html`))) assert.ok(fromTemplate.has(c.replace(/level-\d+$/, 'level-@level')), `${fixture}.html uses .${c}, which ${template} never renders`);
  }
});

test('the browser-test renderer resolves slots in the same order as controls/Slot.ascx', () => {
  const cs = read('src', 'core', 'controls', 'Slot.ascx');
  const order = [...cs.matchAll(/root \+ "(custom\/components\/|components\/)" \+ this\.(Name|Folder)/g)].map((m) => `${m[1]}${m[2]}`);
  assert.deepEqual(order, ['custom/components/Name', 'custom/components/Folder', 'components/Folder', 'components/Folder']);
  const js = read('tests', 'support', 'render.mjs');
  const jsOrder = [...js.matchAll(/candidates\.push\(path\.join\((customDir|skinDir), 'components', (`\$\{name\}\.ascx`|folder)/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(jsOrder, ['customDir:`${name}.ascx`', 'customDir:folder', 'skinDir:folder']);
});

test('Slot.ascx and Theme.ascx read configuration identically', () => {
  // Everything after the "// ---- configuration (same reader as X.ascx) ----" line.
  const grab = (f) => /\/\/ ---- configuration[^\n]*\n([\s\S]*?)<\/script>/.exec(read('src', 'core', 'controls', f))[1];
  assert.equal(grab('Slot.ascx'), grab('Theme.ascx'));
});

test('VS Code tasks only call existing CLI commands and package.json scripts', () => {
  const tasks = JSON.parse(read('.vscode', 'tasks.json').replace(/^\s*\/\/.*$/gm, ''));
  const scripts = JSON.parse(read('package.json')).scripts;
  const commands = new Set(['build', 'watch', 'validate', 'check-csharp', 'brand', 'new-component', 'thumbnails', 'snapshot', 'clean', 'menu', 'install', 'script']);
  for (const t of tasks.tasks) {
    const args = t.args || [];
    if (!args[0]?.includes('bond.mjs')) continue;
    assert.ok(commands.has(args[1]), `${t.label}: unknown command ${args[1]}`);
    if (args[1] === 'script') assert.ok(scripts[args[2]], `${t.label}: no package.json script ${args[2]}`);
  }
});

test('Stylelint guard rails reject the patterns that break the framework', async () => {
  const lint = (code, codeFilename) => stylelint.lint({ code, codeFilename, configFile: path.join(repoRoot, 'stylelint.config.mjs') });
  const component = path.join(repoRoot, 'src', 'components', 'zz', '_x.scss');
  const rules = async (code, file = component) => (await lint(code, file)).results[0].warnings.map((w) => w.rule);
  assert.ok((await rules('.btn-primary { color: red; }')).includes('bond/no-bootstrap-restyle'));
  assert.ok((await rules('p { margin: 0; }')).includes('bond/selector-scope'));
  assert.ok((await rules('.bond-Card { color: red; }')).includes('bond/bem'));
  assert.ok((await rules('.bond-a { color: red !important; }')).includes('declaration-no-important'));
  assert.ok((await rules('#x .bond-a { color: red; }')).includes('selector-max-id'));
  assert.ok((await rules('@layer x { .bond-a { color: red; } }')).includes('at-rule-disallowed-list'));
  assert.ok((await rules('.bond-a { margin-top: 1rem; }')).includes('property-disallowed-list'));
  assert.ok((await rules('.bond-a { padding-inline: 1rem; }')).includes('property-disallowed-list'));
  assert.ok((await rules('.bond-a { margin: 1rem 0; }')).includes('declaration-property-value-allowed-list'));
  assert.deepEqual(await rules('.bond-a { display: flex; gap: var(--bond-space-2); padding: var(--bond-space-3) 0; margin: 0; }'), []);
  const custom = path.join(repoRoot, 'src', 'custom', 'styles', 'x.css');
  assert.ok((await rules('.bond-header { color: red; }', custom)).includes('bond/custom-layer'));
  assert.deepEqual(await rules(':root { --bond-color-primary: #000; }\n.acme-x { color: var(--bond-color-primary); }\n', custom), []);
  assert.deepEqual(await rules('.bond-a__b--c { color: var(--bond-color-text); }'), []);
});

test('every BOND code used by the build is documented', () => {
  const docs = read('docs', 'build-system.md');
  const codes = new Set();
  for (const f of fs.readdirSync(path.join(repoRoot, 'build', 'lib'))) for (const m of read('build', 'lib', f).matchAll(/'(BOND\d{3})'/g)) codes.add(m[1]);
  const missing = [...codes].filter((c) => !docs.includes(c)).sort();
  assert.deepEqual(missing, []);
});
