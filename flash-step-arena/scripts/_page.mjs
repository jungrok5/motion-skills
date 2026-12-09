// flash-step-arena · _page.mjs — what check.mjs and render.mjs share: a static server rooted at the current folder
// (pages import ES modules, which file:// refuses), a headless Chromium with software WebGL2, and a page opener that
// waits for window.__ready and collects every error.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, relative, extname, sep } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// serve(root) → { origin, close }. Every page must sit under root (run the scripts from the project root).
export async function serve(root = process.cwd()) {
  root = resolve(root);
  const srv = createServer(async (req, res) => {
    const p = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (p !== root && !p.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }
    catch { res.writeHead(404).end('not found'); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

export const urlOf = (origin, file, query = '') => `${origin}/${relative(process.cwd(), resolve(file)).split(sep).join('/')}${query ? '?' + query : ''}`;

export async function browser() {
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
}

const NOISE = /GPU stall|GL Driver Message|swiftshader|WebGL-|Automatic fallback to software/i;
// open(b, url, { w, h }) → { page, errors }. errors fills with page errors, console errors and failed requests.
export async function open(b, url, { w = 1280, h = 720, timeout = 120000 } = {}) {
  const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push('page error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errors.push('console error: ' + m.text().slice(0, 300)); });
  page.on('requestfailed', r => errors.push('failed to load: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(url, { waitUntil: 'commit', timeout: 0 });
  for (const t0 = Date.now(); !(await page.evaluate(() => window.__ready === true).catch(() => false));) {
    if (errors.length) throw new Error('page failed to load:\n  ' + errors.join('\n  '));
    if (Date.now() - t0 > timeout) throw new Error('page never set window.__ready: ' + url);
    await new Promise(r => setTimeout(r, 100));
  }
  return { page, errors };
}
