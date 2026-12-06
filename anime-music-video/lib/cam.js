// anime-music-video · cam.js — a metric 3D camera for sets and figures. World: +x right, +y up, +z forward, metres.
//   const C = new Cam({ pos: [0, 1.5, -6], yaw: 0, pitch: -.05, mm: 35 });   // a 35 mm lens on a 1920-wide frame
//   const [x, y, z, s] = C.project([0, 1, 0]);    // stage px, depth in metres (≤ 0 = behind), px per metre at that depth
//   C.look(from, to)                                // aim from a point at a point
import { v3, clamp } from './core.js';

export class Cam {
  constructor(o = {}) { this.W = o.W || 1920; this.H = o.H || 1080; this.set(o); }
  set(o) {
    this.pos = o.pos || this.pos || [0, 1.5, -6]; this.yaw = o.yaw ?? this.yaw ?? 0; this.pitch = o.pitch ?? this.pitch ?? 0; this.roll = o.roll ?? this.roll ?? 0;
    this.f = o.f || (o.mm ? this.W * o.mm / 36 : this.f || this.W * 35 / 36);
    if (o.look) this.look(this.pos, o.look);
    this._basis(); return this;
  }
  look(from, to) { const d = v3.sub(to, from); this.pos = from; this.yaw = Math.atan2(d[0], d[2]); this.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); this._basis(); return this; }
  _basis() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fwd = [sy * cp, sp, cy * cp], right0 = [cy, 0, -sy], up0 = v3.cross(fwd, right0);
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    this.fwd = fwd; this.right = v3.add(v3.mul(right0, cr), v3.mul(up0, sr)); this.up = v3.sub(v3.mul(up0, cr), v3.mul(right0, sr));
  }
  // world → camera space (x right, y up, z into the screen)
  toCam(p) { const d = v3.sub(p, this.pos); return [v3.dot(d, this.right), v3.dot(d, this.up), v3.dot(d, this.fwd)]; }
  // a world direction → camera space
  dirCam(d) { return [v3.dot(d, this.right), v3.dot(d, this.up), v3.dot(d, this.fwd)]; }
  project(p) { const q = this.toCam(p), z = Math.max(q[2], .02), s = this.f / z; return [this.W / 2 + q[0] * s, this.H / 2 - q[1] * s, q[2], s]; }
  // a world polygon clipped to the near plane (camera z ≥ near) and projected: [[x, y, depth, s], …] (empty = all behind).
  // Use it for any polygon that can pass beside or behind the camera — project() alone stretches what is behind it.
  projectPoly(pts, near = .1) {
    const Q = pts.map(p => this.toCam(p)), out = [];
    for (let i = 0; i < Q.length; i++) {
      const a = Q[i], b = Q[(i + 1) % Q.length], ia = a[2] >= near, ib = b[2] >= near;
      if (ia) out.push(a);
      if (ia !== ib) { const k = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near]); }
    }
    return out.map(q => { const s = this.f / q[2]; return [this.W / 2 + q[0] * s, this.H / 2 - q[1] * s, q[2], s]; });
  }
  // the ground point (y = h) under a screen pixel, or null when the ray looks up
  ground(sx, sy, h = 0) {
    const x = (sx - this.W / 2) / this.f, y = -(sy - this.H / 2) / this.f;
    const d = v3.add(v3.add(this.fwd, v3.mul(this.right, x)), v3.mul(this.up, y));
    if (Math.abs(d[1]) < 1e-6) return null; const k = (h - this.pos[1]) / d[1]; return k > 0 ? v3.mad(this.pos, d, k) : null;
  }
  // the screen y of the horizon
  horizon() { return this.H / 2 + Math.tan(this.pitch) * this.f; }
}

// keyed camera: a list of keys {t, pos, yaw, pitch, roll, mm} → a Cam at local time t (smooth in between)
export function camAt(list, t, base = {}) {
  const k = list; if (!k.length) return new Cam(base);
  let i = 0; while (i < k.length - 1 && t > k[i + 1].t) i++;
  const a = k[i], b = k[Math.min(k.length - 1, i + 1)], u = b === a ? 0 : clamp((t - a.t) / (b.t - a.t)), e = b.e === 'lin' ? u : u * u * (3 - 2 * u);
  const L = (x, y) => x + (y - x) * e, pa = a.pos || base.pos, pb = b.pos || pa;
  return new Cam({ ...base, pos: pa.map((v, j) => L(v, pb[j])), yaw: L(a.yaw ?? 0, b.yaw ?? a.yaw ?? 0), pitch: L(a.pitch ?? 0, b.pitch ?? a.pitch ?? 0), roll: L(a.roll ?? 0, b.roll ?? a.roll ?? 0), mm: L(a.mm ?? base.mm ?? 35, b.mm ?? a.mm ?? base.mm ?? 35), look: a.look && b.look ? a.look.map((v, j) => L(v, b.look[j])) : undefined });
}
