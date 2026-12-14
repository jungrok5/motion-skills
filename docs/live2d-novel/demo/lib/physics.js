// live2d-novel · physics.js: hair, hem and scarf as damped springs hung from the head / body.
// Stepped at a fixed 120 Hz from t = 0, so a frame depends only on its time (seek(t) re-simulates).
// Spring numbers start from koma-rig's pendulum table (MIT © 2026 haskaomni), turned into
// frequency + damping ratio: hair ~1 Hz, ζ ≈ .38; bangs stiffer; back hair and hem slower.

export const STEP = 1 / 120;

// f: natural frequency (Hz), z: damping ratio, gain: how hard the anchor's acceleration throws it,
// wind: how much wind it catches, drive: which anchor moves it ('head' | 'body' | 'chest')
export const SPRINGS = {
  bangs: { f: 1.45, z: 0.42, gain: 0.32, wind: 0.25, drive: 'head', max: 9 },
  L:     { f: 1.06, z: 0.36, gain: 1.0,  wind: 1.0,  drive: 'head', max: 34 },
  R:     { f: 0.98, z: 0.38, gain: 1.0,  wind: 1.0,  drive: 'head', max: 34 },
  back:  { f: 0.84, z: 0.38, gain: 0.85, wind: 0.8,  drive: 'head', max: 30 },
  hem:   { f: 0.95, z: 0.40, gain: 0.7,  wind: 0.35, drive: 'body', max: 16 },
  acc:   { f: 1.18, z: 0.33, gain: 0.9,  wind: 1.1,  drive: 'chest', max: 28 },
};

export class Springs {
  constructor(spec = SPRINGS, scale = 1) {
    this.spec = spec; this.scale = scale;       // scale: art px per "reference" px (bigger rigs swing further)
    this.reset();
  }
  reset() {
    this.t = 0; this.s = {}; this.prev = null;
    for (const k in this.spec) this.s[k] = { x: 0, y: 0, vx: 0, vy: 0 };
  }
  // anchors: { head:[x,y], body:[x,y], chest:[x,y] } in art px at this step; wind: px/s² sideways
  step(anchors, wind, dt = STEP) {
    const p = this.prev, acc = {};
    for (const k in anchors) {
      const a = anchors[k], q = p && p.pos[k], v = q ? [(a[0] - q[0]) / dt, (a[1] - q[1]) / dt] : [0, 0];
      const pv = p && p.vel[k];
      acc[k] = pv ? [(v[0] - pv[0]) / dt, (v[1] - pv[1]) / dt] : [0, 0];
      acc[k][0] = Math.max(-6000, Math.min(6000, acc[k][0])); acc[k][1] = Math.max(-6000, Math.min(6000, acc[k][1]));
      (this._vel ||= {})[k] = v;
    }
    this.prev = { pos: Object.fromEntries(Object.entries(anchors).map(([k, a]) => [k, [a[0], a[1]]])), vel: { ...this._vel } };
    for (const k in this.spec) {
      const c = this.spec[k], s = this.s[k], w = 2 * Math.PI * c.f, a = acc[c.drive] || [0, 0];
      const fx = -w * w * s.x - 2 * c.z * w * s.vx - c.gain * a[0] + c.wind * wind;
      const fy = -w * w * s.y - 2 * c.z * w * s.vy - c.gain * 0.6 * a[1];
      s.vx += fx * dt; s.vy += fy * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      // soft limit: a strand cannot stretch past its length
      const m = c.max * this.scale, r = Math.hypot(s.x, s.y);
      if (r > m) { const k2 = m / r; s.x *= k2; s.y *= k2; s.vx *= 0.7; s.vy *= 0.7; }
    }
    this.t += dt;
  }
  get() {
    const o = {}; for (const k in this.s) o[k] = [this.s[k].x, this.s[k].y]; return o;
  }
}
