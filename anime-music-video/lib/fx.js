// anime-music-video · fx.js — the effects animator's kit, drawn as flat shapes the way TV anime draws them (never
// photographic): fire as yellow / orange / red shapes with thin dark-red flow lines, black-and-red spark bolts, shock rings,
// slashes, debris, cel smoke, rain, snow, embers, petals, an aura of flame along a body. Every function is a pure function
// of (t, seed); most change on twos by themselves (pass t, they quantise it), so effects never sizzle between frames.
import { clamp, lerp, rng, hash, noise2, TAU, rgba, mix, smoothPath, lengths, along, trace, resample } from './core.js';
import { taper, outline, cel, glow, INK, ring } from './ink.js';

export const FIRE = { rim: '#d8290a', body: '#f2650e', amber: '#fb9c22', hot: '#ffe92e', core: '#fffab0', ink: '#641608' };
export const BLUEFIRE = { rim: '#12209c', body: '#1f55e6', amber: '#33a4ff', hot: '#8ef0ff', core: '#f2ffff', ink: '#0b1150' };
export const GOLDFIRE = { rim: '#b8580a', body: '#f39a1c', amber: '#ffc24a', hot: '#fff08a', core: '#fffde6', ink: '#5a2606' };
const tw = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;
// a travelling flame lick: rises slowly, falls fast (a tongue pointing along the travel)
const tooth = x => { const f = x - Math.floor(x); return f < .7 ? Math.pow(f / .7, 1.6) : 1 - (f - .7) / .3; };

