// bestiary-folio · check.mjs — proves a folio page before anyone looks at it. Run from the project root:
//   node <skill>/scripts/check.mjs index.html            → a table, exit 1 on any FAIL
//   node <skill>/scripts/check.mjs index.html --json out/check.json
// brief · loads · deterministic · inks (blank at 0, more ink as it goes, finished by the wake) · nib (rides the writing,
// gone after) · page (pale paper, dark ink, some colour — the Rune readings) · layout (words inside the text box and the
// frame, no line over another) · body (every rig channel inside its joint range) · motion (the principles meter: eases,
// arcs, anticipation, follow-through, overlap, timing, alive at rest, planted feet, no teleport) · alive (the end breathes)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2);
const page$ = resolve(args.find((a) => a.endsWith('.html')) || '');
if (!existsSync(page$)) { console.error('usage: check.mjs <index.html> [--json out.json]'); process.exit(1); }
const ji = args.indexOf('--json'), jsonOut = ji > -1 ? args[ji + 1] : null;
const rows = [];
const row = (group, name, pass, value, note = '') => rows.push({ group, name, pass: !!pass, value, note });

// brief
{
  const f = join(dirname(page$), 'BRIEF.md'), txt = existsSync(f) ? readFileSync(f, 'utf8') : '';
  const need = ['Topic', 'Fixed', 'Designed', 'Palette', 'Layout', 'Creature', 'Beats', 'Review'];
  const miss = need.filter((h) => !new RegExp('^#+\\s.*' + h, 'mi').test(txt));
  row('brief', 'BRIEF.md beside the page with every section', txt && !miss.length, txt ? (miss.length ? 'missing: ' + miss.join(', ') : 'ok') : 'no BRIEF.md');
}

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(page$).href + '?render=1&scale=0.5');
try { await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 }); } catch { errors.push('window.READY never came'); }
row('loads', 'no page errors, READY', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'ok');
if (errors.length) { report(); await browser.close(); process.exit(1); }

const R = await page.evaluate(() => window.__folio.report());
row('loads', 'contract: DURATION, FPS, seek, __folio, __principles', R.duration > 0 && R.fps > 0 && (await page.evaluate(() => typeof window.seek === 'function' && !!window.__principles)), `${R.duration} s @ ${R.fps} fps, wakes at ${R.inked} s`);

// pixel readings (the same definitions as scripts/measure.py, after Rune's review guide)
const stats = (t) => page.evaluate((t) => {
  window.seek(t);
  const c = document.querySelector('#frame'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let pale = 0, ink = 0, chroma = 0, n = 0, h = 2166136261;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], l = 0.299 * r + 0.587 * g + 0.114 * b, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    if (l <= 76) ink++; if (hi - lo >= 80 && l > 35) chroma++; if (l >= 190 && hi - lo < 60) pale++; n++;
    if ((i & 63) === 0) h = Math.imul(h ^ (r + (g << 8) + (b << 16)), 16777619);
  }
  return { pale: pale / n, ink: ink / n, chroma: chroma / n, hash: h >>> 0 };
}, t);

// deterministic: the same t gives the same pixels, whatever was drawn before
{
  const a = await stats(17.3); await stats(4.1); await stats(23); const b = await stats(17.3);
  const c = await stats(6.66); await stats(0.2); const d = await stats(6.66);
  row('deterministic', 'seek(t) is the same frame in any order', a.hash === b.hash && c.hash === d.hash, a.hash === b.hash && c.hash === d.hash ? 'ok' : 'frames differ');
}

// inking
{
  const s0 = await stats(0.02);
  row('inks', 'the page starts blank', s0.ink < 0.004, (s0.ink * 100).toFixed(2) + ' % ink at 0 s');
  const ts = Array.from({ length: 10 }, (_, i) => (R.inked * (i + 1)) / 10), inks = [];
  for (const t of ts) inks.push((await stats(t)).ink);
  let worst = 0; for (let i = 1; i < inks.length; i++) worst = Math.max(worst, inks[i - 1] - inks[i]);
  row('inks', 'ink only grows while the folio is drawn', worst < 0.004, inks.map((v) => (v * 100).toFixed(1)).join(' → ') + ' % ink');
  const late = R.layers.filter((l) => l.ink && l.ink[1] > R.inked + 1e-6);
  row('inks', 'every layer is inked by the wake', !late.length, late.length ? late.map((l) => l.id).join(', ') : `${R.layers.filter((l) => l.ink).length} layers by ${R.inked} s`);
}

