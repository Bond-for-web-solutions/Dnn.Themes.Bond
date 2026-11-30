#!/usr/bin/env node
// bond - Bond Theme build CLI. Used identically by the terminal, VS Code tasks
// (.vscode/tasks.json) and GitHub Actions. Run `bond help` for usage.
import { parseArgs } from 'node:util';
import { BondError, paint, printOutcome } from '../lib/util.mjs';

const HELP = `bond <command> [options]

  build                 Build the Bond Theme package -> publish/
                          --mode production (default) | development
                          --package   also create the install ZIP in development mode
  watch                 Rebuild (development) on every change
  validate              Re-verify publish/ (files, ZIP, checksums) without rebuilding
  check-csharp          Compile the server code in .ascx files against DNN 10.0 and 10.4
  brand                 Client brand tokens + WCAG contrast check:
                          --primary "#hex" [--secondary "#hex"] [--font "Name"]
                          [--heading-font "Name"] [--radius .5rem] [--out file]
  new-component <id>    Scaffold src/components/<category>/<name> [--slot header|footer|...] [--no-script]
  thumbnails            Draw the layout/container preview images for DNN's pickers
  snapshot              Record this release's file list (DNN Cleanup on the next upgrade)
  clean                 Delete publish/{theme,packages,reports} (generated output only)
  menu                  Pick a command from a list (arrow keys + Enter)
  install               pnpm install --frozen-lockfile via corepack (VS Code task)
  script <name>         Run a package.json script (used by VS Code tasks)
`;

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: 'string' }, package: { type: 'boolean' },
    primary: { type: 'string' }, secondary: { type: 'string' }, font: { type: 'string' }, 'heading-font': { type: 'string' },
    radius: { type: 'string' }, background: { type: 'string' }, out: { type: 'string' },
    slot: { type: 'string' }, 'no-script': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [cmd, ...args] = positionals;

async function main() {
  if (!cmd || o.help || cmd === 'help') { console.log(HELP); return 0; }
  switch (cmd) {
    case 'build': {
      const mode = o.mode || 'production';
      if (!['production', 'development'].includes(mode)) throw new BondError('--mode must be production or development', 'BOND002');
      const { build } = await import('../lib/build.mjs');
      const res = await build({ mode, package: o.package });
      return res.ok ? 0 : 1;
    }
    case 'watch': {
      const { watch } = await import('../lib/watch.mjs');
      await watch();
      return 0;
    }
    case 'validate': return (await import('../lib/ops.mjs')).validatePublished().ok ? 0 : 1;
    case 'clean': (await import('../lib/ops.mjs')).clean(); return 0;
    case 'thumbnails': return (await (await import('../lib/thumbnails.mjs')).thumbnails()) ? 0 : 1;
    case 'snapshot': (await import('../lib/ops.mjs')).snapshot(); return 0;
    case 'check-csharp': return (await import('../lib/csharp.mjs')).checkCSharp().ok ? 0 : 1;
    case 'brand': {
      const { brand } = await import('../lib/brand.mjs');
      return brand({ primary: o.primary, secondary: o.secondary, font: o.font, headingFont: o['heading-font'], radius: o.radius, background: o.background, out: o.out }) ? 0 : 1;
    }
    case 'new-component': {
      const { newComponent } = await import('../lib/new-component.mjs');
      newComponent(args[0], { slot: o.slot, script: !o['no-script'] });
      return 0;
    }
    case 'menu': return (await import('../lib/menu.mjs')).menu();
    case 'install': {
      const { spawnSync } = await import('node:child_process');
      const { repoRoot } = await import('../lib/util.mjs');
      return spawnSync('corepack', ['pnpm', 'install', '--frozen-lockfile'], { cwd: repoRoot, stdio: 'inherit', shell: process.platform === 'win32' }).status ?? 1;
    }
    case 'script': {
      if (args.length !== 1) throw new BondError('script takes exactly one package.json script name', 'BOND002');
      return (await import('../lib/menu.mjs')).runScript(args[0]);
    }
    default:
      throw new BondError(`Unknown command "${cmd}". Run "bond help".`, 'BOND002');
  }
}

function printError(err) {
  if (err instanceof BondError) {
    const where = err.loc?.file ? `${err.loc.file}(${err.loc.line || 1},${err.loc.column || 1})` : 'bond';
    console.error(paint.red(`${where}: error ${err.code}: ${err.message}`, process.stderr));
  } else {
    console.error(err);
  }
}

// Every finished command ends with a green "Done" (or red "Failed") line,
// except help, menu (the command it runs reports) and watch (never finishes).
function finish(code) {
  process.exitCode = code;
  if (!cmd || o.help || cmd === 'help' || ['menu', 'watch'].includes(cmd)) return;
  printOutcome(cmd === 'script' && args[0] ? args[0] : `bond ${process.argv.slice(2).join(' ')}`, code);
}

main().then(finish, (err) => { printError(err); finish(1); });
