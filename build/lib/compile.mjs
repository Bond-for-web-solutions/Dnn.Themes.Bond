// Compilation: Sass (Bootstrap + Bond) -> Lightning CSS (targets, minify),
// esbuild (classic IIFE scripts for DnnJsInclude).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { transform } from 'lightningcss';
import * as esbuild from 'esbuild';
import { BondError, repoRoot, rel } from './util.mjs';

// Browser baseline (docs/performance.md#browser-support): evergreen browsers
// of the last ~3 years. color-mix() (Chrome 111, Safari 16.2, Firefox 113)
// and <dialog> are used without fallbacks.
export const CSS_TARGETS = {
  chrome: 111 << 16, edge: 111 << 16, firefox: 113 << 16, safari: (16 << 16) | (2 << 8), ios_saf: (16 << 16) | (2 << 8),
};
export const JS_TARGETS = ['es2020', 'chrome111', 'edge111', 'firefox113', 'safari16.2'];

// Bootstrap 5.3 still uses @import and global Sass functions.
const SILENCED = ['import', 'global-builtin', 'color-functions', 'if-function', 'legacy-js-api'];

/**
 * Compile one Sass entry to CSS.
 * @param {object} o
 * @param {string} o.entry absolute .scss path
 * @param {Record<string,string>} [o.virtual] replacements for `@import "<key>";` lines (e.g. bond:components)
 * @param {'production'|'development'} o.mode
 * @param {string} o.outName file name of the output (for the source map)
 * @param {string} [o.banner] comment placed at the top
 */
export function compileScss({ entry, virtual = {}, mode, outName, banner = '' }) {
  const prod = mode === 'production';
  let source = fs.readFileSync(entry, 'utf8');
  for (const [key, value] of Object.entries(virtual)) source = source.split(`@import "${key}";`).join(value);
  let result;
  const warnings = [];
  try {
    result = sass.compileString(source, {
      url: pathToFileURL(entry),
      syntax: 'scss',
      loadPaths: [path.join(repoRoot, 'node_modules')],
      style: 'expanded',
      sourceMap: !prod,
      sourceMapIncludeSources: true,
      silenceDeprecations: SILENCED,
      quietDeps: true,
      logger: {
        warn(message, { span }) {
          warnings.push({ message, file: span?.url ? fileURLToPath(span.url) : entry, line: span ? span.start.line + 1 : undefined });
        },
        debug() {},
      },
    });
  } catch (err) {
    const span = err.span;
    throw new BondError(`Sass: ${err.sassMessage || err.message}`, 'BOND110', {
      file: span?.url && span.url.protocol === 'file:' ? fileURLToPath(span.url) : entry,
      line: span ? span.start.line + 1 : undefined,
      column: span ? span.start.column + 1 : undefined,
    });
  }

  let lightning;
  try {
    lightning = transform({
      filename: outName,
      code: Buffer.from(result.css),
      minify: prod,
      sourceMap: !prod,
      inputSourceMap: result.sourceMap ? JSON.stringify(result.sourceMap) : undefined,
      targets: CSS_TARGETS,
      errorRecovery: false,
    });
  } catch (err) {
    throw new BondError(`CSS: ${err.message}`, 'BOND111', { file: entry, line: err.loc?.line });
  }
  for (const w of lightning.warnings || []) warnings.push({ message: w.message, file: entry, line: w.loc?.line });

  let code = `${banner}${banner ? '\n' : ''}${lightning.code.toString('utf8')}`;
  let map;
  if (lightning.map) {
    const json = JSON.parse(lightning.map.toString('utf8'));
    json.sources = (json.sources || []).map((s) => {
      try { return `bond:///${rel(s.startsWith('file:') ? fileURLToPath(s) : path.resolve(repoRoot, s))}`; } catch { return s; }
    });
    json.file = outName;
    map = JSON.stringify(json);
    code += `\n/*# sourceMappingURL=${path.posix.basename(outName)}.map */\n`;
  }
  const loaded = result.loadedUrls.filter((u) => u.protocol === 'file:').map((u) => fileURLToPath(u));
  return { code, map, warnings, loaded };
}

/** esbuild plugin: `import 'bond:components'` -> generated module importing component scripts. */
function virtualPlugin(virtual) {
  return {
    name: 'bond-virtual',
    setup(build) {
      build.onResolve({ filter: /^bond:/ }, (args) => (virtual[args.path] != null ? { path: args.path, namespace: 'bond-virtual' } : { errors: [{ text: `Unknown virtual module ${args.path}` }] }));
      build.onLoad({ filter: /.*/, namespace: 'bond-virtual' }, (args) => ({ contents: virtual[args.path], resolveDir: repoRoot, loader: 'js' }));
    },
  };
}

/** Bundle one JS entry point into a classic (IIFE) script for DnnJsInclude. */
export async function compileJs({ entry, outName, mode, banner = '', virtual = {} }) {
  const prod = mode === 'production';
  try {
    const res = await esbuild.build({
      entryPoints: [entry],
      outfile: path.join(repoRoot, 'publish', '.esbuild', outName),
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: JS_TARGETS,
      minify: prod,
      sourcemap: prod ? false : 'linked',
      sourcesContent: true,
      legalComments: prod ? 'none' : 'inline',
      banner: banner ? { js: banner } : undefined,
      charset: 'utf8',
      metafile: true,
      logLevel: 'silent',
      absWorkingDir: repoRoot,
      define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
      drop: prod ? ['debugger'] : [],
      plugins: [virtualPlugin(virtual)],
    });
    const warnings = res.warnings.map((w) => ({ message: w.text, file: w.location && path.resolve(repoRoot, w.location.file), line: w.location?.line }));
    const js = res.outputFiles.find((f) => f.path.endsWith('.js'));
    const map = res.outputFiles.find((f) => f.path.endsWith('.map'));
    const inputs = Object.keys(res.metafile.inputs).filter((i) => !i.startsWith('bond-virtual:')).sort();
    return { code: Buffer.from(js.contents), map: map && Buffer.from(map.contents), inputs, warnings };
  } catch (err) {
    const e = err.errors?.[0];
    if (!e) throw err;
    throw new BondError(`JS: ${e.text}`, 'BOND130', { file: e.location && path.resolve(repoRoot, e.location.file), line: e.location?.line, column: e.location?.column });
  }
}
