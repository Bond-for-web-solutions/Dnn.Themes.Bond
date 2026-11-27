// The Bond Theme project: one framework, one DNN package.
// Source folders map onto the installed skin folder like this
// (docs/architecture.md#source-to-package-map):
//
//   src/core/layouts/*.ascx            -> <skin>/*.ascx            (DNN layouts)
//   src/core/partials/                 -> <skin>/partials/
//   src/core/controls/                 -> <skin>/controls/          (server controls)
//   src/core/menus/                    -> <skin>/menus/             (DDRMenu templates)
//   src/core/resources/App_LocalResources -> <skin>/App_LocalResources/
//   src/core/resources/koi.json        -> <skin>/koi.json
//   src/core/styles/skin.scss          -> <skin>/skin.css           (+ components' styles)
//   src/core/splash/splash.scss        -> <skin>/splash.css         (splash layout only)
//   src/core/scripts, src/components/*.js  -> <skin>/resources/js/*.js
//   src/components/**/*.ascx           -> <skin>/components/**      (slot variants)
//   src/config/theme.json              -> <skin>/config/theme.json  (defaults)
//   src/assets/                        -> <skin>/assets/
//   src/custom/                        -> <skin>/custom.sample/     (NEVER <skin>/custom/)
//   src/core/containers/*.ascx         -> <containers>/*.ascx
//   src/core/previews/{layouts,containers}/*.png -> next to each .ascx (DNN pickers)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { repoRoot, readJson, BondError, toDnnVersion, DNN_NAME, isInside } from './util.mjs';

/**
 * Where the framework sources live: the repository, or - for integration tests
 * only - a "bond-test-*" copy inside the OS temp dir (BOND_SOURCE_ROOT).
 */
export const sourceRoot = (() => {
  const override = process.env.BOND_SOURCE_ROOT;
  if (!override) return repoRoot;
  const abs = path.resolve(override);
  if (!isInside(fs.realpathSync(os.tmpdir()), fs.existsSync(abs) ? fs.realpathSync(abs) : abs) || !path.basename(abs).startsWith('bond-test-')) {
    throw new Error(`BOND_SOURCE_ROOT must be a "bond-test-*" folder inside the OS temp dir, got ${abs}`);
  }
  return abs;
})();

export const CONFIG_FILE = path.join(sourceRoot, 'bond.config.json');

/** The theme sources (everything that ends up in the package) live in src/. */
export const srcRoot = path.join(sourceRoot, 'src');

/** Folder names in the installed skin that belong to the client, never to the package. */
export const CUSTOM_DIR = 'custom';
export const CUSTOM_SAMPLE_DIR = 'custom.sample';
export const CUSTOM_LAYOUT_PREFIX = 'custom-';

export const dirs = {
  core: path.join(srcRoot, 'core'),
  layouts: path.join(srcRoot, 'core', 'layouts'),
  partials: path.join(srcRoot, 'core', 'partials'),
  controls: path.join(srcRoot, 'core', 'controls'),
  menus: path.join(srcRoot, 'core', 'menus'),
  containers: path.join(srcRoot, 'core', 'containers'),
  previews: path.join(srcRoot, 'core', 'previews'),
  resources: path.join(srcRoot, 'core', 'resources'),
  styles: path.join(srcRoot, 'core', 'styles'),
  scripts: path.join(srcRoot, 'core', 'scripts'),
  splash: path.join(srcRoot, 'core', 'splash'),
  components: path.join(srcRoot, 'components'),
  custom: path.join(srcRoot, 'custom'),
  assets: path.join(srcRoot, 'assets'),
  config: path.join(srcRoot, 'config'),
  releases: path.join(sourceRoot, 'releases'),
};

/** Load and sanity-check bond.config.json. */
export function loadProject() {
  if (!fs.existsSync(CONFIG_FILE)) throw new BondError('bond.config.json not found at the repository root.', 'BOND020', { file: CONFIG_FILE });
  const config = readJson(CONFIG_FILE);
  const loc = { file: CONFIG_FILE };
  const d = config.dnn || {};
  for (const k of ['packageName', 'friendlyName', 'skinName', 'containerName', 'containerPackageName', 'coreVersion', 'license', 'releaseNotes']) {
    if (!d[k]) throw new BondError(`bond.config.json dnn.${k} is required.`, 'BOND021', loc);
  }
  for (const k of ['packageName', 'skinName', 'containerName', 'containerPackageName']) {
    if (!DNN_NAME.test(d[k])) throw new BondError(`dnn.${k} "${d[k]}" may only contain letters, digits, dot, dash, underscore and spaces.`, 'BOND022', loc);
  }
  if (!/^\d{2}\.\d{2}\.\d{2}$/.test(d.coreVersion)) throw new BondError('dnn.coreVersion must look like 10.00.00.', 'BOND023', loc);
  return {
    config,
    configFile: CONFIG_FILE,
    dnn: d,
    version: config.version,
    dnnVersion: toDnnVersion(config.version),
  };
}
