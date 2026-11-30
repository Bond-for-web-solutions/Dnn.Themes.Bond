// clean / validate (re-verify published output) / snapshot.
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, publishRoot, Diagnostics, paint, BondError, listFiles, sha256, readJson, writeJson, rmrf, rel, toPosix } from './util.mjs';
import { loadProject, dirs } from './project.mjs';
import { outPaths, verifyPackage, OUT_DIRS } from './build.mjs';
import { readZip } from './zip.mjs';

// ---------------------------------------------------------------------------
// clean
// ---------------------------------------------------------------------------
export function clean() {
  const p = outPaths();
  for (const dir of [...OUT_DIRS.map((n) => p[n]), path.join(publishRoot, '.staging')]) {
    if (!fs.existsSync(dir)) continue;
    rmrf(dir, publishRoot); // asserts dir is strictly inside publish/
    console.log(`bond: removed ${rel(dir)}`);
  }
  return true;
}

// ---------------------------------------------------------------------------
// validate: re-verify publish/ without rebuilding
// ---------------------------------------------------------------------------
export function validatePublished() {
  const diag = new Diagnostics();
  const project = loadProject();
  const p = outPaths();
  const loc = { file: project.configFile };
  const bm = path.join(p.reports, 'build-manifest.json');
  if (!fs.existsSync(bm)) { diag.error('BOND600', 'No build output; run "bond build" first.', loc); return diag; }
  if (fs.existsSync(path.join(p.reports, 'last-failure.json'))) diag.error('BOND601', 'The last build failed; publish/ holds stale artifacts.', { file: path.join(p.reports, 'last-failure.json') });
  const manifest = readJson(bm);
  const v = readJson(path.join(p.reports, 'validation.json'));
  if (v.status !== 'passed') diag.error('BOND602', 'validation.json status is not "passed".', loc);
  if (manifest.version !== project.version) diag.warn('BOND603', `Published version ${manifest.version} differs from source version ${project.version} - rebuild.`, loc);

  // Every recorded output must still exist byte-for-byte; nothing extra may appear.
  const recorded = new Map(manifest.outputs.map((o) => [o.path, o]));
  const actual = listFiles(p.theme);
  for (const f of actual) if (!recorded.has(f)) diag.error('BOND604', `Unexpected file in published theme: ${f}`, { file: path.join(p.theme, f) });
  for (const [f, o] of recorded) {
    const abs = path.join(p.theme, ...f.split('/'));
    if (!fs.existsSync(abs)) diag.error('BOND605', `Missing published file: ${f}`, loc);
    else if (sha256(fs.readFileSync(abs)) !== o.sha256) diag.error('BOND606', `Published file changed since build: ${f}`, { file: abs });
  }

  if (manifest.package) {
    const zipPath = path.join(p.out, manifest.package.file);
    if (!fs.existsSync(zipPath)) diag.error('BOND607', `Package missing: ${manifest.package.file}`, loc);
    else {
      const zip = fs.readFileSync(zipPath);
      const hash = sha256(zip);
      if (hash !== manifest.package.sha256) diag.error('BOND608', 'Package checksum differs from build-manifest.json.', { file: zipPath });
      const sums = path.join(p.packages, 'SHA256SUMS');
      if (!fs.existsSync(sums) || !fs.readFileSync(sums, 'utf8').startsWith(hash)) diag.error('BOND609', 'SHA256SUMS missing or out of date.', { file: sums });
      const d = project.dnn;
      const stage = { files: new Map(), key: (r, f) => `${r}:${f}` };
      const roots = { skin: path.join(p.theme, 'Skins', d.skinName), container: path.join(p.theme, 'Containers', d.containerName) };
      for (const [r, dir] of Object.entries(roots)) for (const f of listFiles(dir)) stage.files.set(`${r}:${f}`, { data: fs.readFileSync(path.join(dir, f)) });
      const nested = {};
      for (const e of readZip(zip)) {
        if (e.name === 'Resources.zip' || e.name === 'ContainerResources.zip') nested[e.name] = readZip(e.data).map((x) => x.name);
      }
      verifyPackage({ zip, stage, layouts: manifest.layouts, containers: manifest.containers, nested, diag, fileName: zipPath });
      const packed = new Set([...(nested['Resources.zip'] || []).map((f) => `skin:${f}`), ...(nested['ContainerResources.zip'] || []).map((f) => `container:${f}`), ...manifest.layouts.map((f) => `skin:${f}`), ...manifest.containers.map((f) => `container:${f}`)]);
      for (const k of stage.files.keys()) if (!packed.has(k)) diag.error('BOND610', `Published file ${k} is not in the install package.`, { file: zipPath });
    }
  } else if (manifest.mode === 'production') {
    diag.error('BOND611', 'Production build without a package.', loc);
  }
  writeJson(path.join(p.reports, 'verify.json'), {
    status: diag.ok ? 'passed' : 'failed', at: new Date().toISOString(),
    errors: diag.errors.map(({ code, message }) => ({ code, message })),
  });
  console.log(`bond: validate: ${diag.ok ? paint.green('passed') : paint.red(`FAILED (${diag.errors.length} error(s))`)}`);
  return diag;
}

// ---------------------------------------------------------------------------
// snapshot: record the shipped file list of a release (drives DNN Cleanup)
// ---------------------------------------------------------------------------
export function snapshot() {
  const project = loadProject();
  const p = outPaths();
  const bmFile = path.join(p.reports, 'build-manifest.json');
  if (!fs.existsSync(bmFile)) throw new BondError('Run a production build first.', 'BOND800');
  const bm = readJson(bmFile);
  if (bm.mode !== 'production' || bm.version !== project.version) throw new BondError('Snapshot requires a production build of the current version.', 'BOND801');
  const d = project.dnn;
  const skin = listFiles(path.join(p.theme, 'Skins', d.skinName));
  const container = listFiles(path.join(p.theme, 'Containers', d.containerName));
  const file = path.join(dirs.releases, `${project.dnnVersion}.files.json`);
  writeJson(file, { version: project.dnnVersion, git: bm.git.sha, package: bm.package?.sha256, skin, container });
  console.log(`bond: wrote ${toPosix(path.relative(repoRoot, file))}`);
  return file;
}
