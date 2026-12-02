// painted-cinemagraph · weather.js — what falls through the painting: snow, rain, petals (or nothing). Four depths:
//   far    tiny, slow, dense — drawn behind the middle ground (snow in front of the far towers)
//   mid    the body of it — in front of the subject
//   near   big, fast, few — in front of everything
//   bokeh  out-of-focus blobs crossing the lens — very few, very soft
// Every particle is a closed-form function of t (seeded start, fall, drift with the wind's integral, sway), so any
// frame renders alone. loop: true makes every motion return to its start at t = duration (whole wraps / periods).
import { rng, rgb, css, mix } from './paint.js';

const DEPTHS = ['far', 'mid', 'near', 'bokeh'];
// per kind and depth: count (at amount 1, 1920×1080), size px [lo, hi], fall px/s [lo, hi], sway px, parallax, alpha
const SPEC = {
  snow: {
    far: { n: 1300, size: [2.6, 5.5], fall: [40, 66], sway: 10, par: .45, a: [.5, .85] },
    mid: { n: 560, size: [6, 12], fall: [80, 125], sway: 20, par: .95, a: [.75, 1] },
    near: { n: 120, size: [14, 26], fall: [150, 210], sway: 32, par: 1.35, a: [.8, 1] },
    bokeh: { n: 14, size: [50, 100], fall: [210, 280], sway: 40, par: 1.9, a: [.16, .3] },
  },
  rain: {
    far: { n: 700, size: [.8, 1.2], fall: [900, 1200], sway: 0, par: .45, a: [.14, .26] },
    mid: { n: 380, size: [1.1, 1.8], fall: [1500, 1900], sway: 0, par: .95, a: [.18, .34] },
    near: { n: 70, size: [2, 3.2], fall: [2300, 2900], sway: 0, par: 1.35, a: [.16, .3] },
    bokeh: { n: 10, size: [26, 50], fall: [0, 0], sway: 0, par: 1.9, a: [.05, .11] },   // drops on the lens: sit, then slide
  },
  petals: {
    far: { n: 120, size: [3, 5], fall: [30, 50], sway: 26, par: .45, a: [.6, .9] },
    mid: { n: 90, size: [7, 11], fall: [50, 80], sway: 40, par: .95, a: [.8, 1] },
    near: { n: 22, size: [15, 24], fall: [80, 120], sway: 60, par: 1.35, a: [.85, 1] },
    bokeh: { n: 5, size: [40, 70], fall: [110, 150], sway: 70, par: 1.9, a: [.25, .4] },
  },
};