// a band along a centreline: half widths hw(u) per side, licked edges travelling toward the tip
function band(C, hw, t, seed, pitch, lick, speed) {
  const L = lengths(C), T = L[L.length - 1] || 1, left = [], right = [];
  for (let i = 0; i < C.length; i++) {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, u = L[i] / T;
    const lk = (k) => 1 + lick * (tooth((L[i] - t * speed) / pitch + k * .37 + hash(seed, k) * 3) - .45) * Math.min(1, u * 4);
    const w = hw(u), wl = w * lk(1), wr = w * lk(2);
    left.push([C[i][0] - dy / d * wl, C[i][1] + dx / d * wl]); right.push([C[i][0] + dy / d * wr, C[i][1] - dx / d * wr]);
  }
  return left.concat(right.reverse());
}
// fire running along path P (start → tip). w = half width at the belly (px), t seconds. o: pal, speed (px/s), lick (0..1),
// islands (0..1), ink (true), sway (px)
export function flame(ctx, P, w, t, o = {}) {
  if (!(w > .5) || !P || P.length < 2) return;   // a fading flame of zero width draws nothing (and must not loop)
  const pal = o.pal || FIRE, s = o.seed || 1, tt = tw(t, o.fps || 12), sp = o.speed ?? 420, pitch = o.pitch || Math.max(30, w * 1.6);
  // the centre line sways (seeded noise), denser for a smooth outline
  const C0 = resample(smoothPath(P, 6), 40), L = lengths(C0), T = L[L.length - 1] || 1;
  const C = C0.map((p, i) => { const u = L[i] / T, a = C0[Math.max(0, i - 1)], b = C0[Math.min(C0.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, sw = (noise2(u * 3 - tt * 2.2, s * 3.7) - .5) * 2 * (o.sway ?? w * .6) * u; return [p[0] - dy / d * sw, p[1] + dx / d * sw]; });
  const prof = o.prof || (u => Math.pow(Math.sin(Math.PI * Math.min(1, .08 + u * .92)), .55) * (1 - .55 * u));
  const lick = o.lick ?? .55;
  ctx.save(); ctx.lineJoin = 'round';
  const outer = band(C, u => w * prof(u) * 1.12 + 3, tt, s + 3, pitch * .9, lick * 1.1, sp * .9);
  ctx.fillStyle = pal.rim; trace(ctx, outer); ctx.fill();
  const body = band(C, u => w * prof(u), tt, s, pitch, lick, sp);
  ctx.fillStyle = pal.hot; trace(ctx, body); ctx.fill(); ctx.save(); trace(ctx, body); ctx.clip();
  // orange islands drifting toward the tip, amber folds inside them
  const n = Math.max(2, Math.round((o.islands ?? 1) * T / (w * 1.6)));
  for (let k = 0; k < n; k++) {
    const ph = ((k / n + tt * sp / T * .8 + hash(s, k) * .3) % 1), a0 = clamp(ph - .18), a1 = clamp(ph + .12 + hash(s, k, 2) * .1);
    if (a1 - a0 < .06) continue;
    const off = (hash(s, k, 3) - .5) * .9, seg = []; for (let j = 0; j <= 10; j++) { const u = a0 + (a1 - a0) * j / 10, q = along(C, u, L); seg.push([q.p[0] - q.t[1] * off * w * prof(u), q.p[1] + q.t[0] * off * w * prof(u)]); }
    const isl = band(seg, u => w * .42 * prof(a0 + (a1 - a0) * u) * Math.sin(Math.PI * u), tt, s * 7 + k, pitch * .6, .4, sp * .3);
    ctx.fillStyle = hash(s, k, 4) < .75 ? pal.body : pal.amber; trace(ctx, isl); ctx.fill();
    if (o.ink !== false) { ctx.strokeStyle = pal.ink; ctx.lineWidth = Math.max(.8, w * .035); ctx.setLineDash([w * .5, w * .25]); ctx.lineDashOffset = k * 7; trace(ctx, isl); ctx.stroke(); ctx.setLineDash([]); }
  }
  // the white-hot core near the root
  const core = band(C.slice(0, Math.ceil(C.length * .45)), u => w * .32 * Math.sin(Math.PI * Math.min(1, .1 + u)), tt, s + 9, pitch * .7, .3, sp * .5);
  ctx.fillStyle = pal.core; trace(ctx, core); ctx.fill();
  ctx.restore();
  if (o.ink !== false) { ctx.strokeStyle = pal.ink; ctx.lineWidth = Math.max(.8, w * .03); trace(ctx, body); ctx.stroke(); }
  ctx.restore();
  if (o.light !== false) glow(ctx, C[0][0], C[0][1], w * 3, pal.amber, .45);
}
// a column / bonfire of several flames rising from a base line (x0..x1 at y), height h
export function bonfire(ctx, x0, x1, y, h, t, o = {}) {
  const n = o.n || Math.max(3, Math.round((x1 - x0) / (h * .25))), s = o.seed || 1;
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + .5) / n) + (hash(s, i) - .5) * (x1 - x0) / n, hh = h * (.55 + .45 * Math.sin(Math.PI * (i + .5) / n)) * (.8 + .4 * hash(s, i, 1));
    flame(ctx, [[x, y], [x + (hash(s, i, 2) - .5) * h * .2, y - hh * .5], [x + (hash(s, i, 3) - .5) * h * .35, y - hh]], h * .13 * (.8 + .4 * hash(s, i, 4)), t + i * .13, { ...o, seed: s * 10 + i, light: i % 2 === 0 });
  }
}
// an aura of small flames standing on a list of screen points (e.g. a body's outline), height h, rising toward `up`
export function aura(ctx, pts, h, t, o = {}) {
  const up = o.up || [0, -1], s = o.seed || 3;
  pts.forEach((p, i) => { if (hash(s, i) > (o.density ?? .55)) return; const hh = h * (.5 + hash(s, i, 1)), d = [up[0] * hh + (hash(s, i, 2) - .5) * hh * .5, up[1] * hh]; flame(ctx, [p, [p[0] + d[0] * .5, p[1] + d[1] * .5], [p[0] + d[0], p[1] + d[1]]], hh * .16, t + hash(s, i, 3), { ...o, seed: s + i, light: false, islands: .5 }); });
}

