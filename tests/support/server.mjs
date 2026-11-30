// Test-only static server (127.0.0.1) for the browser tests.
//   /page/<name>              a page from tests/fixtures/pages.mjs, rendered from the built theme
//   /skin/<custom|none>/...   built skin files; custom/... comes from the client fixture
//   /dnn/<file>.css           DNN 10.4 stylesheets (vendored in tests/fixtures/dnn)
//   /fixtures/img/...         fixture images
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage, skinFile, repoRoot } from './render.mjs';

const PORT = Number(process.env.BOND_TEST_PORT || 4173);
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.map': 'application/json', '.json': 'application/json', '.html': 'text/html' };

// Text responses are compressed like IIS static/dynamic compression does on a
// DNN site (docs/performance.md#iis-compression), so lab metrics are representative.
// Static files are compressed once and cached (as IIS static compression does);
// generated pages use a fast dynamic level.
let currentReq = null;
const compressed = new Map();
function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}, cacheKey = null) {
  const headers = { 'content-type': type, 'cache-control': 'no-store', ...extra };
  const accept = String(currentReq?.headers['accept-encoding'] || '');
  if (status === 200 && /^(text\/|application\/json|image\/svg)/.test(type) && body.length > 1024) {
    const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
    if (enc) {
      const key = cacheKey && `${enc}|${cacheKey}`;
      let out = key && compressed.get(key);
      if (!out) {
        out = enc === 'br'
          ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: cacheKey ? 11 : 5 } })
          : zlib.gzipSync(body, { level: cacheKey ? 9 : 6 });
        if (key) compressed.set(key, out);
      }
      body = out;
      headers['content-encoding'] = enc;
    }
    headers.vary = 'Accept-Encoding';
  }
  res.writeHead(status, headers);
  res.end(body);
}

function serve(res, abs) {
  if (!abs || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return send(res, 404, 'not found', 'text/plain');
  const stat = fs.statSync(abs);
  return send(res, 200, fs.readFileSync(abs), TYPES[path.extname(abs)] || 'application/octet-stream', {}, `${abs}|${stat.mtimeMs}`);
}

export function createServer() {
  return http.createServer((req, res) => {
    currentReq = req;
    const url = new URL(req.url, 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    try {
      if (parts[0] === 'page' && parts.length === 2) {
        const page = renderPage(parts[1]);
        return page ? send(res, 200, page.html) : send(res, 404, 'no such page', 'text/plain');
      }
      if (parts[0] === 'slots' && parts.length === 2) {
        const page = renderPage(parts[1]);
        return page ? send(res, 200, JSON.stringify(page.slots), 'application/json') : send(res, 404, '{}', 'application/json');
      }
      if (parts[0] === 'skin' && parts.length > 2) return serve(res, skinFile(parts[1], parts.slice(2).join('/')));
      if (parts[0] === 'dnn' && parts.length === 2 && /^[a-z0-9-]+\.css$/.test(parts[1])) return serve(res, path.join(repoRoot, 'tests', 'fixtures', 'dnn', parts[1]));
      if (parts[0] === 'fixtures' && parts[1] === 'img') return serve(res, path.join(repoRoot, 'tests', 'fixtures', 'img', path.basename(parts[2] || '')));
      if (url.pathname === '/favicon.ico') return send(res, 204, '');
      return send(res, 404, 'not found', 'text/plain');
    } catch (err) {
      return send(res, 500, String(err.stack || err), 'text/plain');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, '127.0.0.1', () => console.log(`bond test server on http://127.0.0.1:${PORT}`));
}
