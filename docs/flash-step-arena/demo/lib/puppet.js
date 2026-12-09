// flash-step-arena · puppet.js — the arena's foes as jointed wooden bodies on the same rig as the hero (rigOf: IK legs
// and arms, fixed bone lengths), drawn as lacquered wood: capsule limbs in two cel tones, ball joints, a barrel torso, a
// tattered tabard, a wooden head with a paper talisman over the face, and the weapon of its kind. Strings (drawn by the
// game into the light layer) run from the head and wrists up out of frame. A design is per topic: wood, cloth, paper,
// glyph, weapon, build — see PUPPET below.
//
//   drawPuppet(ctx, v, H, t, o)  o: { flat, tone, alpha, half: { n:[nx,ny], c, keep: 1|-1 } (draw one side of a cut),
//                                     char: 0…1 (burnt), flash: 0…1 (hit white), glint: 0…1 (the windup's edge glint) }
import { clamp, lerp, v3, mix, rgba, hash, TAU } from './core.js';
import { hull, smoothClosed, smoothOpen } from './cam.js';
import { LIGHT, limbPath, fillLimb, screenLight, ring, chain } from './fighter.js';

export const PUPPET = {
  build: { scale: 1, head: 1.05, shoulder: .16, hip: .09, thigh: .42, shin: .42, upper: .28, fore: .27, torso: .34, neck: .13 },
  hair: { style: 'cropped', len: 0, spikes: 0, seed: 1 }, coat: { len: .5, back: 1, flare: .2, rag: .8, collar: 0, open: .6, panels: 2, layers: 1 },
  sash: null, scarf: null,
  weapon: { kind: 'katana', len: .62, curve: .02, guard: 'none' },
  wood: '#b48a5a', woodDark: '#5d3f26', lacquer: '#2a1c16', cloth: '#3b2f4a', clothDark: '#211a2c',
  paper: '#efe4c8', glyph: '#c2241c', iron: '#4b4d52', edge: '#d9dde2', accent: '#ff3b2f',
  skin: '#b48a5a', face: { brow: 0, jaw: .5, lash: 0 }, ink: '#120d0b', rim: '#ffd9a8',
};

const woodTone = (D, n, char) => { const l = clamp(.5 + v3.dot(n, LIGHT) * .6, .12, 1); return mix(mix(D.woodDark, D.wood, l), '#141010', char * .85); };