// spark bolts: angular black bolts edged in a hot colour, bursting from (x, y) — the hit that lands just right.
// k 0..1 = how far into the burst (they grow fast, hold, break up). o: col (edge), core (ink), n, r (reach px)
export function bolts(ctx, x, y, r, k, o = {}) {
  const R = rng(o.seed || 5), n = o.n || 9, col = o.col || '#ff2440', core = o.core || '#08050a', grow = clamp(k * 3.5), fade = clamp((k - .55) / .45);
  ctx.save(); ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const a0 = (i + R() * .7) / n * TAU, reach = r * (.55 + R() * .6) * grow, P = [[x, y]]; let a = a0, d = 0;
    while (d < reach) { const st = reach * (.12 + R() * .16); d += st; a += (R() - .5) * 1.3; P.push([x + Math.cos(a0) * d + Math.cos(a) * st * .4, y + Math.sin(a0) * d + Math.sin(a) * st * .4]); }
    const w = r * .05 * (1 - fade) * (.6 + R() * .8);
    if (w < .3) continue;
    ctx.strokeStyle = col; ctx.lineWidth = w * 2.6; trace(ctx, P, false); ctx.stroke();
    ctx.strokeStyle = core; ctx.lineWidth = w; trace(ctx, P, false); ctx.stroke();
    // forks
    for (let j = 2; j < P.length - 1; j += 2) { const q = P[j], fa = a0 + (R() - .5) * 2, fl = reach * .25 * R(); const F = [q, [q[0] + Math.cos(fa) * fl, q[1] + Math.sin(fa) * fl]]; ctx.strokeStyle = col; ctx.lineWidth = w * 1.3; trace(ctx, F, false); ctx.stroke(); ctx.strokeStyle = core; ctx.lineWidth = w * .5; trace(ctx, F, false); ctx.stroke(); }
  }
  ctx.restore();
  if (k < .3) glow(ctx, x, y, r * .7, col, .8 * (1 - k / .3));
}
// a shock ring: an ellipse that expands and thins (ry = rx · squash for a ring on the ground)
export function shock(ctx, x, y, r, k, o = {}) {
  if (k <= 0 || k >= 1) return;
  const rr = r * (.15 + .85 * Math.pow(k, .45)), w = r * .08 * (1 - k), sq = o.squash ?? 1, col = o.col || '#fff6e0';
  ctx.save(); ctx.lineWidth = w + 2.5; ctx.strokeStyle = o.ink || INK; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * sq, o.rot || 0, 0, TAU); ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
}
// a slash: a crescent arc drawn on in a frame or two, then thinning away. arc from angle a0 to a1 around (x, y), radius r
export function slash(ctx, x, y, r, a0, a1, k, o = {}) {
  if (k <= 0 || k >= 1) return;
  const head = clamp(k * 4), tail = clamp((k - .25) / .75), P = [];
  for (let i = 0; i <= 24; i++) { const u = lerp(tail, head, i / 24), a = lerp(a0, a1, u); P.push([x + Math.cos(a) * r, y + Math.sin(a) * r * (o.squash ?? 1)]); }
  taper(ctx, P, r * .06 * (1 - tail * .6), o.ink || INK, { head: .3 });
  taper(ctx, P, r * .035 * (1 - tail * .6), o.col || '#ffffff', { head: .3 });
}
// debris: chunks thrown from (x, y) at t0 with gravity; each a small cel polygon spinning. o: n, power (px/s), g, col, size
export function debris(ctx, x, y, t, o = {}) {
  if (t < 0) return; const R = rng(o.seed || 7), n = o.n || 14, g = o.g ?? 1400, tt = tw(t);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (R() - .5) * (o.spread ?? 2.4), v = (o.power || 700) * (.4 + R() * .8), sz = (o.size || 18) * (.4 + R()), spin = (R() - .5) * 14;
    const px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + .5 * g * tt * tt; if (o.floor && py > o.floor) continue;
    const sh = Array.from({ length: 5 }, (_, j) => { const b = j / 5 * TAU + spin * tt + R() * .5, rr = sz * (.6 + R() * .5); return [px + Math.cos(b) * rr, py + Math.sin(b) * rr]; });
    ctx.lineWidth = Math.max(1, sz * .12); ctx.strokeStyle = INK; trace(ctx, sh); ctx.stroke(); cel(ctx, sh, o.col || '#8a8078', o.sh || '#4a423e', [-.6, -.8], sz * .35);
  }
}
// cel smoke: a cluster of puffs that grows, drifts and thins out (two tones, inked). k 0..1 life
export function smoke(ctx, x, y, r, k, o = {}) {
  if (k <= 0 || k >= 1) return;
  const R = rng(o.seed || 2), n = o.n || 7, col = o.col || '#c8c0b8', sh = o.sh || '#7c7480', grow = .4 + .6 * Math.pow(k, .5), fade = clamp((k - .6) / .4);
  ctx.save(); ctx.globalAlpha = 1 - fade;
  const puffs = Array.from({ length: n }, (_, i) => { const a = R() * TAU, d = r * .6 * R() * grow; return ring(x + Math.cos(a) * d + (o.drift?.[0] || 0) * k, y + Math.sin(a) * d * .6 + (o.drift?.[1] ?? -r * .5) * k, r * (.35 + R() * .3) * grow, .1, i + (o.seed || 2) * 9, 18); });
  ctx.lineWidth = Math.max(1, r * .03); ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round';
  for (const p of puffs) { trace(ctx, p); ctx.stroke(); }
  cel(ctx, puffs, col, sh, o.light || [-.6, -.8], r * .18);
  ctx.restore();
}
// weather across a box [x, y, w, h], pure functions of t
export function rain(ctx, box, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 4), n = o.n || 220, ang = o.ang ?? .18, len = o.len || 60, sp = o.speed || 2200;
  ctx.save(); ctx.strokeStyle = o.col || 'rgba(210,225,255,.55)'; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, ph = (R() + t * sp / h) % 1, py = y + ph * (h + len) - len, z = .4 + R() * .8;
    ctx.lineWidth = z * (o.w || 1.6); ctx.beginPath(); ctx.moveTo(px - ang * len * z * .5 + ang * py * .2, py); ctx.lineTo(px + ang * len * z * .5 + ang * py * .2, py + len * z); ctx.stroke();
  }
  ctx.restore();
}
export function snow(ctx, box, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 6), n = o.n || 140;
  ctx.save(); ctx.fillStyle = o.col || '#ffffff';
  for (let i = 0; i < n; i++) { const z = .4 + R(), sp = 60 * z, ph = (R() + t * sp / h) % 1, px = x + ((R() * w + Math.sin(t * .8 + i) * 30 * z) % w + w) % w, py = y + ph * h, r = 2.2 * z * (o.size || 1); ctx.globalAlpha = .5 + .5 * z / 1.4; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// embers rising from a box, flickering (on twos)
export function embers(ctx, box, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 8), n = o.n || 60, tt = tw(t);
  for (let i = 0; i < n; i++) {
    const ph = (R() + tt * (.15 + R() * .25)) % 1, px = x + R() * w + Math.sin(tt * 2 + i) * 20 * ph, py = y + h - ph * h, sz = (o.size || 3) * (.5 + R()) * (1 - ph * .6);
    const on = hash(i, Math.floor(tt * 12)) > .2; if (!on) continue;
    ctx.fillStyle = o.col || '#ffd25a'; ctx.beginPath(); ctx.arc(px, py, sz, 0, TAU); ctx.fill(); glow(ctx, px, py, sz * 5, o.glow || '#ff8a2a', .35);
  }
}
export function petals(ctx, box, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 12), n = o.n || 40;
  for (let i = 0; i < n; i++) {
    const sp = .08 + R() * .08, ph = (R() + t * sp) % 1, px = x + ((R() * w + t * (o.wind ?? 120) * (.5 + R())) % w + w) % w, py = y + ph * h, s = (o.size || 9) * (.6 + R() * .6), rot = t * (1 + R() * 3) + i;
    ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.scale(1, Math.abs(Math.sin(rot * 1.3)) * .8 + .2);
    ctx.fillStyle = o.col || '#ffc9d6'; ctx.beginPath(); ctx.ellipse(0, 0, s, s * .55, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
}
// motes / spirit lights drifting, softly glowing
export function motes(ctx, box, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 21), n = o.n || 30;
  for (let i = 0; i < n; i++) { const px = x + R() * w + Math.sin(t * .6 + i * 1.7) * 30, py = y + ((R() * h - t * (12 + R() * 20)) % h + h) % h, s = (o.size || 4) * (.5 + R()); glow(ctx, px, py, s * 6, o.col || '#ffe7a8', .5); ctx.fillStyle = o.core || '#fffbe8'; ctx.beginPath(); ctx.arc(px, py, s * .6, 0, TAU); ctx.fill(); }
}
// a glowing orb (energy ball): cel layers + glow, pulsing on twos
export function orb(ctx, x, y, r, t, o = {}) {
  const pal = o.pal || BLUEFIRE, k = 1 + .06 * Math.sin(tw(t) * 22);
  glow(ctx, x, y, r * 3.2, pal.amber, .7);
  const L = [[r * 1.15 * k, pal.rim], [r * k, pal.body], [r * .72 * k, pal.amber], [r * .45 * k, pal.hot], [r * .22, pal.core]];
  for (const [rr, c] of L) { ctx.fillStyle = c; trace(ctx, ring(x, y, rr, .07, Math.floor(tw(t) * 12) + rr | 0, 24)); ctx.fill(); }
}