// the nib: present while words or the initial are written, gone once the page is inked
{
  const nibbed = R.layers.filter((l) => l.nib && l.ink);
  let seen = 0, of = 0;
  for (const l of nibbed) for (const u of [0.3, 0.6, 0.85]) { of++; if (await page.evaluate((t) => !!window.__folio.tipAt(t), l.ink[0] + (l.ink[1] - l.ink[0]) * u)) seen++; }
  const after = await page.evaluate((t) => window.__folio.tipAt(t), R.inked + 0.2);
  row('nib', 'the nib rides what is being written, and leaves', nibbed.length && seen >= of * 0.75 && !after, `${seen}/${of} moments with a nib${after ? ' · still there after the wake' : ''}`);
}

// the finished page (Rune's plates read 52–85 % pale paper, 8–37 % dark ink, 2–6 % chroma)
{
  const s = await stats(R.duration);
  row('page', 'pale paper dominates', s.pale >= 0.45, (s.pale * 100).toFixed(1) + ' %');
  row('page', 'dark ink holds the shapes', s.ink >= 0.02 && s.ink <= 0.35, (s.ink * 100).toFixed(1) + ' %');
  row('page', 'some jewel colour, not a poster', s.chroma >= 0.015 && s.chroma <= 0.25, (s.chroma * 100).toFixed(1) + ' %');
}

// layout: words inside the text box and the frame; no line over another
{
  const ex = await page.evaluate(() => window.__folio.extents());
  const [bx0, by0, bx1, by1] = R.textBox || [0, 0, 1920, 1080], [fx0, fy0, fx1, fy1] = R.frameBox;
  const out = ex.filter((e) => e.x0 < fx0 || e.x1 > fx1 || e.y0 < fy0 || e.y1 > fy1);
  const box = ex.filter((e) => e.x0 >= bx0 - 1 && e.x1 <= bx1 + 1).length;
  let over = 0; for (let i = 0; i < ex.length; i++) for (let j = i + 1; j < ex.length; j++) { const a = ex[i], b = ex[j], ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (ox > 4 && oy > 6) over++; }
  row('layout', 'words inside the frame', !out.length, out.length ? out.map((e) => e.str).join(' | ') : `${ex.length} lines`);
  row('layout', 'body words inside the text box', R.textBox ? ex.filter((e) => e.y0 < by1 && e.x0 < bx1).every((e) => e.x1 <= bx1 + 1) : true, `${box}/${ex.length} lines in [${R.textBox}]`);
  row('layout', 'no line of words over another', !over, over ? `${over} overlaps` : 'ok');
}

// body and motion
if (R.hasActor) {
  const v = R.rig.violations;
  row('body', 'every rig channel inside its joint range', !v.length, v.length ? v.slice(0, 4).map((x) => `${x.channel}=${x.value} @${x.t}s ∉ [${x.lim}]`).join(' · ') + (v.length > 4 ? ` … (${v.length})` : '') : `${R.rig.frames} frames`);
  row('body', 'a cast sheet (each pose as drawn and mirrored)', R.cast >= 3, `${R.cast} poses × 2`);
  const { audit } = await import(pathToFileURL(resolve(dirname(new URL(import.meta.url).pathname), '../lib/principles.js')).href);
  const track = await page.evaluate(() => window.__principles.track());
  const A = audit(track);
  for (const r of A.results) row('motion', r.name, r.pass, `${r.value} ${r.unit}`, r.note);
  // alive at the end: the last second still moves
  const a = await page.evaluate((t) => { window.seek(t); const c = document.querySelector('#frame'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 16 === 0)); }, R.duration - 1);
  const b = await page.evaluate((t) => { window.seek(t); const c = document.querySelector('#frame'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 16 === 0)); }, R.duration - 0.4);
  let diff = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 18) diff++;
  row('alive', 'the finished folio still breathes', diff > 30, `${diff} samples changed in the last second`);
} else row('body', 'an actor (the creature) is declared', false, 'folio.actor is missing');

// time per frame (render budget)
{
  const ms = await page.evaluate(() => { const t0 = performance.now(); for (const t of [3, 7, 11, 15, 19, 23]) window.seek(t); return (performance.now() - t0) / 6; });
  row('budget', 'a frame at half size', ms < 2000, ms.toFixed(0) + ' ms');
}
await browser.close();
report();
process.exit(rows.every((r) => r.pass) ? 0 : 1);

function report() {
  let g = '';
  for (const r of rows) { if (r.group !== g) { g = r.group; console.log(`\n${g}`); } console.log(`  ${r.pass ? 'ok  ' : 'FAIL'}  ${r.name.padEnd(52)} ${r.value}${r.note ? '  · ' + r.note : ''}`); }
  const n = rows.filter((r) => r.pass).length;
  console.log(`\n${n}/${rows.length} pass${n === rows.length ? '' : ' — fix the FAIL rows before rendering'}`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows, null, 1));
}
