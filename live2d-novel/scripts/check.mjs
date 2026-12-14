#!/usr/bin/env node
// Motion + cut check for an assembled novel page. Samples every frame (30 fps) of the whole story and fails on:
//   frozen idle   a visible character whose head moves < 0.6 art-px and breath < 0.15 for 2 s
//   teleport      a pose channel, a placement, the camera or a fade jumping in one frame (limits below)
//   no anticip.   a held pose change (tilt/lean/turn/down/up) that does not first move the other way
//   dead hair     side locks that barely swing (rms < 0.4 px) or move with the head in the same frame (lag < 1 frame)
//   no blink      a character on screen for 9 s without a blink (a happy face, eyes already shut, excepted)
//   lip flap      a spoken line whose mouth changes fewer than 3 or more than 11 times a second (shapes hold 3 frames)
//   joint limit   a pose past what a flat painting can turn: |yaw| 18°, pitch −7° (chin up) … +12°, |roll| 10°, |lean| 4°, |turn| 2.5
//   cut QA        (with --qa <cut-dir>) a cast restack report that failed (p99 > 60 or holes > 400)
// Usage: node live2d-novel/scripts/check.mjs <page-dir> [--qa <cut-dir>] [--q "letter=read"]
// Prints the numbers either way; exit 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, GL_ARGS } from './pw.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const dir = path.resolve(args.find(a => !a.startsWith('--') && fs.existsSync(path.join(a, 'index.html'))) || '');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!fs.existsSync(path.join(dir, 'index.html'))) { console.error('usage: check.mjs <page-dir> [--qa <cut-dir>]'); process.exit(1); }

const LIM = { yaw: 4.5, pitch: 4.5, roll: 3.5, lean: 1.6, bodyTurn: 0.6, head: 14, x: 0.02, alpha: 0.2, zoom: 0.012, fx: 18, cam: 0.05 };
const fails = [];

if (opt('qa')) {
  for (const c of fs.readdirSync(opt('qa'))) {
    const f = path.join(opt('qa'), c, 'qa', 'report.json'); if (!fs.existsSync(f)) continue;
    const r = JSON.parse(fs.readFileSync(f, 'utf8')), q = r.restack || r;
    const rig = JSON.parse(fs.readFileSync(path.join(opt('qa'), c, 'rig.json'), 'utf8'));
    console.log(`cut ${c}: ${rig.parts.length} parts · restack mean ${(+q.mean).toFixed(2)} · p99 ${(+q.p99).toFixed(1)} · >40 ${(q.over40 * 100).toFixed(2)}% · holes ${q.holes_px} px · fringe ${r.fringe_px ?? '?'} px`);
    if (+q.p99 > 60 || +q.holes_px > 400) fails.push(`cut ${c}: restack p99 ${q.p99} / holes ${q.holes_px}`);
    if (+r.fringe_px > 200) fails.push(`cut ${c}: magenta fringe ${r.fringe_px} px`);
  }
}

