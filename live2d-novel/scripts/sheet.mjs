#!/usr/bin/env node
// Cast sheet for one cut character: every axis both ways, every lid, mouth and face.
//   node live2d-novel/scripts/sheet.mjs <cast-dir> <out.png> [--zoom 1] [--only poses|faces]
// <cast-dir> holds rig.json + parts/ (scripts/cut.py output). Look at it at full size: a pose
// that tears, slides off the neck, shows a hole or a seam, or reads wrong is fixed before any scene.
import { chromium, GL_ARGS } from './pw.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [castDir, out = 'sheet.png', ...rest] = process.argv.slice(2);
if (!castDir) { console.error('usage: sheet.mjs <cast-dir> <out.png> [--zoom 1]'); process.exit(1); }
const opt = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : null; };
const zoom = +(opt('zoom') || 1);

export const POSES = [
  ['rest', {}],
  ['yaw −15', { p: { yaw: -15 } }], ['yaw +15', { p: { yaw: 15 } }],
  ['pitch up −6', { p: { pitch: -6 } }], ['pitch down +10', { p: { pitch: 10 } }],
  ['roll −8', { p: { roll: -8 } }], ['roll +8', { p: { roll: 8 } }],
  ['yaw+pitch', { p: { yaw: 12, pitch: 8, roll: 4 } }], ['yaw−pitch', { p: { yaw: -12, pitch: -6, roll: -4 } }],
  ['look left', { p: { eyeX: -1 } }], ['look right', { p: { eyeX: 1 } }], ['look up', { p: { eyeY: -1 } }], ['look down', { p: { eyeY: 1 } }],
  ['eyes half', { v: { eyes: 'half' } }], ['eyes closed', { v: { eyes: 'closed' } }],
  ['blink at yaw', { p: { yaw: 14 }, v: { eyes: 'closed' } }],
  ['mouth a', { v: { mouth: 'a' } }], ['mouth i', { v: { mouth: 'i' } }], ['mouth o', { v: { mouth: 'o' } }],
  ['hair swing L', { p: { hair: { L: [-22, 0], R: [-22, 0], back: [-16, 0], bangs: [-5, 0], acc: [-18, 0] } } }],
  ['hair swing R', { p: { hair: { L: [22, 0], R: [22, 0], back: [16, 0], bangs: [5, 0], acc: [18, 0] } } }],
  ['breath in + lean', { p: { breath: 1, lean: 3, bodyTurn: 1 } }],
];

const srv = await serve({ '/': path.join(here, '..'), '/cast/': path.resolve(castDir) });
const rig = JSON.parse(await (await fetch(srv.url + '/cast/rig.json')).text());
const cells = [...POSES];
for (const e of rig.expressions) cells.push(['expr ' + e, { v: { expr: e } }]);
for (const e of rig.expressions) if (e !== 'happy') cells.push([e + ' + blink', { v: { expr: e, eyes: 'closed' } }]);
cells.push(['surprised + yaw', { p: { yaw: -14, pitch: -5 }, v: { expr: 'surprised', mouth: 'o' } }]);
// a mood can talk: an open mood mouth flaps against the rest mouth, a closed one sits under a / i / o
for (const e of rig.expressions) if (rig.expr_mouth?.[e]) cells.push([`${e} talks (${rig.expr_mouth[e]})`, { v: { expr: e, mouth: 'a', talk: true } }]);
// motion rows: the key poses of a nod and a startle through time (anticipation, peak, settle)
const { ACTS } = await import('../lib/acting.js');
for (const [name, ts] of [['nod', [0, 0.08, 0.2, 0.3, 0.45, 0.75]], ['startle', [0, 0.06, 0.12, 0.21, 0.5, 1.0]]]) {
  for (const u of ts) { const d = ACTS[name].f(u, 1, 1); cells.push([`${name} ${u.toFixed(2)} s`, { p: d, v: name === 'startle' && u > 0.1 ? { expr: 'surprised' } : {} }]); }
}

const browser = await chromium.launch({ args: GL_ARGS });
const page = await browser.newPage({ viewport: { width: 2200, height: 1400 } });
page.on('console', m => { if (m.type() === 'error') console.error('page:', m.text()); });
page.on('pageerror', e => console.error('page error:', e.message));
await page.goto(`${srv.url}/templates/sheet.html?rig=/cast/&cols=6&w=360&h=440`);
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
const size = await page.evaluate(([c, z]) => window.sheet(c.map(x => x[1]), { zoom: z }), [cells, zoom]);
await page.setViewportSize({ width: size.w, height: size.h + 1 });
await page.evaluate(labels => {
  const cols = 6, w = 360, h = 440;
  labels.forEach((t, i) => {
    const d = document.createElement('div'); d.textContent = t;
    Object.assign(d.style, { position: 'absolute', left: (i % cols) * w + 10 + 'px', top: Math.floor(i / cols) * h + h - 30 + 'px',
      font: '600 15px system-ui, sans-serif', color: '#222', background: 'rgba(255,255,255,.7)', padding: '2px 6px', borderRadius: '4px' });
    document.body.appendChild(d);
  });
}, cells.map(c => c[0]));
await page.locator('body').screenshot({ path: out });
await browser.close(); srv.close();
console.log('sheet:', out, `${cells.length} cells`);