export function drawPuppet(ctx, v, H, t, o = {}) {
  const r = H.rig(t), D = H.D, s = D.build.scale, flat = !!o.flat, char = clamp(o.char || 0), sl = screenLight(v);
  const toCam = v3.norm(v3.sub(v.pos, r.chest));
  const INK = o.tone || D.lacquer, parts = [], add = (z, f) => parts.push({ z, f });
  const kk = v.k(Math.max(v.near, v.depth(r.head))), lw = Math.max(.8, kk * .006);

  const limb = (a, b, ra, rb, n) => add(v.depth(v3.lerp(a, b, .5)), () => {
    const lp = limbPath(v, [a, v3.lerp(a, b, .5), b], [ra * s, (ra + rb) / 2 * s, rb * s]); if (!lp) return;
    if (flat) { ctx.fillStyle = INK; fillLimb(ctx, lp); return; }
    // two cel tones: the lit side in wood, the far side in dark wood (a darker copy offset away from the light)
    const dir = v3.norm(v3.sub(b, a)), side = v3.norm(v3.cross(dir, toCam)), lit = v3.dot(side, LIGHT);
    ctx.fillStyle = woodTone(D, v3.norm(v3.add(toCam, v3.mul(side, Math.sign(lit) * .3))), char); fillLimb(ctx, lp);
    ctx.save(); ctx.beginPath(); fillPath(ctx, lp); ctx.clip();
    ctx.translate(sl[0] * lp.R[1] * .9, sl[1] * lp.R[1] * .9);
    ctx.fillStyle = mix(D.woodDark, '#120c0a', .25 + char * .5); fillLimb(ctx, { ...lp, P: lp.P, R: lp.R.map(x => x * .9), L: lp.L, Rt: lp.Rt });
    ctx.restore();
    // grain lines along the limb
    ctx.strokeStyle = rgba(D.woodDark, .35); ctx.lineWidth = Math.max(.5, lw * .5);
    ctx.beginPath(); smoothOpen(ctx, lp.P.map((p, i) => [lerp(p[0], lp.L[i][0], .45), lerp(p[1], lp.L[i][1], .45)]), .5); ctx.stroke();
  });
  const joint = (p, rr, col) => add(v.depth(p) - .004, () => {
    const q = v.p(p); if (!q) return; const R = rr * s * v.k(q[2]);
    ctx.fillStyle = flat ? INK : mix(col || D.lacquer, '#000', char * .5); ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, TAU); ctx.fill();
    if (!flat) { ctx.fillStyle = rgba('#ffffff', .18 * (1 - char)); ctx.beginPath(); ctx.arc(q[0] - sl[0] * R * .35, q[1] - sl[1] * R * .35, R * .38, 0, TAU); ctx.fill(); }
  });

  // legs
  for (const [hip, knee, ank, F] of [[r.hipL, r.kneeL, r.ankL, r.fL], [r.hipR, r.kneeR, r.ankR, r.fR]]) {
    limb(hip, knee, .062, .05); limb(knee, ank, .048, .04); joint(knee, .052); joint(ank, .036);
    add(v.depth(ank) + .001, () => {
      const fp = [F.heel, v3.add(ank, [0, .01 * s, 0]), v3.add(F.toe, [0, .03 * s, 0]), F.toe].map(p => v.p(p)); if (fp.some(x => !x)) return;
      ctx.fillStyle = flat ? INK : mix(D.lacquer, '#000', char * .5); ctx.beginPath(); smoothClosed(ctx, fp, .2); ctx.fill();
    });
  }
  // arms
  for (const [sh, el, wr, sd] of [[r.shL, r.elbL, r.wrL, -1], [r.shR, r.elbR, r.wrR, 1]]) {
    limb(sh, el, .046, .04); limb(el, wr, .038, .034); joint(el, .042); joint(sh, .05);
    add(v.depth(wr) - .002, () => { const q = v.p(wr); if (!q) return; const R = .04 * s * v.k(q[2]); ctx.fillStyle = flat ? INK : woodTone(D, toCam, char); ctx.beginPath(); ctx.ellipse(q[0], q[1], R, R * .8, 0, 0, TAU); ctx.fill(); });
  }
  // pelvis block + barrel torso
  add(v.depth(r.chest), () => {
    const pts = [...ring(r.pelvis, r.PF, -.02 * s, .14 * s, .1 * s, 10), ...ring(r.chest, r.CF, -.05 * s, .16 * s, .11 * s, 12), ...ring(r.chest, r.CF, .08 * s, .175 * s, .1 * s, 12)].map(p => v.p(p));
    if (pts.some(x => !x)) return; const h = hull(pts);
    ctx.fillStyle = flat ? INK : woodTone(D, toCam, char); ctx.beginPath(); smoothClosed(ctx, h, .3); ctx.fill();
    if (flat) return;
    ctx.save(); ctx.beginPath(); smoothClosed(ctx, h, .3); ctx.clip();
    // plank seams and two iron bands
    ctx.strokeStyle = rgba(D.woodDark, .6); ctx.lineWidth = lw * .8;
    for (let i = -2; i <= 2; i++) { const a = v.p(r.CF.at(r.chest, i * .06 * s, .14 * s, .1 * s)), b = v.p(r.PF.at(r.pelvis, i * .05 * s, -.04 * s, .1 * s)); if (a && b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
    ctx.strokeStyle = mix(D.iron, '#000', char * .5); ctx.lineWidth = lw * 2.2;
    for (const [F, c, y, rx, rz] of [[r.CF, r.chest, .05, .17, .11], [r.PF, r.pelvis, .12, .15, .105]]) { const q = ring(c, F, y * s, rx * s, rz * s, 16).map(p => v.p(p)); const fr = q.filter((p, i) => { const a = i / 16 * TAU; return v3.dot(F.dir(Math.cos(a), 0, Math.sin(a)), toCam) > 0; }); if (fr.length > 2) { ctx.beginPath(); smoothOpen(ctx, fr.sort((a, b) => a[0] - b[0]), .4); ctx.stroke(); } }
    // shadow side
    ctx.translate(sl[0] * 10, sl[1] * 10); ctx.fillStyle = rgba('#0c0806', .45); ctx.beginPath(); smoothClosed(ctx, h, .3); ctx.fill();
    ctx.restore();
  });
  // tabard: a front and a back cloth panel from the waist
  for (const [k, z] of [[1, .11], [-1, -.11]]) {
    add(v.depth(r.PF.at(r.pelvis, 0, -.2 * s, z * s)) + (k > 0 ? -.03 : .03), () => {
      const anc = dx => rr => rr.PF.at(rr.pelvis, dx * s, .02 * s, z * s), out = rr => v3.mul(rr.PF.F, k * .5);
      const A = chain(H, t, anc(-.1), { len: .46 * s, tau: .14, flare: .2, sag: 1, flutter: .25, n: 5, out, seed: 11 + k }), B = chain(H, t, anc(.1), { len: .42 * s, tau: .14, flare: .2, sag: 1, flutter: .25, n: 5, out, seed: 15 + k });
      const P = [...A, ...B.slice().reverse()].map(p => v.p(p)); if (P.some(x => !x)) return;
      // a ragged hem
      const n = A.length, a = P[n - 1], b = P[n];
      const poly = [...P.slice(0, n), ...[1, 2, 3].map(j => [lerp(a[0], b[0], j / 4), lerp(a[1], b[1], j / 4) + (j % 2 ? 1 : -.4) * lw * 3 * (1 + hash(j, k + 3))]), ...P.slice(n)];
      ctx.fillStyle = flat ? INK : mix(k > 0 ? D.cloth : D.clothDark, '#0b0808', char * .7); ctx.beginPath(); ctx.moveTo(poly[0][0], poly[0][1]); for (const p of poly) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill();
      if (!flat && k > 0) { const c = v.p(r.PF.at(r.pelvis, 0, -.1 * s, z * s + .01)); if (c) { ctx.fillStyle = rgba(D.glyph, .8 * (1 - char)); ctx.beginPath(); ctx.arc(c[0], c[1], .035 * s * v.k(c[2]), 0, TAU); ctx.fill(); } }
    });
  }
  // weapon
  if (r.blade) add(v.depth(v3.lerp(r.blade.grip, r.blade.tip, .3)) - .002, () => {
    const bl = r.blade;
    if (bl.kind === 'spear') {
      const a = v.p(bl.shaft[0]), b = v.p(bl.tip); if (!a || !b) return;
      ctx.strokeStyle = flat ? INK : mix(D.woodDark, '#000', char * .5); ctx.lineWidth = Math.max(1.5, .03 * s * v.k(a[2])); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const g = v.p(bl.guard); if (!flat && g) { ctx.strokeStyle = o.glint ? mix(D.edge, D.accent, o.glint) : D.edge; ctx.lineWidth = Math.max(1.2, lw * 1.2); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      return;
    }
    const P = bl.pts.map(p => v.p(p)), hp = v.p(bl.pommel), g = v.p(bl.guard); if (P.some(x => !x) || !hp || !g) return;
    ctx.strokeStyle = flat ? INK : D.lacquer; ctx.lineWidth = Math.max(1.5, .032 * s * v.k(g[2])); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(g[0], g[1]); ctx.stroke();
    ctx.strokeStyle = flat ? INK : mix(D.iron, '#000', char * .4); ctx.lineWidth = Math.max(1.5, .03 * s * v.k(P[6][2])); ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (const p of P) ctx.lineTo(p[0], p[1]); ctx.stroke();
    if (!flat) { ctx.strokeStyle = o.glint ? mix(D.edge, D.accent, o.glint) : rgba(D.edge, .7); ctx.lineWidth = Math.max(.8, lw * .7); ctx.beginPath(); ctx.moveTo(P[1][0], P[1][1]); for (const p of P.slice(1)) ctx.lineTo(p[0], p[1]); ctx.stroke(); }
  });
  // head: a wooden ball, the talisman hanging over the face from the brow
  add(v.depth(r.head) - .02, () => {
    const c = r.head, HF = r.HF, hs = s * (D.build.head || 1), q = v.p(c); if (!q) return;
    const R = .1 * hs * v.k(q[2]);
    const neckA = v.p(r.neck); if (neckA) { ctx.strokeStyle = flat ? INK : D.lacquer; ctx.lineWidth = R * .55; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(neckA[0], neckA[1]); ctx.lineTo(q[0], q[1] + R * .5); ctx.stroke(); }
    if (flat) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, TAU); ctx.fill(); return; }
    const gr = ctx.createRadialGradient(q[0] - sl[0] * R * .4, q[1] - sl[1] * R * .4, R * .1, q[0], q[1], R * 1.05);
    gr.addColorStop(0, mix(D.wood, '#fff2dc', .25 * (1 - char))); gr.addColorStop(.6, mix(D.wood, '#141010', char * .85)); gr.addColorStop(1, mix(D.woodDark, '#000', .3 + char * .5));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, TAU); ctx.fill();
    // the talisman: a paper strip in the head's frame, pinned at the brow, swinging a little behind the motion
    const facing = v3.dot(HF.F, v3.norm(v3.sub(v.pos, c)));
    if (facing > -.2) {
      const lagP = H.rig(t - .1).head, lag = v3.mul(v3.sub(lagP, c), .6);
      const top = HF.at(c, 0, .06 * hs, .102 * hs), w = .055 * hs, len = .2 * hs;
      const dn = v3.norm(v3.add([0, -1, 0], v3.add(v3.mul(HF.F, .35), v3.mul(lag, 4))));
      const side = HF.R, bot = v3.mad(top, dn, len);
      const pp = [v3.mad(top, side, -w), v3.mad(top, side, w), v3.mad(bot, side, w * 1.05), v3.mad(bot, side, -w * 1.05)].map(p => v.p(p));
      if (pp.every(Boolean)) {
        const burn = clamp(char * 1.6);
        ctx.fillStyle = mix(D.paper, '#2a1a10', burn); ctx.beginPath(); ctx.moveTo(pp[0][0], pp[0][1]); for (const p of pp) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill();
        // the glyph: a seal ring and three brush strokes, in the paper's own frame
        const ax = [(pp[1][0] - pp[0][0]) / 2, (pp[1][1] - pp[0][1]) / 2], ay = [(pp[3][0] - pp[0][0]), (pp[3][1] - pp[0][1])];
        const at = (x, y) => [pp[0][0] + ax[0] * (x + 1) + ay[0] * y, pp[0][1] + ax[1] * (x + 1) + ay[1] * y];
        ctx.strokeStyle = rgba(D.glyph, .95 * (1 - burn)); ctx.lineWidth = Math.max(.7, Math.hypot(...ax) * .16); ctx.lineCap = 'round';
        const g0 = at(0, .28);
        // a seal: a small square frame up top, then the brushed column of the charm
        const sq = [at(-.42, .12), at(.42, .12), at(.42, .42), at(-.42, .42)]; ctx.beginPath(); ctx.moveTo(sq[0][0], sq[0][1]); for (const p of sq) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.stroke();
        for (const [x0, y0, x1, y1] of (D.strokes || [[-.2, .22, .22, .2], [0, .16, 0, .38], [-.45, .55, .45, .53], [0, .5, .05, .95], [-.38, .72, -.05, .66], [.12, .66, .4, .8]])) { const A = at(x0, y0), B = at(x1, y1); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
        if (o.glint) { ctx.fillStyle = rgba(D.accent, .5 * o.glint); ctx.beginPath(); ctx.arc(g0[0], g0[1], Math.hypot(...ax) * .3, 0, TAU); ctx.fill(); }
      }
    }
  });

  parts.sort((a, b) => b.z - a.z);
  ctx.save(); if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.half) {            // keep one side of a cut line (screen space): n·(p − c) · keep > 0
    const { n, c, keep } = o.half, L = 4000, px = -n[1], py = n[0];
    ctx.beginPath(); ctx.moveTo(c[0] + px * L, c[1] + py * L); ctx.lineTo(c[0] - px * L, c[1] - py * L);
    ctx.lineTo(c[0] - px * L + n[0] * keep * L, c[1] - py * L + n[1] * keep * L); ctx.lineTo(c[0] + px * L + n[0] * keep * L, c[1] + py * L + n[1] * keep * L); ctx.closePath(); ctx.clip();
  }
  for (const p of parts) p.f();
  ctx.restore();
  if (o.flash > .01 && !flat) drawPuppet(ctx, v, H, t, { ...o, flash: 0, flat: true, tone: '#fff4e8', alpha: (o.alpha ?? 1) * o.flash });
}
function fillPath(ctx, lp) { const { L, Rt } = lp; ctx.moveTo(L[0][0], L[0][1]); for (const p of L) ctx.lineTo(p[0], p[1]); for (let i = Rt.length - 1; i >= 0; i--) ctx.lineTo(Rt[i][0], Rt[i][1]); ctx.closePath(); }
