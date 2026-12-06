// anime-music-video · world.js — painted anime backgrounds. A set is BUILT in metres (boxes, slabs, poles, wires, lantern
// strings, signs) and seen through a Cam with true perspective, each face lit as a designed plane, then gone over with
// gouache dabs masked to the face and thin ink on the edges; skies and clouds are painted lobe by lobe. Paint a set once
// into a plate (Film.plate) for a fixed camera, or call it per frame for a moving one (sets are light enough).
//
//   const S = new Set3D();  S.box([x, y, z], [w, h, d], { col, windows: {...} });  S.pole(...); S.wire(...); S.lanterns(...)
//   paintSet(ctx, cam, S, { sun: [-.4, .8, -.4], sky: '#..', fog: ['#..', near, far], R })
//   sky(ctx, w, h, [[0, '#..'], [1, '#..']]); cumulus(ctx, x, y, w, h, pal, R); stars(ctx, w, h, R)
import { clamp, lerp, rng, hash, noise2, TAU, rgba, mix, vary, shade, v3, trace, smoothPath } from './core.js';
import { taper, glow, INK } from './ink.js';

// ---------------------------------------------------------------- brushes
// a gouache dab: a short bristled stroke (flat brush), seeded
export function dab(ctx, x, y, len, w, ang, col, R, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = a; ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-len / 2, -w / 2); ctx.quadraticCurveTo(0, -w * (.6 + R() * .2), len / 2, -w * .3); ctx.lineTo(len / 2 + w * .3, w * .2); ctx.quadraticCurveTo(0, w * (.55 + R() * .2), -len / 2, w / 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// fill a polygon with gouache: a base coat, then dabs of nearby values following an angle
export function gouache(ctx, poly, col, R, o = {}) {
  ctx.save(); trace(ctx, poly); ctx.fillStyle = col; ctx.fill(); ctx.clip();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const area = (x1 - x0) * (y1 - y0), sz = o.size || clamp(Math.sqrt(area) * .08, 6, 40), n = Math.min(o.max || 260, Math.round(area / (sz * sz) * (o.density ?? 1.1)));
  for (let i = 0; i < n; i++) dab(ctx, x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), sz * (1 + R()), sz * (.35 + R() * .3), (o.ang ?? 0) + (R() - .5) * .5, vary(col, R, o.vary ?? .05), R, .55 + R() * .4);
  if (o.grad) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(o.grad[0], o.grad[2] ?? .25)); g.addColorStop(1, rgba(o.grad[1], o.grad[2] ?? .25)); ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
  ctx.restore();
}