export function makeWeather(cfg = {}, { W, H, D, loop, seed, scale = 1 }) {
  const kind = cfg.kind || 'none';
  const api = { kind, depths: DEPTHS, draw() {}, flakes: () => [], windAt: () => 0, spec: SPEC[kind] || null };
  if (!SPEC[kind]) return api;
  const R = rng(seed * 31 + 7), amount = cfg.amount ?? 1, sizeK = cfg.size ?? 1, U = Math.min(W, H) / 1080;
  const color = rgb(cfg.color || (kind === 'rain' ? '#c9d6f2' : kind === 'petals' ? '#f6c3cf' : '#f4f7ff'));
  // wind (px/s at mid depth) with gusts; its integral, tabulated (pure: built once from the config)
  const base = cfg.wind ?? (kind === 'rain' ? -60 : -24), gusts = cfg.gusts || [];
  const wind = t => base * (1 + gusts.reduce((s, g) => { const u = (t - g.at) / (g.dur || 2); return s + (u > 0 && u < 1 ? (g.k ?? 1.5) * Math.sin(Math.PI * u) ** 2 : 0); }, 0));
  const HZ = 120, NT = Math.ceil(D * HZ) + 2, Wc = new Float32Array(NT + 1);
  for (let i = 1; i <= NT; i++) Wc[i] = Wc[i - 1] + wind((i - .5) / HZ) / HZ;
  const windCum = t => { const f = Math.max(0, Math.min(NT, t * HZ)), i = Math.floor(f), u = f - i; return Wc[i] + (Wc[Math.min(NT, i + 1)] - Wc[i]) * u; };
  api.windAt = wind;

  // sprites (snow blobs, petals, bokeh discs, lens drops), painted once
  const mk = (s, f) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); return c; };
  const sprites = { far: [], mid: [], near: [], bokeh: [] };
  const blob = (soft, lumps) => mk(64, (x, s) => {
    x.filter = `blur(${soft}px)`;
    for (let k = 0; k < lumps; k++) { const a = R() * 6.283, d = k ? R() * 9 : 0, rr = k ? 8 + R() * 7 : 15 + R() * 3;
      const g = x.createRadialGradient(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 0, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, rr);
      g.addColorStop(0, css(color, 1)); g.addColorStop(.6, css(color, .85)); g.addColorStop(1, css(color, 0)); x.fillStyle = g; x.fillRect(0, 0, s, s); }
  });
  const petal = (tone) => mk(64, (x) => {
    const c0 = mix(color, '#ffffff', tone), c1 = mix(color, '#d9708a', .35); x.translate(32, 32);
    const g = x.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, css(c1)); g.addColorStop(.5, css(c0)); g.addColorStop(1, css(c1)); x.fillStyle = g;
    x.beginPath(); x.moveTo(-22, 0); x.bezierCurveTo(-12, -15, 12, -14, 22, -2); x.lineTo(16, 2); x.bezierCurveTo(10, 12, -12, 13, -22, 0); x.fill();
  });
  if (kind === 'snow') {
    for (let i = 0; i < 6; i++) { sprites.far.push(blob(1.6, 2)); sprites.mid.push(blob(1.2, 3 + (i % 3))); sprites.near.push(blob(1.8, 3 + (i % 3))); }
    for (let i = 0; i < 3; i++) sprites.bokeh.push(blob(5, 3));
  } else if (kind === 'petals') {
    for (let i = 0; i < 5; i++) { const s = petal(.1 + i * .08); sprites.far.push(s); sprites.mid.push(s); sprites.near.push(s); }
    sprites.bokeh.push(blob(6, 2));
  } else if (kind === 'rain') {
    for (let i = 0; i < 3; i++) sprites.bokeh.push(mk(64, x => { const g = x.createRadialGradient(28, 26, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.55, css(color, .25)); g.addColorStop(.85, css(color, .6)); g.addColorStop(1, css(color, 0)); x.fillStyle = g; x.beginPath(); x.ellipse(32, 32, 24 - i * 2, 28, 0, 0, 6.283); x.fill(); }));
  }

  // particles
  const P = {}, margin = 90 * U, spanX = W + margin * 2, spanY = H + margin * 2;
  const wraps = (total, span) => loop ? Math.max(1, Math.round(Math.abs(total) / span)) * span * Math.sign(total || 1) - total : 0;
  for (const d of DEPTHS) {
    const s = SPEC[kind][d], n = Math.round(s.n * amount * (d === 'bokeh' ? Math.min(1.5, cfg.bokeh ?? 1) : 1) * (W * H) / (1920 * 1080)), list = [];
    for (let i = 0; i < n; i++) {
      const f = { d, i, x0: R() * spanX, y0: R() * spanY, size: (s.size[0] + R() * (s.size[1] - s.size[0])) * sizeK * U, a: s.a[0] + R() * (s.a[1] - s.a[0]),
        vy: (s.fall[0] + R() * (s.fall[1] - s.fall[0])) * U * (cfg.speed ?? 1), sway: s.sway * (.4 + R() * .6) * U, hz: .15 + R() * .35, ph: R() * 6.283,
        spr: Math.floor(R() * 8), spin: (R() - .5) * 3, tilt: R() * 6.283, par: s.par, wk: s.par * (.8 + R() * .4) };
      if (loop) { f.vy += wraps(f.vy * D, spanY) / D; f.hz = Math.max(1, Math.round(f.hz * D)) / D; f.spin = Math.round(f.spin * D / 6.283) * 6.283 / D; }
      f.xfix = loop ? wraps(f.x0 * 0 + windCum(D) * f.wk * U, spanX) : 0;
      if (kind === 'rain' && d === 'bokeh') { f.t0 = R() * D; f.life = 2.5 + R() * 3; f.vy = 0; }
      list.push(f);
    }
    P[d] = list;
  }
  const wrap = (v, lo, span) => lo + (((v - lo) % span) + span) % span;

  // screen position of particle f at t under camera cam {x, y, zoom} (scene px, film centre)
  const pos = (f, t, cam) => {
    let x = f.x0 + windCum(t) * f.wk * U + f.xfix * t / D + Math.sin(f.ph + t * f.hz * 6.283) * f.sway - (cam?.x || 0) * f.par;
    let y = f.y0 + f.vy * t - (cam?.y || 0) * f.par;
    x = wrap(x, -margin, spanX); y = wrap(y, -margin, spanY);
    const z = 1 + ((cam?.zoom || 1) - 1) * f.par; x = W / 2 + (x - W / 2) * z; y = H / 2 + (y - H / 2) * z;
    return [x, y, z];
  };
  api.flakes = (t, d, cam) => P[d].map(f => { const [x, y, z] = pos(f, t, cam); return { x, y, s: f.size * z }; });
  api.count = d => P[d].length;

  api.draw = (ctx, t, d, cam) => {
    const list = P[d]; if (!list.length) return;
    if (kind === 'rain' && d !== 'bokeh') {
      // streaks: length = what the drop covers in a 1/45 s shutter, angled by the wind
      const w = wind(t), groups = 3;
      for (let gI = 0; gI < groups; gI++) {
        ctx.beginPath(); let a = 0, c = 0;
        for (let k = gI; k < list.length; k += groups) { const f = list[k], [x, y, z] = pos(f, t, cam), vx = w * f.wk * U, L = f.vy * z / 45, ang = Math.atan2(f.vy, vx);
          ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang) * L, y - Math.sin(ang) * L); a += f.a; c++; ctx.lineWidth = list[k].size * z; }
        ctx.strokeStyle = css(color, a / Math.max(1, c)); ctx.lineCap = 'round'; ctx.stroke();
      }
      return;
    }
    for (const f of list) {
      let [x, y, z] = pos(f, t, cam), s = f.size * z, al = f.a;
      if (kind === 'rain') {           // a drop on the lens: appears, sits, slides a little, fades
        const age = ((t - f.t0) % (D + f.life) + (D + f.life)) % (D + f.life); if (age > f.life) continue;
        const u = age / f.life; al *= Math.sin(Math.PI * Math.min(1, u * 1.4)) ** .7; y = f.y0 - margin + 40 * U * u * u;
        x = f.x0 - margin;
      }
      const spr = sprites[d][f.spr % sprites[d].length]; if (!spr) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, al));
      if (kind === 'petals' && d !== 'bokeh') {
        ctx.save(); ctx.translate(x, y); ctx.rotate(f.tilt + f.spin * t); ctx.scale(1, .35 + .65 * Math.abs(Math.sin(f.ph + t * f.hz * 9))); ctx.drawImage(spr, -s, -s, s * 2, s * 2); ctx.restore();
      } else {
        const st = kind === 'snow' && d !== 'far' ? 1 + Math.min(.5, f.vy * z / 45 / s * .35) : 1;    // a little shutter stretch
        ctx.drawImage(spr, x - s, y - s * st, s * 2, s * 2 * st);
      }
    }
    ctx.globalAlpha = 1;
  };
  return api;
}
