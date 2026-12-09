// flash-step-arena · fx.js — the drawn effects. Everything that gives light goes on the emit layer (drawn with
// 'lighter' on black, then bloomed by gpu.js); everything that is matter (splinters, ash, leaves, decals, shadows) goes on
// the base layer. Each helper takes a view (cam.js) so the same call can draw into the mirrored reflection layer.
// Every particle lives by the clock time it was born with and its own seed — never by the state of what made it — so
// nothing pops between frames (OWNER-FEEDBACK: "an effect lives by the clock time of what made it").
import { clamp, lerp, v3, rgba, mix, hash, TAU, rng } from './core.js';

// ---------- light (emit layer) ----------
// a glowing polyline: a wide soft pass, a mid pass and a hot core
export function glowLine(ctx, P, w, col, a = 1, core = '#ffffff') {
  if (!P || P.length < 2) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); };
  ctx.strokeStyle = rgba(col, .16 * a); ctx.lineWidth = w * 4; path(); ctx.stroke();
  ctx.strokeStyle = rgba(col, .5 * a); ctx.lineWidth = w * 1.6; path(); ctx.stroke();
  ctx.strokeStyle = rgba(core, .9 * a); ctx.lineWidth = Math.max(.6, w * .45); path(); ctx.stroke();
  ctx.restore();
}
// a tapered glowing ribbon through screen points (thick in the middle or at the head)
export function ribbon(ctx, P, w, col, a = 1, o = {}) {
  const n = P.length; if (n < 2) return;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, u = i / (n - 1);
    const k = o.head ? Math.pow(u, .7) : Math.sin(Math.PI * u) ** .6, ww = w * k;
    L.push([P[i][0] - dy / l * ww, P[i][1] + dx / l * ww]); R.push([P[i][0] + dy / l * ww, P[i][1] - dx / l * ww]);
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fill = (s, al, c) => { ctx.fillStyle = rgba(c, al); ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (let i = 0; i < n; i++) ctx.lineTo(lerp(P[i][0], L[i][0], s), lerp(P[i][1], L[i][1], s)); for (let i = n - 1; i >= 0; i--) ctx.lineTo(lerp(P[i][0], R[i][0], s), lerp(P[i][1], R[i][1], s)); ctx.closePath(); ctx.fill(); };
  fill(1.9, .12 * a, col); fill(1, .42 * a, col); fill(.35, .85 * a, o.core || '#ffffff');
  ctx.restore();
}
// a saber ribbon: the band swept by the blade (guard→tip lines over the last moments), fading with age
export function bladeSweep(ctx, v, samples, col, a = 1) {
  const n = samples.length; if (n < 2) return;
  const S = samples.map(s => [v.p(s.g), v.p(s.tip), s.age]); if (S.some(s => !s[0] || !s[1])) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n - 1; i++) {
    const [g0, t0, a0] = S[i], [g1, t1, a1] = S[i + 1], k = (1 - (a0 + a1) / 2) ** 1.6 * a;
    if (k <= .01) continue;
    const grd = ctx.createLinearGradient(lerp(g0[0], g1[0], .5), lerp(g0[1], g1[1], .5), lerp(t0[0], t1[0], .5), lerp(t0[1], t1[1], .5));
    grd.addColorStop(0, rgba(col, 0)); grd.addColorStop(.55, rgba(col, .35 * k)); grd.addColorStop(.92, rgba(mix(col, '#ffffff', .6), .9 * k)); grd.addColorStop(1, rgba('#ffffff', .9 * k));
    ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.lineTo(g1[0], g1[1]); ctx.closePath(); ctx.fill();
  }
  // the hot edge along the tip path
  const tp = S.map(s => s[1]); ctx.restore();
  glowLine(ctx, tp, 2.2, col, a * .9);
}
// jagged arcs between two screen points (chakra crackle, lightning): seeded, re-rolled `hz` times a second
export function arc(ctx, a, b, seed, t, o = {}) {
  const hz = o.hz ?? 24, s = Math.floor(t * hz), R = rng(seed * 977 + s * 13 + 1), n = o.n ?? 10, amp = o.amp ?? .18;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const P = [a]; let off = 0;
  for (let i = 1; i < n; i++) { off = off * .45 + (R() - .5) * L * amp; const u = i / n; P.push([a[0] + dx * u + nx * off * Math.sin(Math.PI * u), a[1] + dy * u + ny * off * Math.sin(Math.PI * u)]); }
  P.push(b);
  glowLine(ctx, P, o.w ?? 1.6, o.col || '#5fe6ff', o.a ?? 1, o.core);
  if (o.branch) for (let k = 0; k < o.branch; k++) {
    const i = 2 + Math.floor(R() * (n - 3)), p = P[i], ang = Math.atan2(dy, dx) + (R() - .5) * 2.2, len = L * (.12 + R() * .2);
    arc(ctx, p, [p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len], seed + 31 * (k + 1), t, { ...o, branch: 0, n: 5, w: (o.w ?? 1.6) * .6, a: (o.a ?? 1) * .7 });
  }
}
// a soft light blob (lantern windows, flashes)
export function glow(ctx, x, y, r, col, a = 1) {
  if (!(r > 0) || !(a > 0) || !Number.isFinite(x + y + r)) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(.35, rgba(col, a * .35)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
// a ring on the ground (shockwave, charge level), drawn as a projected ellipse band
export function groundRing(ctx, v, c, R, w, col, a = 1) {
  const n = 48, P = []; for (let i = 0; i <= n; i++) { const t = i / n * TAU; P.push(v.p([c[0] + Math.cos(t) * R, .02, c[2] + Math.sin(t) * R])); }
  if (P.some(p => !p)) return; glowLine(ctx, P, w, col, a);
}
// a brush-weight glyph with a glow (seal names, cut marks); font stack falls back to any CJK serif
export function glyph(ctx, s, x, y, size, col, a = 1, o = {}) {
  if (a <= .01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `${o.weight || 900} ${size}px ${o.font || '"Noto Serif CJK JP","Hiragino Mincho ProN","Yu Mincho","Source Han Serif",serif'}`;
  ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.sx) ctx.scale(o.sx, 1);
  ctx.shadowColor = col; ctx.shadowBlur = size * .35; ctx.fillStyle = rgba(col, .65 * a); ctx.fillText(s, 0, 0);
  ctx.shadowBlur = 0; ctx.fillStyle = rgba(mix(col, '#ffffff', .75), a); ctx.fillText(s, 0, 0);
  ctx.restore();
}
// speed / focus lines toward a point (screen), seeded per burst
export function focusLines(ctx, W, H, c, seed, a, col = '#ffffff') {
  const R = rng(seed); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, .5 * a);
  const D = Math.hypot(W, H);
  for (let i = 0; i < 70; i++) {
    const ang = R() * TAU, r0 = D * (.22 + R() * .18), r1 = D * .8, w = (1 + R() * 3) * D / 1500;
    ctx.beginPath(); ctx.moveTo(c[0] + Math.cos(ang) * r1 - Math.sin(ang) * w * 4, c[1] + Math.sin(ang) * r1 + Math.cos(ang) * w * 4); ctx.lineTo(c[0] + Math.cos(ang) * r0, c[1] + Math.sin(ang) * r0); ctx.lineTo(c[0] + Math.cos(ang) * r1 + Math.sin(ang) * w * 4, c[1] + Math.sin(ang) * r1 - Math.cos(ang) * w * 4); ctx.fill();
  }
  ctx.restore();
}

// ---------- matter (base layer) ----------
// a soft ground shadow under a body (projected ellipse, darker at the contact)
export function shadow(ctx, v, x, z, rx, rz, a = .5) {
  const c = v.p([x, 0, z]), e = v.p([x + rx, 0, z]), f = v.p([x, 0, z + rz]); if (!c || !e || !f) return;
  const RX = Math.hypot(e[0] - c[0], e[1] - c[1]), RY = Math.hypot(f[0] - c[0], f[1] - c[1]);
  ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, RY / RX);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, RX); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.55, `rgba(0,0,0,${a * .55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, RX, 0, TAU); ctx.fill(); ctx.restore();
}
// a decal on the ground: scorch (burnt ring), cut (a gouge line), soot
export function decal(ctx, v, d, age) {
  const a = clamp(1 - (age - d.life * .6) / (d.life * .4)) * (d.a ?? 1); if (a <= 0) return;
  if (d.kind === 'scorch') {
    const P = []; for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, r = d.r * (.75 + hash(d.seed, i) * .4); P.push(v.p([d.x + Math.cos(t) * r, .005, d.z + Math.sin(t) * r])); }
    if (P.some(p => !p)) return;
    const c = v.p([d.x, 0, d.z]); const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], Math.hypot(P[0][0] - c[0], P[0][1] - c[1]) * 1.2);
    g.addColorStop(0, `rgba(8,5,4,${.75 * a})`); g.addColorStop(.7, `rgba(12,8,6,${.45 * a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (const p of P) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill();
  } else if (d.kind === 'cut') {
    const A = v.p([d.x, .004, d.z]), B = v.p([d.x2, .004, d.z2]); if (!A || !B) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(6,8,12,${.6 * a})`; ctx.lineWidth = d.w || 3; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    ctx.strokeStyle = `rgba(160,190,210,${.12 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(A[0], A[1] + 1.5); ctx.lineTo(B[0], B[1] + 1.5); ctx.stroke(); ctx.restore();
  }
}
// debris: splinters, ash flakes, chips — born with a seed and a time; a pure function of age (no state)
export function debrisAt(p, age) {
  const g = p.g ?? 9.8, T = Math.max(0, age);
  // ballistic until it lands, then a short slide to rest
  const tl = p.vy > 0 ? (p.vy + Math.sqrt(p.vy * p.vy + 2 * g * p.y)) / g : Math.sqrt(2 * p.y / g);
  if (T < tl) return { x: p.x + p.vx * T, y: p.y + p.vy * T - .5 * g * T * T, z: p.z + p.vz * T, rot: p.rot + p.spin * T, rest: 0 };
  const s = Math.min(T - tl, .25), dec = s - s * s * 2;
  return { x: p.x + p.vx * (tl + dec * .3), y: 0, z: p.z + p.vz * (tl + dec * .3), rot: p.rot + p.spin * tl, rest: 1 };
}
export function drawSplinter(ctx, v, p, age, col, lightK = 1) {
  const q = debrisAt(p, age), a = clamp(1 - (age - p.life * .7) / (p.life * .3)); if (a <= 0) return;
  const c = v.p([q.x, q.y + .01, q.z]); if (!c) return;
  const k = v.k(c[2]), L = p.len * k, W = Math.max(1, p.w * k);
  ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(q.rot); ctx.globalAlpha *= a;
  ctx.fillStyle = mix(col, '#1a120c', p.dark || 0); ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.lineTo(-L / 6, -W / 2); ctx.lineTo(L / 2, -W * .15); ctx.lineTo(L / 3, W / 2); ctx.closePath(); ctx.fill();
  if (lightK > 0) { ctx.fillStyle = rgba('#fff2d8', .12 * lightK); ctx.fillRect(-L / 3, -W / 2, L / 2, Math.max(.6, W * .25)); }
  ctx.restore();
}
