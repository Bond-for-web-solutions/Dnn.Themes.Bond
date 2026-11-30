// Helpers for the integration tests: isolated source copies and publish
// folders in the OS temp dir, a CLI runner, and a DNN package installer
// simulator that applies manifest.dnn the way DNN's installers do.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readZip } from '../../build/lib/zip.mjs';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CLI = path.join(repoRoot, 'build', 'bin', 'bond.mjs');
const SOURCES = ['src', 'bond.config.json'];

export function tmp(prefix) {
  return fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), `bond-test-${prefix}-`));
}

/** A copy of the framework sources that a test may modify. */
export function sourceCopy() {
  const dir = tmp('src');
  for (const s of SOURCES) fs.cpSync(path.join(repoRoot, s), path.join(dir, s), { recursive: true });
  return dir;
}

/** Run the bond CLI. */
export function bond(args, { src, publish, env = {} } = {}) {
  const res = spawnSync(process.execPath, [CLI, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1', ...(src ? { BOND_SOURCE_ROOT: src } : {}), ...(publish ? { BOND_PUBLISH_ROOT: publish } : {}), ...env },
  });
  return { status: res.status, out: `${res.stdout}${res.stderr}` };
}

export const out = (publish) => publish;
export const skinOut = (publish) => path.join(out(publish), 'theme', 'Skins', 'Bond.Theme');
export function packageFile(publish) {
  const dir = path.join(out(publish), 'packages');
  return path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith('.zip')));
}

/** Minimal DNN site layout (what the installer simulator expects). */
export function fakeSite() {
  const site = tmp('site');
  fs.writeFileSync(path.join(site, 'web.config'), '<configuration />');
  fs.mkdirSync(path.join(site, 'bin'));
  fs.writeFileSync(path.join(site, 'bin', 'DotNetNuke.dll'), '');
  fs.mkdirSync(path.join(site, 'Portals', '_default', 'Skins'), { recursive: true });
  fs.mkdirSync(path.join(site, 'Portals', '_default', 'Containers'), { recursive: true });
  return site;
}

const tag = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1].trim());

/**
 * Apply an install/upgrade package like DNN: per package, run Cleanup
 * components (delete listed files), copy skin/container files from the ZIP
 * root, extract ResourceFile ZIPs. Returns { deleted, written }.
 */
export function installPackage(zipFile, site) {
  const entries = new Map(readZip(fs.readFileSync(zipFile)).map((e) => [e.name, e.data]));
  const manifest = entries.get('manifest.dnn').toString('utf8');
  const result = { deleted: [], written: [] };
  const write = (base, name, data) => {
    const target = path.join(site, base.replace(/\\/g, '/'), name.replace(/\\/g, '/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    result.written.push(path.relative(site, target).split(path.sep).join('/'));
  };
  for (const pkg of manifest.split(/<package\b/).slice(1)) {
    for (const comp of pkg.split(/<component\b/).slice(1)) {
      const type = /type="([^"]+)"/.exec(comp)[1];
      const base = tag(comp, 'basePath')[0];
      if (type === 'Cleanup') {
        for (const f of comp.matchAll(/<file>\s*<path>([^<]*)<\/path>\s*<name>([^<]+)<\/name>\s*<\/file>/g)) {
          const victim = path.join(site, base.replace(/\\/g, '/'), f[1].replace(/\\/g, '/'), f[2]);
          if (fs.existsSync(victim)) { fs.rmSync(victim); result.deleted.push(path.relative(site, victim).split(path.sep).join('/')); }
        }
      } else if (type === 'Skin' || type === 'Container') {
        for (const n of tag(comp, 'name')) write(base, n, entries.get(n));
      } else if (type === 'ResourceFile') {
        for (const n of tag(comp, 'name')) for (const e of readZip(entries.get(n))) write(base, e.name, e.data);
      }
    }
  }
  return result;
}

/** All files below dir (posix, relative) -> content hash, for "nothing changed" assertions. */
export function snapshotDir(dir) {
  const outMap = {};
  if (!fs.existsSync(dir)) return outMap;
  for (const ent of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!ent.isFile()) continue;
    const abs = path.join(ent.parentPath || ent.path, ent.name);
    outMap[path.relative(dir, abs).split(path.sep).join('/')] = fs.readFileSync(abs).toString('base64');
  }
  return outMap;
}