// ---------------------------------------------------------------- skies
export function sky(ctx, w, h, stops, R = rng(1), o = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, h); for (const [k, c] of stops) g.addColorStop(k, c); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // long horizontal brush bands (painted, not airbrushed)
  for (let i = 0; i < (o.bands ?? 60); i++) { const y = R() * h, k = y / h; let c = stops[0][1]; for (const [s, cc] of stops) if (s <= k) c = cc; dab(ctx, R() * w, y, w * (.15 + R() * .3), 8 + R() * 22, (R() - .5) * .03, vary(c, R, .03), R, .25); }
}
export function stars(ctx, w, h, R = rng(2), n = 260, o = {}) {
  for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h * (o.to ?? .7), s = Math.pow(R(), 3) * 2.4 + .4; ctx.fillStyle = rgba('#ffffff', .4 + R() * .6); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); if (s > 2) glow(ctx, x, y, s * 6, '#cfe0ff', .4); }
}
export function moon(ctx, x, y, r, col = '#fff6dc', o = {}) {
  glow(ctx, x, y, r * 6, o.glow || '#c8d8ff', .35); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (o.phase) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(x + r * o.phase, y - r * .1, r, 0, TAU); ctx.fill(); ctx.restore(); }
}
// a cumulus: hand-placed lobes, each with a crisp sun edge and a lost shadow edge, gone over with strokes that follow it.
// pal = { lit, mid, shadow, rim }, sun = screen direction to the sun
export function cumulus(ctx, x, y, w, h, pal, R = rng(3), o = {}) {
  const n = o.lobes || 9, sun = o.sun || [-.6, -.7], lobes = [];
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, top = Math.sin(Math.PI * u); lobes.push([x + (u - .5) * w * .9 + (R() - .5) * w * .08, y - top * h * (.35 + R() * .35), w / n * (.8 + R() * .7) * (.6 + top * .7)]); }
  lobes.push([x, y, w * .35]);
  // shadow mass, then the lit lobes offset toward the sun, then strokes
  ctx.save();
  ctx.fillStyle = pal.shadow; for (const [lx, ly, r] of lobes) { ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill(); }
  ctx.fillRect(x - w * .48, y - h * .05, w * .96, h * .2);
  ctx.fillStyle = pal.mid; for (const [lx, ly, r] of lobes) { ctx.beginPath(); ctx.arc(lx + sun[0] * r * .12, ly + sun[1] * r * .12, r * .92, 0, TAU); ctx.fill(); }
  ctx.fillStyle = pal.lit; for (const [lx, ly, r] of lobes) { ctx.beginPath(); ctx.arc(lx + sun[0] * r * .28, ly + sun[1] * r * .28, r * .7, 0, TAU); ctx.fill(); }
  for (let i = 0; i < (o.strokes ?? 50); i++) { const [lx, ly, r] = lobes[Math.floor(R() * lobes.length)], a = R() * TAU; dab(ctx, lx + Math.cos(a) * r * .7, ly + Math.sin(a) * r * .7, r * .5, r * .12, a + Math.PI / 2, vary(R() < .5 ? pal.lit : pal.mid, R, .04), R, .7); }
  if (pal.rim) { ctx.strokeStyle = pal.rim; ctx.lineWidth = 3; for (const [lx, ly, r] of lobes.slice(0, n)) { ctx.beginPath(); ctx.arc(lx, ly, r, Math.atan2(sun[1], sun[0]) - .9, Math.atan2(sun[1], sun[0]) + .9); ctx.stroke(); } }
  ctx.restore();
}
// a cloud sea / bank along y: many cumuli side by side
export function cloudBank(ctx, w, y, h, pal, R = rng(4), o = {}) { for (let x = -w * .05; x < w * 1.05; x += h * (1.1 + R() * .8)) cumulus(ctx, x, y + (R() - .5) * h * .2, h * (1.6 + R()), h * (.6 + R() * .5), pal, R, o); }
export function haze(ctx, w, h, col, y0, y1, a = .5) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, a)); ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0); ctx.fillStyle = rgba(col, a); ctx.fillRect(0, y1, w, h - y1); }
// a skyline of building silhouettes with lit windows, along baseY
export function skyline(ctx, w, baseY, R = rng(5), o = {}) {
  const col = o.col || '#1d1a2e', win = o.win || '#ffd890', hMax = o.h || 320;
  for (let x = -20; x < w + 20;) {
    const bw = 40 + R() * 120, bh = hMax * (.25 + R() * .75); ctx.fillStyle = vary(col, R, .03); ctx.fillRect(x, baseY - bh, bw, bh + 4);
    if (R() < .3) ctx.fillRect(x + bw * .4, baseY - bh - 30, 4, 30);
    for (let yy = baseY - bh + 10; yy < baseY - 8; yy += 14) for (let xx = x + 6; xx < x + bw - 8; xx += 11) if (R() < (o.lit ?? .25)) { ctx.fillStyle = rgba(win, .5 + R() * .5); ctx.fillRect(xx, yy, 5, 7); }
    x += bw + R() * 6;
  }
}

