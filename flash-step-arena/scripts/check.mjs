// flash-step-arena · check.mjs — proves a game before anyone plays or renders it. Prints `ok` lines with the numbers, or FAIL.
// Run from the project root (the folder that holds the page and its lib/):
//   node <skill>/scripts/check.mjs index.html [--cast cast.html] [--seconds 45] [--seed 7]
//   node flash-step-arena/scripts/check.mjs flash-step-arena/examples/shun/index.html \
//        --cast "flash-step-arena/examples/cast/index.html?design=../shun/design.js"
//
//  1. loads with no page errors, console errors, failed requests or 404s (title screen and demo)
//  2. the bot plays --seconds of the game (?demo=1): no throw, every frame draws, no frame is one flat colour
//  3. deterministic: the same seed gives the same game state at every checkpoint (two runs from reset)
//  4. coverage: every power fired (dash, charge → its jutsu, ultimate), every foe kind spawned and cut down
//  5. the body: game.limits() on every body every few ticks (knees, elbows, neck, waist, reach — lib/fighter.js LIM)
//  6. motion: planted feet stay put (the ankle vs its planted point, and tick to tick), no body moves faster than it
//     can while its feet are down (teleports only inside a blink, when the feet are released), the idle breathes,
//     big moves have anticipation (foe windups, the dash's prep, the jutsu's seals) — numbers, not just pass/fail
//  7. the cast sheet: both sides of every body in every pose, window.limits empty
//  8. sound: the logged track renders offline with no NaN, not silent, peak ≤ 1
//  9. no Math.random in the game's code (lib/ and the design), except audio.js, whose noise never reaches the state
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { serve, browser, open, urlOf } from './_page.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const page$ = args.find(a => a.endsWith('.html'));
if (!page$ || !existsSync(page$)) { console.error('usage: check.mjs <game.html> [--cast cast.html[?design=…]] [--seconds 45] [--seed 7]'); process.exit(1); }
const seconds = +opt('seconds', 45), seed = +opt('seed', 7);
let cast$ = opt('cast', null);
if (!cast$) { const c = join(dirname(page$), 'cast.html'); if (existsSync(c)) cast$ = c; }

let bad = 0;
const fail = m => { bad++; console.log('FAIL ' + m); };
const ok = m => console.log('ok   ' + m);
const srv = await serve(), b = await browser();

// 1. loads
{
  const { page, errors } = await open(b, urlOf(srv.origin, page$), { w: 960, h: 540 });
  await page.waitForTimeout(800);
  if (errors.length) fail('title screen: ' + errors.join(' | ')); else ok('title screen loads with no errors');
  await page.close();
}
const { page, errors } = await open(b, urlOf(srv.origin, page$, `demo=1&render=1&w=480&h=270&q=low&seed=${seed}`), { w: 480, h: 270 });
if (errors.length) fail('demo: ' + errors.join(' | ')); else ok('demo loads with no errors');

