#!/usr/bin/env node
// Tiny static server for the sheet / render scripts: mounts = { '/': dir, '/cast/': dir, ... }.
// Longest prefix wins. Range requests are not needed (no media is served).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.css': 'text/css', '.txt': 'text/plain' };

export function serve(mounts, port = 0) {
  const keys = Object.keys(mounts).sort((a, b) => b.length - a.length);
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const k = keys.find(k => u.startsWith(k));
    if (!k) { res.writeHead(404); return res.end(); }
    const root = path.resolve(mounts[k]);
    let f = path.resolve(root, '.' + u.slice(k.length - 1));
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found: ' + u); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}

// as a command: node live2d-novel/scripts/serve.mjs <page-dir> [port] → open the printed URL to play the novel live
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const [dir, port = 8080] = process.argv.slice(2);
  if (!dir || !fs.existsSync(path.join(dir, 'index.html'))) { console.error('usage: serve.mjs <page-dir> [port]'); process.exit(1); }
  serve({ '/': dir }, +port).then(s => console.log(`playing ${path.resolve(dir)} at ${s.url}/  (Ctrl-C to stop)`));
}
