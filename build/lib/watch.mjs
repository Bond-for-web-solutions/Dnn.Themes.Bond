// Watch mode: rebuild (development) when the framework sources change.
import fs from 'node:fs';
import path from 'node:path';
import { build } from './build.mjs';
import { repoRoot, rel, printOutcome } from './util.mjs';

// Markers for the VS Code background problem matcher (.vscode/tasks.json).
export const WATCH_BEGIN = 'bond: watch build started';
export const WATCH_END = 'bond: watch build finished';
const WATCHED = ['src', 'bond.config.json'];

export async function watch({ mode = 'development' } = {}) {
  let timer = null; let running = false; let queued = false;
  const run = async () => {
    if (running) { queued = true; return; }
    running = true;
    console.log(WATCH_BEGIN);
    try {
      const res = await build({ mode });
      printOutcome('rebuild (still watching)', res.ok ? 0 : 1);
    } catch (e) {
      console.error(`bond: error ${e.code || 'BOND001'}: ${e.message}`);
    } finally {
      console.log(WATCH_END);
      running = false;
      if (queued) { queued = false; run(); }
    }
  };
  await run();
  for (const entry of WATCHED) {
    const target = path.join(repoRoot, entry);
    if (!fs.existsSync(target)) continue;
    fs.watch(target, { recursive: fs.statSync(target).isDirectory() }, (_event, file) => {
      const f = String(file || '').replace(/\\/g, '/');
      if (f.split('/').some((s) => s.startsWith('.') || s === 'node_modules')) return;
      clearTimeout(timer);
      timer = setTimeout(() => { console.log(`bond: change in ${rel(path.join(target, f))}`); run(); }, 150);
    });
  }
  console.log(`bond: watching ${WATCHED.join(', ')} (Ctrl+C to stop)`);
  return new Promise(() => {});
}