// 2–6. the bot plays; the page measures itself tick by tick
const R = await page.evaluate(async ({ seconds }) => {
  const g = window.game, G = () => g.G, ticks = Math.round(seconds * 60);
  const c2 = document.createElement('canvas'); c2.width = 96; c2.height = 54; const x2 = c2.getContext('2d', { willReadFrequently: true });
  const gl = document.querySelector('canvas');
  const m = { thrown: null, flat: [], frames: 0, slip: 0, slipAt: '', drift: 0, driftAt: '', jump: 0, jumpAt: '', limits: new Map(), idle: { n: 0, still: 0 }, steps: 0, hashes: [] };
  const prev = new Map();
  let idleRun = [];
  for (let i = 0; i < ticks; i++) {
    try { g.update(); } catch (e) { m.thrown = 'update: ' + e.message + ' ' + (e.stack || '').split('\n')[1]; break; }
    const t = G().t, seen = new Set();
    for (const B of g.motion()) {
      const k = B.who + ':' + B.id, p = prev.get(k); seen.add(k);
      B.feet.forEach((f, j) => {
        if (!f.planted || !f.w) return;
        const off = Math.hypot(f.ank[0] - f.w[0], f.ank[1] - f.w[1]);
        if (off > m.slip) { m.slip = off; m.slipAt = `${k} ${B.act} t=${t.toFixed(2)}`; }
        const q = p && p.feet[j];
        if (q && q.planted && q.w && q.w[0] === f.w[0] && q.w[1] === f.w[1]) {
          const d = Math.hypot(f.ank[0] - q.ank[0], f.ank[1] - q.ank[1]);
          if (d > m.drift) { m.drift = d; m.driftAt = `${k} ${B.act} t=${t.toFixed(2)}`; }
        }
      });
      if (p && !B.free && !p.free) {
        const v = Math.hypot(B.x - p.x, B.z - p.z) * 60;
        if (v > m.jump) { m.jump = v; m.jumpAt = `${k} ${B.act} t=${t.toFixed(2)}`; }
      }
      prev.set(k, B);
      if (B.who === 'hero') {
        if (B.act === 'idle') { idleRun.push(B.pose.py + B.pose.arch + B.pose.hp); }
        else { if (idleRun.length >= 60) { m.idle.n++; if (Math.max(...idleRun) - Math.min(...idleRun) < .004) m.idle.still++; } idleRun = []; }
      }
    }
    for (const k of [...prev.keys()]) if (!seen.has(k)) prev.delete(k);      // gone (or in the air): a new body may take its name
    if (i % 6 === 0) for (const l of g.limits()) { const key = l.replace(/[-\d.]+°?/g, '#'); if (!m.limits.has(key)) m.limits.set(key, `${l} (t=${t.toFixed(2)})`); }
    if (i % 2 === 1) {
      try { g.frame(); } catch (e) { m.thrown = 'frame: ' + e.message + ' ' + (e.stack || '').split('\n')[1]; break; }
      m.frames++;
      if (m.frames % 15 === 0) {
        x2.drawImage(gl, 0, 0, 96, 54); const d = x2.getImageData(0, 0, 96, 54).data;
        let mn = 765, mx = 0; for (let j = 0; j < d.length; j += 4) { const v = d[j] + d[j + 1] + d[j + 2]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
        if (mx - mn < 24 && !(G().impact > 0)) m.flat.push(t.toFixed(2));
      }
    }
    if (i % 600 === 599) m.hashes.push(g.hashState());
  }
  const S = G().stats;
  const out = { ...m, wave: G().wave, limits: [...m.limits.values()], stats: S, D: { foes: Object.keys(g.D.foes), windups: Object.fromEntries(Object.entries(g.D.foes).map(([k, K]) => [k, K.windup])), dash: g.D.powers.dash, seals: g.D.powers.charge.seals?.length || 0, sealT: g.D.powers.charge.sealT, ultClones: g.D.powers.ult.clones }, ms: g.frameMs() };
  // 3. the same seed again from reset: the same hashes
  g.reset(G().seed); const again = [];
  for (let i = 0; i < ticks; i++) { g.update(); if (i % 2 === 1 && i % 60 === 1) g.frame(); if (i % 600 === 599) again.push(g.hashState()); }
  out.again = again;
  return out;
}, { seconds });

if (R.thrown) fail(R.thrown); else ok(`the bot played ${seconds} s: ${R.frames} frames drawn, no throw`);
if (R.flat.length) fail(`flat (one colour) frames at t = ${R.flat.slice(0, 8).join(', ')}`); else ok('no flat frames');
const same = R.hashes.length && R.hashes.every((h, i) => h === R.again[i]);
if (!same) fail(`not deterministic: ${R.hashes.join(' ')} vs ${R.again.join(' ')}`); else ok(`deterministic: ${R.hashes.length} checkpoints match (${R.hashes.at(-1)})`);

const S = R.stats;
console.log(`     played: night ${R.wave} · dashes ${S.dashes} · charges ${S.charges} (jutsu kills ${S.jutsuKills}) · ults ${S.ults} · hurt ${S.hurt}`);
console.log(`     spawned ${JSON.stringify(S.spawned)} · cut ${JSON.stringify(S.kills)}`);
const miss = [];
if (!S.dashes) miss.push('dash'); if (!S.charges) miss.push('charge'); if (!S.ults) miss.push('ultimate');
for (const k of R.D.foes) { if (!S.spawned[k]) miss.push(`${k} never spawned`); else if (!S.kills[k]) miss.push(`${k} never cut down`); }
if (miss.length) fail(`coverage in ${seconds} s: ${miss.join(', ')} (more --seconds, or waves(n) must bring every kind early)`); else ok('every power fired, every foe kind spawned and cut down');

if (R.limits.length) fail(`joints out of range:\n       ${R.limits.slice(0, 12).join('\n       ')}`); else ok('every body kept its joints in range');

// planted feet: 2 cm ≈ 2 px at 1080p with the arena camera
if (R.slip > .02) fail(`a planted foot is ${(R.slip * 100).toFixed(1)} cm from where it was planted (${R.slipAt})`); else ok(`planted feet stay on their spot: worst ${(R.slip * 100).toFixed(2)} cm`);
if (R.drift > .01) fail(`a planted foot moved ${(R.drift * 100).toFixed(1)} cm in one tick (${R.driftAt})`); else ok(`planted feet never slide: worst ${(R.drift * 100).toFixed(2)} cm a tick`);
if (R.jump > 9) fail(`a body moved ${R.jump.toFixed(1)} m/s with its feet down (${R.jumpAt}) — release the feet (a blink, a lunge) or slow it`); else ok(`no teleports with feet down: fastest ${R.jump.toFixed(1)} m/s`);
if (!R.idle.n) fail('the hero never stood idle for 1 s — cannot check the breath'); else if (R.idle.still) fail(`${R.idle.still}/${R.idle.n} idle stretches did not move (the idle must breathe)`); else ok(`the idle breathes (${R.idle.n} idle stretches)`);
const ant = [];
for (const [k, w] of Object.entries(R.D.windups)) if (!(w >= .2)) ant.push(`${k} windup ${w}s < .2`);
if (!(R.D.dash.prep >= 1 / 30)) ant.push(`dash prep ${R.D.dash.prep}s < 2 frames`);
if (!(R.D.dash.recover >= .15)) ant.push(`dash recover ${R.D.dash.recover}s < .15`);
if (!(R.D.seals >= 1 && R.D.sealT >= .1)) ant.push('the charge has no seals to wind up');
if (ant.length) fail('anticipation / recovery: ' + ant.join(', ')); else ok(`anticipation: windups ${Object.entries(R.D.windups).map(([k, w]) => `${k} ${w}s`).join(', ')}; dash prep ${R.D.dash.prep}s, recover ${R.D.dash.recover}s`);

// 8. sound
const A = await page.evaluate(async () => { const r = await window.game.audio(0, Math.min(20, window.game.G.t)); return { peak: r.peak, nan: r.nan, events: r.events }; });
if (A.nan) fail('the sound has NaN'); else if (A.peak < .01) fail(`the sound is silent (peak ${A.peak.toFixed(4)}, ${A.events} events)`); else if (A.peak > 1) fail(`the sound clips (peak ${A.peak.toFixed(2)})`); else ok(`sound renders: ${A.events} events in the first 20 s, peak ${A.peak.toFixed(2)}`);
await page.close();

// 7. cast sheet
if (cast$) {
  const [file, q] = cast$.split('?');
  const { page: cp, errors: ce } = await open(b, urlOf(srv.origin, file, q || ''), { w: 1400, h: 900 });
  await cp.waitForFunction(() => Array.isArray(window.limits), null, { timeout: 60000 });
  const L = await cp.evaluate(() => window.limits);
  if (ce.length) fail('cast sheet: ' + ce.join(' | '));
  if (L.length) fail(`cast sheet joints out of range:\n       ${L.slice(0, 12).join('\n       ')}`); else ok('cast sheet: every body, both sides, every pose — joints in range');
} else console.log('     (no cast sheet given: --cast cast.html)');

// 9. Math.random
const html = readFileSync(page$, 'utf8');
const libDir = (html.match(/['"]([^'"]*\/)engine\.js['"]/) || [])[1], design = (html.match(/import\s+\w+\s+from\s+['"]([^'"]+)['"]/) || [])[1];
const files = [];
if (libDir) { const d = resolve(dirname(page$), libDir); for (const f of readdirSync(d)) if (f.endsWith('.js') && f !== 'audio.js') files.push(join(d, f)); }
if (design) files.push(resolve(dirname(page$), design));
const rnd = files.filter(f => /Math\.random\s*\(/.test(readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '')));
if (rnd.length) fail('Math.random in ' + rnd.join(', ') + ' — use the game rng (R0) so a seed replays'); else ok(`no Math.random in ${files.length} game files`);

await b.close(); srv.close();
console.log(bad ? `\n${bad} failed` : '\nall checks passed');
process.exit(bad ? 1 : 0);
