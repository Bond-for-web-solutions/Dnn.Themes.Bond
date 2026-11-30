// `bond menu`: pick a command with the arrow keys. Every entry runs the same
// command as package.json / the CLI / VS Code tasks - nothing menu-specific.
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { repoRoot, readJson, BondError, printOutcome } from './util.mjs';

const CLI = fileURLToPath(new URL('../bin/bond.mjs', import.meta.url));

// run() returns { cli: [...] } (bond CLI args) or { script: 'name' } (package.json script).
export const ACTIONS = [
  { id: 'build', label: 'Build (production)', hint: 'compile, validate, package -> publish/', run: () => ({ cli: ['build', '--mode', 'production'] }) },
  { id: 'build-dev', label: 'Build (development)', hint: 'readable CSS/JS + source maps, no ZIP', run: () => ({ cli: ['build', '--mode', 'development'] }) },
  { id: 'watch', label: 'Watch', hint: 'rebuild on every change (Ctrl+C to stop)', run: () => ({ cli: ['watch'] }) },
  { id: 'validate', label: 'Validate package', hint: 're-verify publish/ (files, ZIP, checksums)', run: () => ({ cli: ['validate'] }) },
  { id: 'check-csharp', label: 'Compile-check server code', hint: 'controls/*.ascx against DNN 10.0 + 10.4 (needs .NET SDK)', run: () => ({ cli: ['check-csharp'] }) },
  { id: 'lint', label: 'Lint (CSS + JS)', hint: 'Stylelint + ESLint', run: () => ({ script: 'lint' }) },
  { id: 'test', label: 'Integration tests', hint: 'build, package, upgrade-safety, rules', run: () => ({ script: 'test' }) },
  { id: 'test-browser', label: 'Browser tests', hint: 'Playwright: responsive, a11y, behaviour, CWV, SEO', run: () => ({ script: 'test:browser' }) },
  { id: 'new-component', label: 'New component', hint: 'scaffold src/components/<category>/<name>', create: true },
  { id: 'thumbnails', label: 'Draw preview images', hint: 'layout/container pictures for the DNN pickers (after adding one)', run: () => ({ cli: ['thumbnails'] }) },
  { id: 'brand', label: 'Brand tokens for a client', hint: 'colours -> custom.css token block + contrast check', brand: true },
  { id: 'snapshot', label: 'Record release snapshot', hint: 'file list for DNN Cleanup on the next upgrade', run: () => ({ cli: ['snapshot'] }) },
  { id: 'clean', label: 'Clean publish output', hint: 'delete the publish/ output', run: () => ({ cli: ['clean'] }) },
];

const interactive = () => process.stdin.isTTY && process.stdout.isTTY;

async function select(title, items) {
  if (!interactive()) return selectByNumber(title, items);
  closeReader();
  return new Promise((resolve, reject) => {
    let i = 0;
    const out = process.stdout;
    const draw = (first) => {
      if (!first) out.write(`\x1b[${items.length}A`);
      for (let k = 0; k < items.length; k++) {
        const it = items[k];
        const line = k === i ? `\x1b[36m❯ ${it.label}\x1b[0m${it.hint ? `  \x1b[2m${it.hint}\x1b[0m` : ''}` : `  ${it.label}`;
        out.write(`\x1b[2K${line}\n`);
      }
    };
    out.write(`${title} \x1b[2m(↑/↓ then Enter, Esc to cancel)\x1b[0m\n\x1b[?25l`);
    draw(true);
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const done = (fn) => {
      process.stdin.off('keypress', onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      out.write('\x1b[?25h');
      fn();
    };
    const onKey = (_s, key = {}) => {
      if (key.name === 'up' || key.name === 'k') { i = (i - 1 + items.length) % items.length; draw(); }
      else if (key.name === 'down' || key.name === 'j') { i = (i + 1) % items.length; draw(); }
      else if (key.name === 'return' || key.name === 'enter') done(() => resolve(items[i]));
      else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) done(() => reject(new BondError('Cancelled.', 'BOND003')));
    };
    process.stdin.on('keypress', onKey);
  });
}

async function selectByNumber(title, items) {
  console.log(title);
  items.forEach((it, k) => console.log(`  ${k + 1}) ${it.label}${it.hint ? `  - ${it.hint}` : ''}`));
  const answer = (await ask('Choose: ')).trim();
  const hit = /^\d+$/.test(answer) ? items[Number(answer) - 1] : items.find((it) => it.id === answer || it.label.toLowerCase() === answer.toLowerCase());
  if (!hit) throw new BondError(`"${answer}" is not one of the options.`, 'BOND002');
  return hit;
}

// One line reader for the whole menu (piped answers are queued, never lost).
let rl = null; const lines = []; const waiting = []; let ended = false;
async function ask(question, fallback = '') {
  if (!rl) {
    rl = readline.createInterface({ input: process.stdin, terminal: false });
    rl.on('line', (l) => (waiting.length ? waiting.shift()(l) : lines.push(l)));
    rl.on('close', () => { ended = true; while (waiting.length) waiting.shift()(null); });
  }
  process.stdout.write(question);
  const line = lines.length ? lines.shift() : ended ? null : await new Promise((r) => waiting.push(r));
  if (line === null) throw new BondError('No input (stdin closed).', 'BOND003');
  if (!process.stdin.isTTY) process.stdout.write(`${line}\n`);
  return line.trim() || fallback;
}
function closeReader() { if (rl) { rl.close(); rl = null; } }

function runCli(args) {
  closeReader();
  console.log(`\n> bond ${args.join(' ')}\n`);
  return spawnSync(process.execPath, [CLI, ...args], { cwd: repoRoot, stdio: 'inherit' }).status ?? 1;
}

export function runScript(name) {
  closeReader();
  const script = readJson(path.join(repoRoot, 'package.json')).scripts[name];
  if (!script) throw new BondError(`No package.json script "${name}".`, 'BOND002');
  console.log(`\n> ${script}\n`);
  const bin = path.join(repoRoot, 'node_modules', '.bin');
  const PATH = `${bin}${path.delimiter}${process.env.PATH || process.env.Path || ''}`;
  return spawnSync(script, { cwd: repoRoot, stdio: 'inherit', shell: true, env: { ...process.env, PATH, Path: PATH } }).status ?? 1;
}

export async function menu() {
  try {
    const action = await select('What do you want to run?', ACTIONS);
    if (action.create) {
      const id = await ask('Component id (category/name, e.g. ui/quote or headers/split): ');
      const slot = await ask('Slot it fills (header, footer, ... or empty for a library component): ');
      return runCli(['new-component', id, ...(slot ? ['--slot', slot] : [])]);
    }
    if (action.brand) {
      const primary = await ask('Primary colour (hex): ');
      const secondary = await ask('Secondary colour (hex, optional): ');
      const font = await ask('Body font family (optional): ');
      return runCli(['brand', '--primary', primary, ...(secondary ? ['--secondary', secondary] : []), ...(font ? ['--font', font] : [])]);
    }
    const step = action.run();
    if (!step.script) return runCli(step.cli);
    const code = runScript(step.script);
    printOutcome(step.script, code);
    return code;
  } finally {
    closeReader();
  }
}