// ---------------------------------------------------------------- 3D sets
export class Set3D {
  constructor() { this.faces = []; this.lines = []; this.lights = []; this.items = []; }
  // an axis-aligned box: min corner p = [x, y, z], size s = [w, h, d]. o: col, roof, windows {cols, rows, lit, col, frame}, sign {face, col, text}
  box(p, s, o = {}) {
    const [x, y, z] = p, [w, h, d] = s, V = (a, b, c) => [x + a * w, y + b * h, z + c * d];
    const F = (pts, n, kind) => this.faces.push({ pts, n, col: kind === 'top' ? (o.roof || shade(o.col || '#8a8296', .15)) : o.col || '#8a8296', kind, o, box: { p, s } });
    F([V(0, 0, 0), V(1, 0, 0), V(1, 1, 0), V(0, 1, 0)], [0, 0, -1], 'front'); F([V(1, 0, 1), V(0, 0, 1), V(0, 1, 1), V(1, 1, 1)], [0, 0, 1], 'back');
    F([V(0, 0, 1), V(0, 0, 0), V(0, 1, 0), V(0, 1, 1)], [-1, 0, 0], 'left'); F([V(1, 0, 0), V(1, 0, 1), V(1, 1, 1), V(1, 1, 0)], [1, 0, 0], 'right');
    F([V(0, 1, 0), V(1, 1, 0), V(1, 1, 1), V(0, 1, 1)], [0, 1, 0], 'top');
    return this;
  }
  quad(pts, col, o = {}) { const a = v3.sub(pts[1], pts[0]), b = v3.sub(pts[2], pts[0]); this.faces.push({ pts, n: v3.norm(v3.cross(b, a)), col, kind: o.kind || 'quad', o }); return this; }
  ground(y, x0, x1, z0, z1, col, o = {}) { return this.quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], col, { kind: 'ground', ...o }); }
  pole(p, h, r = .08, col = '#3a3440') { this.items.push({ kind: 'pole', p, h, r, col }); return this; }
  wire(a, b, sag = .4, col = '#1a1620', w = .02) { this.lines.push({ a, b, sag, col, w }); return this; }
  // a string of paper lanterns hung between a and b: n lanterns, colour, lit 0..1
  lanterns(a, b, n = 8, o = {}) { this.wire(a, b, o.sag ?? .5, o.wire || '#2a2028'); for (let i = 1; i <= n; i++) { const k = i / (n + 1), q = v3.lerp(a, b, k); q[1] -= (o.sag ?? .5) * 4 * k * (1 - k) + .25; this.items.push({ kind: 'lantern', p: q, r: o.r || .22, col: o.col || '#ff6a3a', lit: o.lit ?? 1, i }); } return this; }
  light(p, col, r = 3, a = .6) { this.lights.push({ p, col, r, a }); return this; }
}
// paint a set through a camera. o: sun (world direction TO the sun), amb (0..1 ambient), fog [col, near, far], R, ink (line px),
// t (for flicker), lit (multiplies window / lantern light)
export function paintSet(ctx, cam, S, o = {}) {
  const R = o.R || rng(9), sun = v3.norm(o.sun || [-.4, .8, -.5]), amb = o.amb ?? .45, fog = o.fog, ink = o.ink ?? 1.4, t = o.t || 0, litK = o.lit ?? 1;
  const items = [];
  for (const f of S.faces) {
    const P = cam.projectPoly(f.pts); if (P.length < 3) continue;
    const c = v3.mul(f.pts.reduce((s, p) => v3.add(s, p), [0, 0, 0]), 1 / f.pts.length), view = v3.sub(cam.pos, c);
    if (f.kind !== 'ground' && f.kind !== 'quad' && v3.dot(view, f.n) <= 0) continue;   // back faces
    items.push({ type: 'face', f, P, z: f.kind === 'ground' ? 1e5 : Math.max(...P.map(q => q[2])) });
  }
  for (const it of S.items) { const q = cam.project(it.p); if (q[2] > .1) items.push({ type: it.kind, it, q, z: q[2] - .01 }); }
  items.sort((a, b) => b.z - a.z);
  const fogK = z => fog ? clamp((z - fog[1]) / (fog[2] - fog[1])) * (fog[3] ?? .85) : 0;
  for (const e of items) {
    if (e.type === 'face') {
      const { f, P } = e, poly = P.map(q => [q[0], q[1]]), lum = amb + (1 - amb) * Math.max(0, v3.dot(f.n, sun)), zf = P.reduce((s, q) => s + q[2], 0) / P.length;
      let col = mix(shade(f.col, (lum - .7) * .9), o.shadowTint || '#2a2450', (1 - lum) * .35); col = fog ? mix(col, fog[0], fogK(zf)) : col;
      gouache(ctx, poly, col, R, { size: clamp(Math.sqrt(Math.abs(polyArea2(poly))) * .06, 4, 30), max: 120, vary: .04, ang: f.kind === 'ground' ? 0 : Math.PI / 2 });
      if (f.o.windows && f.kind !== 'top') windows(ctx, cam, f, R, fog ? fogK(zf) : 0, fog?.[0], t, litK);
      if (f.o.sign && f.kind === f.o.sign.face) sign(ctx, cam, f, fog ? fogK(zf) : 0, fog?.[0], t);
      if (ink && f.kind !== 'ground') { ctx.strokeStyle = rgba(o.inkCol || '#1a1420', .55 * (1 - fogK(zf))); ctx.lineWidth = ink; ctx.lineJoin = 'round'; trace(ctx, poly); ctx.stroke(); }
    } else if (e.type === 'pole') {
      const { it } = e, a = cam.project(it.p), b = cam.project(v3.add(it.p, [0, it.h, 0])), w = Math.max(1, it.r * a[3]);
      taper(ctx, [[a[0], a[1]], [b[0], b[1]]], w, fog ? mix(it.col, fog[0], fogK(a[2])) : it.col, { prof: () => 1 });
    } else if (e.type === 'lantern') {
      const { it, q } = e, r = it.r * q[3], fl = .85 + .15 * noise2(t * 3 + it.i, it.i), lk = it.lit * litK * fl;
      if (r < .5) continue;
      glow(ctx, q[0], q[1], r * 7 * lk, it.col, .55 * lk);
      ctx.fillStyle = mix(mix(it.col, '#3a1a20', .55), '#fff2c0', lk * .75); ctx.beginPath(); ctx.ellipse(q[0], q[1], r * .8, r, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#fff8d8', .8 * lk); ctx.beginPath(); ctx.ellipse(q[0] - r * .15, q[1] - r * .1, r * .3, r * .55, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(.6, r * .08); ctx.beginPath(); ctx.ellipse(q[0], q[1], r * .8, r, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = INK; ctx.fillRect(q[0] - r * .35, q[1] - r * 1.08, r * .7, r * .16); ctx.fillRect(q[0] - r * .35, q[1] + r * .92, r * .7, r * .16);
    }
  }
  for (const l of S.lines) {
    const pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16, p = v3.lerp(l.a, l.b, k); p[1] -= l.sag * 4 * k * (1 - k); pts.push(cam.project(p)); }
    if (pts.some(q => q[2] < .1)) continue;
    ctx.strokeStyle = l.col; ctx.lineWidth = Math.max(.7, l.w * pts[8][3]); ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
  }
  for (const L of S.lights) { const q = cam.project(L.p); if (q[2] > .1) glow(ctx, q[0], q[1], L.r * q[3], L.col, L.a * litK); }
}
const polyArea2 = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// a face's UV → world (for windows and signs on boxes)
function uv(f, u, v) { const [a, b, , d] = f.pts; return v3.add(a, v3.add(v3.mul(v3.sub(b, a), u), v3.mul(v3.sub(d, a), v))); }
function windows(ctx, cam, f, R, fk, fc, t, litK) {
  const w = f.o.windows, cols = w.cols || 4, rows = w.rows || 6, m = w.margin ?? .12;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u0 = m + (1 - 2 * m) * c / cols, u1 = u0 + (1 - 2 * m) / cols * .62, v0 = m + (1 - 2 * m) * r / rows + .02, v1 = v0 + (1 - 2 * m) / rows * .55;
    const P = cam.projectPoly([uv(f, u0, v0), uv(f, u1, v0), uv(f, u1, v1), uv(f, u0, v1)]), poly = P.map(q => [q[0], q[1]]);
    if (P.length < 4) continue;
    const on = hash(r * 31 + c, (f.box?.p[0] || 0) * 7 + (f.box?.p[2] || 0) * 3) < (w.lit ?? .4) * litK;
    let col = on ? (w.col || '#ffd78a') : (w.dark || '#2a2840'); if (fk) col = mix(col, fc, fk * (on ? .5 : 1));
    ctx.fillStyle = col; trace(ctx, poly); ctx.fill();
    if (on && P[0][3] > 4) glow(ctx, (poly[0][0] + poly[2][0]) / 2, (poly[0][1] + poly[2][1]) / 2, Math.abs(poly[1][0] - poly[0][0]) * 2, w.col || '#ffd78a', .25 * (1 - fk));
  }
}
function sign(ctx, cam, f, fk, fc, t) {
  const s = f.o.sign, P = cam.projectPoly([uv(f, s.u0 ?? .15, s.v0 ?? .55), uv(f, s.u1 ?? .85, s.v0 ?? .55), uv(f, s.u1 ?? .85, s.v1 ?? .8), uv(f, s.u0 ?? .15, s.v1 ?? .8)]), poly = P.map(q => [q[0], q[1]]);
  if (P.length < 4) return;
  ctx.fillStyle = fk ? mix(s.col || '#e8483a', fc, fk * .6) : s.col || '#e8483a'; trace(ctx, poly); ctx.fill();
  const cx = (poly[0][0] + poly[2][0]) / 2, cy = (poly[0][1] + poly[2][1]) / 2, hgt = Math.abs(poly[2][1] - poly[0][1]);
  glow(ctx, cx, cy, hgt * 2, s.col || '#e8483a', .35 * (1 - fk));
  // no lettering (never real words): a lit inner border and a darker band, like a sign seen out of focus
  ctx.strokeStyle = rgba(s.ink || '#fff4e0', .55); ctx.lineWidth = Math.max(.6, hgt * .06); const inset = poly.map(q => [cx + (q[0] - cx) * .82, cy + (q[1] - cy) * .7]); trace(ctx, inset); ctx.stroke();
}
// a quick street of facades along z on both sides (festival street, shopping street, alley). Returns a Set3D.
export function street(o = {}) {
  const S = new Set3D(), R = rng(o.seed || 11), len = o.len || 60, half = o.half || 5, pal = o.pal || ['#8c7e8a', '#7a8494', '#9a8a7a', '#6e6a80'];
  S.ground(0, -half - 6, half + 6, -5, len + 40, o.road || '#4a4652');
  S.ground(.01, -.08, .08, -5, len + 40, o.line || '#c8c0b0');
  for (const sd of [-1, 1]) for (let z = -2; z < len;) {
    const d = 4 + R() * 5, w = 5 + R() * 3, h = 4 + R() * (o.tall || 10), x = sd < 0 ? -half - w : half;
    S.box([x, 0, z], [w, h, d], { col: pal[Math.floor(R() * pal.length)], windows: { cols: Math.max(2, Math.round(d / 1.6)), rows: Math.max(1, Math.round(h / 3)), lit: o.lit ?? .45, col: o.win || '#ffd78a' }, sign: R() < .5 ? { face: sd < 0 ? 'right' : 'left', col: pick(R, o.signs || ['#e8483a', '#3a8ae8', '#f0c040']), u0: .2, u1: .8, v0: .1, v1: .22 } : null });
    if (R() < .6) S.pole([sd * (half - .3), 0, z + d * .5], 6.5, .09);
    z += d;
  }
  if (o.lanterns) for (let z = 4; z < len; z += o.lanternGap || 6) S.lanterns([-half + .2, 5.2, z], [half - .2, 5.4, z + 1.5], o.lanternN || 7, { col: o.lanternCol, lit: o.lanternLit });
  return S;
}
const pick = (R, a) => a[Math.floor(R() * a.length)];