const srv = await serve({ '/': dir });
const browser = await chromium.launch({ args: GL_ARGS });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', e => fails.push('page error: ' + e.message));
await page.goto(`${srv.url}/index.html?render=1&scale=0.25${opt('q') ? '&' + opt('q') : ''}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });

const R = await page.evaluate((LIM) => {
  const n = window.novel, D = window.DURATION, F = 30, out = { actors: {}, cam: {}, fails: [] };
  const ch = ['yaw', 'pitch', 'roll', 'lean', 'bodyTurn'];
  for (const [k, A] of Object.entries(n.actors)) {
    A.springs.reset(); A.simT = 0;
    const S = { range: Object.fromEntries(ch.map(c => [c, 0])), frames: 0, maxD: Object.fromEntries([...ch, 'head', 'x', 'alpha'].map(c => [c, 0])), worst: {}, frozen: 0, hair: [], headX: [], blinkGap: 0, mouths: [] };
    let prev = null, win = [], lastBlink = null, onSince = null, eyesPrev = 'open';
    for (let i = 0; i <= D * F; i++) {
      const T = i / F, pl = n.tr.place[k](T);
      A.wind = n.tr.wind(T).wind;
      const { P, vis } = A.at(T, T);
      if (pl.alpha < 0.5) { prev = null; win = []; onSince = null; continue; }
      S.frames++;
      const an = A._anchors(P), cur = { ...Object.fromEntries(ch.map(c => [c, P[c]])), hx: an.head[0], hy: an.head[1], x: pl.x, alpha: pl.alpha, breath: P.breath, T };
      if (prev) {
        for (const c of ch) { const d = Math.abs(cur[c] - prev[c]); if (d > S.maxD[c]) { S.maxD[c] = d; S.worst[c] = T; } }
        const dh = Math.hypot(cur.hx - prev.hx, cur.hy - prev.hy); if (dh > S.maxD.head) { S.maxD.head = dh; S.worst.head = T; }
        for (const c of ['x', 'alpha']) { const d = Math.abs(cur[c] - prev[c]); if (d > S.maxD[c]) { S.maxD[c] = d; S.worst[c] = T; } }
      }
      prev = cur;
      S.minPitch = Math.min(S.minPitch ?? 0, cur.pitch);
      for (const c of ch) if (Math.abs(cur[c]) > Math.abs(S.range[c])) { S.range[c] = cur[c]; S.worst['r' + c] = T; }
      // frozen idle over 2 s
      win.push(cur); while (win.length && T - win[0].T > 2) win.shift();
      if (T - win[0].T >= 1.95) {
        const r = (key) => Math.max(...win.map(w => w[key])) - Math.min(...win.map(w => w[key]));
        if (Math.hypot(r('hx'), r('hy')) < 0.6 && r('breath') < 0.15) { S.frozen++; S.worst.frozen ??= T; }
      }
      // blinks
      if (onSince === null) onSince = T;
      if (vis.eyes !== 'open' && eyesPrev === 'open') lastBlink = T;
      eyesPrev = vis.eyes;
      const ref = Math.max(lastBlink ?? -1, onSince);
      if (vis.expr !== 'happy' && T - ref > S.blinkGap) { S.blinkGap = T - ref; S.worst.blink = T; }
      if (vis.expr === 'happy') lastBlink = T;
      // hair vs head
      S.hair.push(P.hair.L[0]); S.headX.push(an.head[0]);
      S.mouths.push(vis.mouth);
    }
    // hair: rms of the side lock's swing, and how far its tip trails the head: the lag (0–500 ms) at which the
    // tip's sideways path best matches the head's own (both with the slow drift taken out)
    const hp = a => a.map((x, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 15); j <= Math.min(a.length - 1, i + 15); j++) { s += a[j]; c++; } return x - s / c; });
    const hd = hp(S.headX), tip = hp(S.headX.map((x, i) => x + S.hair[i])), N = hd.length, h = S.hair;
    const rms = Math.sqrt(h.reduce((a, b) => a + b * b, 0) / Math.max(1, N));
    let best = -1e9, lag = 0;
    for (let L = 0; L <= 15; L++) { let s = 0, sa = 0, sb = 0; for (let i = L; i < N; i++) { s += hd[i - L] * tip[i]; sa += hd[i - L] ** 2; sb += tip[i] ** 2; } const r = s / Math.sqrt(sa * sb + 1e-9); if (r > best) { best = r; lag = L; } }
    S.hairRms = rms; S.hairLagMs = lag / F * 1000;
    delete S.hair; delete S.headX;
    // lip flap per spoken line
    S.lines = [];
    for (const sp of A.speech) {
      let changes = 0, last = null, open = 0, cnt = 0;
      for (let T = sp.t0; T < sp.t1; T += 1 / F) { const m = A.mouthAt(T); if (last !== null && m !== last) changes++; last = m; cnt++; if (m !== 'rest') open++; }
      S.lines.push({ t0: sp.t0, rate: changes / Math.max(0.3, sp.t1 - sp.t0), open: open / Math.max(1, cnt) });
    }
    delete S.mouths;
    // anticipation on holds: the first 0.15 s of each hold change must move against the change
    S.holds = [];
    for (const c of A.cues.filter(c => ['tilt', 'lean', 'turn', 'down', 'up', 'reset'].includes(c.act))) {
      const a = A.hold(c.t), b = A.hold(c.t + 0.12), z = A.hold(c.t + 1.2);
      let main = null, m = 0; for (const q of ch) { const d = z[q] - a[q]; if (Math.abs(d) > Math.abs(m)) { m = d; main = q; } }
      if (Math.abs(m) < 1) continue;
      S.holds.push({ t: c.t, act: c.act, ch: main, change: m, counter: (b[main] - a[main]) * Math.sign(m) < 0 });
    }
    out.actors[k] = S;
  }
  // camera + fade
  let pc = null; const C = { zoom: 0, fx: 0, x: 0, y: 0, fade: 0, worst: {} };
  for (let i = 0; i <= D * F; i++) {
    const T = i / F, c = n.tr.cam(T), f = n.tr.fade(T).fade;
    if (pc && f < 0.98 && pc.f < 0.98) for (const q of ['zoom', 'fx', 'x', 'y']) { const d = Math.abs(c[q] - pc[q]); if (d > C[q]) { C[q] = d; C.worst[q] = T; } }
    if (pc) { const d = Math.abs(f - pc.f); if (d > C.fade) { C.fade = d; C.worst.fade = T; } }
    pc = { ...c, f };
  }
  out.cam = C;
  return out;
}, LIM);

for (const [k, S] of Object.entries(R.actors)) {
  const m = S.maxD;
  console.log(`${k}: ${S.frames} frames on screen`);
  console.log(`  max per-frame: yaw ${m.yaw.toFixed(2)}° pitch ${m.pitch.toFixed(2)}° roll ${m.roll.toFixed(2)}° lean ${m.lean.toFixed(2)}° turn ${m.bodyTurn.toFixed(2)} · head ${m.head.toFixed(1)} px · place ${m.x.toFixed(3)} · alpha ${m.alpha.toFixed(2)}`);
  console.log(`  idle: ${S.frozen} frozen frames · longest without a blink ${S.blinkGap.toFixed(1)} s · hair rms ${S.hairRms.toFixed(2)} px, lag ${S.hairLagMs.toFixed(0)} ms`);
  const rates = S.lines.map(l => l.rate);
  if (rates.length) console.log(`  lip flap: ${rates.length} lines · ${Math.min(...rates).toFixed(1)}–${Math.max(...rates).toFixed(1)} changes/s · open ${(100 * S.lines.reduce((a, l) => a + l.open, 0) / rates.length).toFixed(0)}% of the time`);
  const JL = { yaw: 18, pitch: 12, roll: 10, lean: 4, bodyTurn: 2.5 };
  console.log(`  range: ${Object.entries(S.range).map(([c, v]) => `${c} ${v.toFixed(1)}/${JL[c]}`).join(' · ')}`);
  if (S.minPitch < -7) fails.push(`${k}: chin lifted ${S.minPitch.toFixed(1)}° past −7 (the painting has nothing under the chin)`);
  for (const c in JL) if (Math.abs(S.range[c]) > JL[c]) fails.push(`${k}: ${c} ${S.range[c].toFixed(1)} past the limit ${JL[c]} at ${S.worst['r' + c].toFixed(1)} s`);
  console.log(`  holds: ${S.holds.length} · with anticipation ${S.holds.filter(h => h.counter).length}`);
  for (const c of ['yaw', 'pitch', 'roll', 'lean', 'bodyTurn', 'head', 'x', 'alpha']) if (m[c] > LIM[c]) fails.push(`${k}: teleport in ${c} (${m[c].toFixed(2)} at ${S.worst[c].toFixed(2)} s, limit ${LIM[c]})`);
  if (S.frozen) fails.push(`${k}: frozen idle (${S.frozen} frames, first at ${S.worst.frozen.toFixed(1)} s)`);
  if (S.blinkGap > 9) fails.push(`${k}: no blink for ${S.blinkGap.toFixed(1)} s (to ${S.worst.blink.toFixed(1)} s)`);
  if (S.hairRms < 0.4 || S.hairLagMs < 33) fails.push(`${k}: hair does not trail the head (rms ${S.hairRms.toFixed(2)} px, lag ${S.hairLagMs.toFixed(0)} ms)`);
  for (const l of S.lines) if (l.rate < 3 || l.rate > 11) fails.push(`${k}: lip flap ${l.rate.toFixed(1)}/s on the line at ${l.t0.toFixed(1)} s`);
  for (const h of S.holds) if (!h.counter) fails.push(`${k}: '${h.act}' at ${h.t.toFixed(1)} s has no anticipation`);
}
const C = R.cam;
console.log(`camera: max per-frame zoom ${C.zoom.toFixed(4)} · focus ${C.fx.toFixed(1)} px · pan ${C.x.toFixed(3)} / ${C.y.toFixed(3)} · fade ${C.fade.toFixed(3)}`);
if (C.zoom > LIM.zoom) fails.push(`camera zoom jumps ${C.zoom.toFixed(3)} at ${C.worst.zoom.toFixed(2)} s`);
if (C.fx > LIM.fx) fails.push(`camera focus jumps ${C.fx.toFixed(1)} px at ${C.worst.fx.toFixed(2)} s`);
if (C.x > LIM.cam || C.y > LIM.cam) fails.push(`camera pan jumps at ${(C.worst.x ?? C.worst.y).toFixed(2)} s`);
if (C.fade > 0.2) fails.push(`fade jumps ${C.fade.toFixed(2)} at ${C.worst.fade.toFixed(2)} s`);

await browser.close(); srv.close();
if (fails.length) { console.log('\nFAIL'); for (const f of fails) console.log('  ' + f); process.exit(1); }
console.log('\nPASS');
