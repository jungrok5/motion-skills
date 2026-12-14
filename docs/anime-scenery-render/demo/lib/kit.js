// anime-scenery-render · kit.js — the Stage a scene is built on, in real metres (y up). A scene's build(S) calls:
//   S.sun(dir) · S.sky({top, mid, low}) · S.cloudLook({...}) · S.wind({dir, speed, amp, gust})
//   S.terrain({x, z, res, height, palette})      the ground; grass grows on it
//   S.box / S.cyl / S.extrude / S.mesh            solids, each with a paint (PAINTS or your own {lit, mid, shade, dark})
//   S.push(at, rotY) … S.pop()                    a local frame for the next solids
//   S.wire(a, b, {sag})                           a hanging wire (a thin painted tube)
//   S.grass({where, stroke, cover, palette})      painted strokes scattered so they are even ON SCREEN (rays from the eyes)
//   S.bush({at, r, palette}) · S.cumulus({at, w, h, d})
// Strokes are sized in screen pixels (at 1080 p), the way a painter's brush is: near and far get the same hand.
import * as THREE from 'three';
import { rng, hash, fbm2, rgb, mixc, clamp, lerp, DEG } from './core.js';

// ── paints: lit · mid · shade · dark (sRGB), how much mottle, cracks, brush scale (1/m), streak (0 round … 1 vertical)
const P = (lit, mid, shade, dark, o = {}) => ({ lit, mid, shade, dark, mottle: .18, crack: 0, scale: 1.2, streak: .3, wobble: .12, ao: 0, vary: .08, ink: true, ...o });
export const PAINTS = {
  stone:     P('#a49d8c', '#7c776b', '#55544f', '#33312f', { mottle: .32, crack: .8, scale: 1.6, vary: .2 }),
  stoneStep: P('#9d968a', '#7b766c', '#57554f', '#3a3836', { mottle: .26, crack: .5, scale: 3, vary: .24 }),
  moss:      P('#7d8a4a', '#5e6c39', '#43512d', '#2c3820', { mottle: .3, scale: 2 }),
  vermilion: P('#e0683a', '#c9542e', '#9a3d27', '#5c241a', { mottle: .1, scale: .8 }),
  black:     P('#4a4644', '#383533', '#272524', '#181716', { mottle: .1 }),
  roofGrey:  P('#77736f', '#5c5956', '#403e3d', '#262524', { mottle: .15 }),
  wood:      P('#a27d55', '#855f3e', '#5d412c', '#3a281c', { mottle: .25, streak: .9, scale: 2.5 }),
  woodGrey:  P('#9a9184', '#7a7166', '#544e47', '#35312c', { mottle: .28, streak: .9, scale: 2.5 }),
  plaster:   P('#ece4d2', '#d2cab8', '#a9a8a6', '#7c7c80', { mottle: .12, scale: .7 }),
  concrete:  P('#c2bdb1', '#a29e94', '#78767a', '#4d4c52', { mottle: .22, crack: .35, scale: 1 }),
  asphalt:   P('#7b7a7a', '#66666a', '#4a4b52', '#323339', { mottle: .3, crack: 0, scale: 1.6 }),
  dirt:      P('#b19a72', '#93805e', '#6a5d48', '#463d31', { mottle: .3, scale: 1.4 }),
  paintWhite:P('#f2efe6', '#d9d6cd', '#a6a8ad', '#6e7078', { mottle: .08 }),
  metal:     P('#9aa0a3', '#7d8387', '#575c62', '#363a40', { mottle: .15, streak: .8 }),   // matte, worn: never chrome
  rust:      P('#a2603d', '#83492f', '#5d3426', '#3a221a', { mottle: .35, scale: 3 }),
  signBlue:  P('#3f78b8', '#326299', '#27486f', '#18304a', { mottle: .08 }),
  signRed:   P('#d6453a', '#b9372f', '#842a27', '#511b1a', { mottle: .08 }),
  signYellow:P('#efc643', '#d3a935', '#9c7b2d', '#5c4820', { mottle: .08 }),
  roofTile:  P('#5f6a78', '#4b5563', '#353d4a', '#22272f', { mottle: .2, streak: 0, scale: 3 }),
  roofRed:   P('#b0523e', '#914332', '#6a3027', '#41201b', { mottle: .2, scale: 3 }),
  glass:     P('#bcd3dc', '#8fb0bf', '#5d7d8f', '#3b5264', { mottle: .05, ink: true }),
  water:     P('#5f9fbf', '#4b86a8', '#36678a', '#244766', { mottle: .3, streak: 0, scale: .4, ink: false }),
};
// ── stroke palettes: six tones, dark (cool, in shadow) → light (warm, in sun)
export const PALETTES = {
  summerGrass: ['#22311d', '#2f4226', '#3d522d', '#576d38', '#7b8d49', '#a7b464'],
  dryGrass:    ['#3a3a25', '#55512f', '#76703c', '#9a9048', '#bbad5c', '#d8c97a'],
  bush:        ['#1b2a1c', '#263a24', '#34502c', '#476a34', '#62853e', '#86a24c'],
  pine:        ['#14211e', '#1d2f29', '#284034', '#355440', '#4a6c4b', '#668a5a'],
  autumn:      ['#3a2418', '#5c3421', '#87472a', '#b45f30', '#d7833d', '#ecb258'],
  sakura:      ['#7b5a6b', '#a07385', '#c4919f', '#deafb8', '#f0cdd0', '#fbe6e4'],
  reed:        ['#3a3d26', '#525632', '#6f733f', '#8d8f4e', '#b0ab63', '#d1c784'],
};
const SHAPES = { blade: 0, fern: 1, leaf: 2 };

export class Stage {
  constructor({ seed = 1 } = {}) {
    this.THREE = THREE;                                 // for props that build their own geometry
    this.seed = seed; this.r = rng(seed);
    this.solids = []; this.terrains = []; this.puffs = [];
    this.strokes = { root: [], axis: [], size: [], tone: [], seed: [] };
    this.palettes = []; this.paletteIx = new Map();
    this.stack = [new THREE.Matrix4()];
    this.eyes = []; this.log = [];                                     // set by the Film: the shots' cameras ({pos, look, fov})
    this.aspect = 16 / 9;
    this.sunDir = new THREE.Vector3(-.5, .7, .4).normalize();
    this.skyDef = { top: rgb('#294768'), mid: rgb('#33618a'), low: rgb('#4189a6'), bend: [0, 0] };
    this.cloudDef = { lit: rgb('#fcf6ee'), pearl: rgb('#e9e9e5'), mid: rgb('#d6dbda'), shade: rgb('#c0cad0'), haze: rgb('#a9cad6') };
    this.windDef = { dir: [1, .3], speed: 3.2, amp: .55, gust: 7, flutter: .5, sheen: .16, drift: [1.2, 0, 0] };
  }

  // ── light, sky, wind ──
  sun(dir) { this.sunDir.set(...dir).normalize(); return this; }
  sky(o) { for (const k of ['top', 'mid', 'low']) if (o[k]) this.skyDef[k] = rgb(o[k]); if (o.bend) this.skyDef.bend = o.bend; return this; }
  cloudLook(o) { for (const k of Object.keys(o)) this.cloudDef[k] = rgb(o[k]); return this; }
  wind(o) { Object.assign(this.windDef, o); return this; }

  // ── paints and palettes ──
  paint(p) {
    const base = typeof p === 'string' ? PAINTS[p] : { ...P('#999', '#777', '#555', '#333'), ...(p.base ? PAINTS[p.base] : {}), ...p };
    if (!base) throw new Error(`unknown paint "${p}"`);
    const out = { ...base };
    for (const k of ['lit', 'mid', 'shade', 'dark']) out[k] = rgb(base[k]);
    return out;
  }
  palette(p) {
    const key = typeof p === 'string' ? p : JSON.stringify(p);
    if (this.paletteIx.has(key)) return this.paletteIx.get(key);
    const tones = (typeof p === 'string' ? PALETTES[p] : p);
    if (!tones || tones.length !== 6) throw new Error(`a palette is six colours dark → light (got ${key})`);
    this.palettes.push(tones.map(rgb)); this.paletteIx.set(key, this.palettes.length - 1);
    return this.palettes.length - 1;
  }

  // ── frames ──
  push(at = [0, 0, 0], rotY = 0, rotX = 0, rotZ = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX * DEG, rotY * DEG, rotZ * DEG, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); return this;
  }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }
  get frame() { return this.stack[this.stack.length - 1]; }

  // ── solids ──
  // block: false — grass may grow inside its bounding box (a road ribbon, a long rail); shadow: false — casts none
  mesh(geo, { at = [0, 0, 0], rot = [0, 0, 0], paint = 'stone', name, block = true, shadow = true } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'YXZ')), new THREE.Vector3(1, 1, 1));
    const world = this.frame.clone().multiply(m);
    geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals();
    const pt = this.paint(paint);
    const s = { geo, matrix: world, paint: pt, name, block, shadow, tone: (hash(this.seed, 5, this.solids.length) / 4294967296 - .5) * 2 * pt.vary };
    geo.computeBoundingBox(); s.box = geo.boundingBox.clone().applyMatrix4(world);
    this.solids.push(s); return s;
  }
  box({ size = [1, 1, 1], at, rot, paint, name } = {}) { return this.mesh(new THREE.BoxGeometry(...size), { at, rot, paint, name }); }
  cyl({ r = .1, r2, h = 1, at, rot, paint, seg = 14, name } = {}) {
    return this.mesh(new THREE.CylinderGeometry(r2 ?? r, r, h, seg, 1), { at, rot, paint, name });
  }
  // a 2-D outline [[x, y], …] extruded along z by depth, centred on z
  extrude({ shape, depth = .2, at, rot, paint, name, bevel = 0 } = {}) {
    const sh = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return this.mesh(g, { at, rot, paint, name });
  }
  // a hanging wire from a to b (world points), sagging by sag metres at the middle
  // (a wire is never thinner than about a pixel and a half from the first eye: thinner, it breaks into dots)
  wire(a, b, { sag = .4, r = .012, paint = 'black' } = {}) {
    const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector3(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u))); }
    const e = this.eyes[0], mid = pts[8];
    if (e) r = Math.max(r, mid.distanceTo(new THREE.Vector3(...e.pos)) * Math.tan(e.fov * DEG / 2) / 540 * .75);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 4, false);
    const s = this.mesh(g, { paint, block: false, shadow: false }); s.thin = true; return s;
  }

  // ── ground ──
  terrain({ x = [-60, 60], z = [-60, 60], res = [160, 160], height = () => 0, palette = 'summerGrass', lift = -.18 } = {}) {
    const g = new THREE.PlaneGeometry(x[1] - x[0], z[1] - z[0], res[0], res[1]);
    g.rotateX(-Math.PI / 2); g.translate((x[0] + x[1]) / 2, 0, (z[0] + z[1]) / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const t = { geo: g, height, x, z, palette: this.palette(palette), lift };
    this.terrains.push(t); return t;
  }
  heightAt(x, z) {
    for (let i = this.terrains.length - 1; i >= 0; i--) { const t = this.terrains[i]; if (x >= t.x[0] && x <= t.x[1] && z >= t.z[0] && z <= t.z[1]) return t.height(x, z); }
    return -1e9;
  }
  normalAt(x, z, e = .25) {
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z), hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return new THREE.Vector3(-hx, 2 * e, -hz).normalize();
  }

  // ── strokes ──
  _stroke(root, axis, L, W, base, pal, shape, wind, seed) {
    const s = this.strokes;
    s.root.push(root.x, root.y, root.z); s.axis.push(axis.x, axis.y, axis.z); s.size.push(L, W);
    s.tone.push(clamp(base, 0, 1.2), pal, shape, wind); s.seed.push(seed);
  }
  // the screen-space size of a stroke of `px` pixels (at 1080 p) seen at distance d, with a little perspective kept
  _worldSize(px, d, fov, persp = .35) {
    const f = 540 / Math.tan(fov * DEG / 2);
    const dRef = 12;
    return px * dRef / f * Math.pow(d / dRef, 1 - persp);
  }
  _eyeRays(n, margin, fn) {
    const eyes = this.eyes.length ? this.eyes : [{ pos: [0, 1.6, 8], look: [0, 1.2, 0], fov: 50 }];
    const r = rng(hash(this.seed, 77, this.strokes.seed.length));
    // n rays that land (fn returns false for a ray into the sky); at most 8n tries
    for (let i = 0, hit = 0; hit < n && i < n * 8; i++) {
      const e = eyes[i % eyes.length];
      const cam = new THREE.PerspectiveCamera(e.fov, this.aspect, .05, 5000);
      cam.position.set(...e.pos); cam.lookAt(...e.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const sx = (r() * 2 - 1) * (1 + margin), sy = (r() * 2 - 1) * (1 + margin);
      const dir = new THREE.Vector3(sx, sy, .5).unproject(cam).sub(cam.position).normalize();
      if (fn(cam.position.clone(), dir, e, r, cam) !== false) hit++;
    }
  }
  _hitTerrain(o, d, tMax = 900) {
    let t = .3, prev = t;
    const at = t => [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t];
    for (let k = 0; k < 400 && t < tMax; k++) {
      const [x, y, z] = at(t);
      if (y < this.heightAt(x, z)) {
        let a = prev, b = t;
        for (let j = 0; j < 14; j++) { const m = (a + b) / 2, [mx, my, mz] = at(m); if (my < this.heightAt(mx, mz)) b = m; else a = m; }
        const [hx, , hz] = at(b); return new THREE.Vector3(hx, this.heightAt(hx, hz), hz);
      }
      prev = t; t += .04 + t * .02;
    }
    return null;
  }
  _insideSolid(p, pad) {
    for (const s of this.solids) { if (s.thin || !s.block) continue; const b = s.box; if (p.x > b.min.x - pad && p.x < b.max.x + pad && p.y > b.min.y - pad * 2 && p.y < b.max.y + pad && p.z > b.min.z - pad && p.z < b.max.z + pad) return true; }
    return false;
  }
  // grass over the terrain: `where(x, z)` 0..1 (0 = bare), `stroke` px long at 1080 p, `cover` how many strokes deep
  // grass over the terrain: `where(x, z)` 0..1 (0 = bare), `stroke` px long at 1080 p, `cover` how many strokes deep.
  // A painter's stroke: anchored to a point of the ground, but laid and sized on the picture — along the slope's fall
  // line as the eye sees it (or `screenFlow`, degrees on screen), `stroke` px long, lifted `lean` degrees off the ground.
  grass({ where = () => 1, stroke = 46, width = .24, cover = 3.2, palette = 'summerGrass', shape = 'fern', lean = [6, 20],
          screenFlow = null, spread = 12, clump = .5, clumpScale = .22, light = 0, wind = 1, margin = .08, persp = .45, pad = .05 } = {}) {
    const pal = this.palette(palette), shp = SHAPES[shape] ?? shape, sun = this.sunDir;
    const pxArea = 1920 * 1080 * (1 + margin) ** 2, n = Math.round(pxArea * cover / (stroke * stroke * width * .55));
    let made = 0; const why = { sky: 0, bare: 0, solid: 0 };
    const toPx = (v, cam) => { const q = v.clone().project(cam); return new THREE.Vector2(q.x * 960, q.y * 540); };
    this._eyeRays(n, margin, (o, d, e, r, cam) => {
      const p = this._hitTerrain(o, d); if (!p) { why.sky++; return false; }
      const w = where(p.x, p.z); if (w <= 0 || r() > w) { why.bare++; return false; }
      const dist = p.distanceTo(o), px = stroke * (.75 + r() * .5) * Math.pow(dist / 12, -persp);
      const Lmax = this._worldSize(stroke * 1.25, dist, e.fov, 0);
      if (this._insideSolid(p, Lmax * pad + .02)) { why.solid++; return; }
      const nrm = this.normalAt(p.x, p.z), p0 = toPx(p, cam);
      // the direction on the picture: the fall line as seen, or the given angle; turned a little per stroke
      let ds;
      if (screenFlow !== null) ds = new THREE.Vector2(Math.cos(screenFlow * DEG), Math.sin(screenFlow * DEG));
      else { const down = new THREE.Vector3(nrm.x, 0, nrm.z); if (down.lengthSq() < 1e-4) down.set(1, 0, 0); ds = toPx(p.clone().addScaledVector(down.normalize(), .3), cam).sub(p0); if (ds.lengthSq() < 1e-6) ds.set(1, -1); ds.normalize(); }
      if (ds.y > 0) ds.negate();                                  // grass hangs: strokes run down the picture,
      ds.rotateAround(new THREE.Vector2(), (r() * 2 - 1) * spread * DEG);
      if (ds.y > -.4) { ds.y = -.4 - r() * .2; ds.x = Math.sign(ds.x || 1) * Math.sqrt(1 - ds.y * ds.y); }   // never flat
      // back onto the ground's tangent plane: the world direction that draws along ds
      const s1 = p0.clone().addScaledVector(ds, 20);
      const ray = new THREE.Vector3(s1.x / 960, s1.y / 540, .5).unproject(cam).sub(o).normalize();
      const den = ray.dot(nrm); if (Math.abs(den) < 1e-4) return;
      const q = o.clone().addScaledVector(ray, p.clone().sub(o).dot(nrm) / den);
      const along = q.sub(p).normalize();
      // the lift off the ground, measured on the picture too (a slope facing the eye turns any lift into "up")
      const h = .02 * dist, pxA = toPx(p.clone().addScaledVector(along, h), cam).sub(p0).length(), pxN = Math.max(1e-4, toPx(p.clone().addScaledVector(nrm, h), cam).sub(p0).length());
      const graze = 1 - Math.abs(d.dot(nrm)), tl = Math.tan(lerp(lean[0], lean[1], r()) * DEG), wN = Math.min(tl, tl * Math.max(pxA / pxN, graze * graze));
      const axis = along.clone().addScaledVector(nrm, wN).normalize();
      const pxPerM = toPx(p.clone().addScaledVector(axis, h), cam).sub(p0).length() / h;
      const L = Math.min(Lmax, px / Math.max(pxPerM, 1e-3));
      const c = fbm2(p.x * clumpScale, p.z * clumpScale, this.seed + 5, 3);
      const c2 = fbm2(p.x * clumpScale * 3.1 + 40, p.z * clumpScale * 3.1, this.seed + 9, 2);
      const base = .3 + Math.max(0, nrm.dot(sun)) * .46 - (c - .5) * clump * 2.2 - Math.max(0, c2 - .55) * clump * 1.6 + (r() - .5) * .03 + light;
      // width on the picture follows the length on the picture
      this._stroke(p.clone().addScaledVector(nrm, -L * .04), axis, L, (px * width) / (540 / Math.tan(e.fov * DEG / 2)) * dist, base, pal, shp, wind * (.6 + r() * .6), r());
      made++;
    });
    this.log.push(`grass: ${n} rays → ${made} strokes (sky ${why.sky}, bare ${why.bare}, in solids ${why.solid})`);
    return made;
  }
  // a bush or a tree's crown: leaves over the near half of an ellipsoid, lit by their facing
  bush({ at, r = [1, .8, 1], palette = 'bush', stroke = 30, width = .45, cover = 3, shape = 'leaf', wind = .35, light = 0, droop = .35 } = {}) {
    const pal = this.palette(palette), shp = SHAPES[shape] ?? shape, sun = this.sunDir;
    const c = new THREE.Vector3(...at).applyMatrix4(this.frame);
    const e = this.eyes[0] || { pos: [0, 1.6, 8], fov: 50 };
    const dist = c.distanceTo(new THREE.Vector3(...e.pos));
    const L = this._worldSize(stroke, dist, e.fov);
    const area = 4 * Math.PI * Math.pow((r[0] * r[1] + r[1] * r[2] + r[0] * r[2]) / 3, 1) * .5;
    const n = Math.min(40000, Math.round(area * cover / (L * L * width * .55)));
    const rr = rng(hash(this.seed, 91, this.strokes.seed.length));
    const toEye = new THREE.Vector3(...e.pos).sub(c).normalize();
    for (let i = 0; i < n; i++) {
      const u = rr() * 2 - 1, a = rr() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const dir = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
      if (dir.dot(toEye) < -.35) continue;
      const depth = .78 + rr() * .22;
      const p = new THREE.Vector3(dir.x * r[0] * depth, dir.y * r[1] * depth, dir.z * r[2] * depth).add(c);
      const axis = dir.clone().multiplyScalar(.65).add(new THREE.Vector3(rr() - .5, -droop, rr() - .5)).normalize();
      const lit = dir.dot(sun) * .5 + .5, low = clamp(.5 - dir.y * .5);
      const base = .2 + lit * .62 * depth - low * .18 + (rr() - .5) * .12 + light;
      this._stroke(p, axis, L * (.8 + rr() * .4), L * width, base, pal, shp, wind * (.5 + rr()), rr());
    }
    return n;
  }

  // ── clouds ──
  // A cumulus mass: towers of big overlapping puffs (the body), cauliflower puffs on their surfaces twice over (the
  // lumpy edge), each puff carrying the body's normal so the light falls on the whole tower, not on every bead.
  cumulus({ at = [0, 300, -1500], w = 900, h = 700, d = 400, towers = 5, seed = 0, haze = .5, lumps = 1, peak } = {}) {
    const r = rng(hash(this.seed, 303, seed)), base = new THREE.Vector3(...at), body = [];
    peak = peak ?? r.range(-.3, .3);
    const R0 = w / towers * .85;
    for (let k = 0; k < towers; k++) {
      const fx = towers === 1 ? 0 : (k / (towers - 1) - .5) * (1 - 1 / towers) * .9 + r.range(-.04, .04);
      const tall = clamp(1 - Math.abs(fx - peak) * 1.6 + r.range(-.15, .15), .3, 1);
      const top = base.y + h * tall, R = R0 * r.range(.9, 1.15) * (.75 + tall * .35);
      const cx = base.x + fx * w, cz = base.z + r.range(-.25, .25) * d;
      const axis = { x: cx, z: cz, top, R };
      for (let y = base.y + R * .55, i = 0; y < top - R * .25; i++) {
        const u = (y - base.y) / (top - base.y), rad = R * (.82 + .2 * u) * r.range(.9, 1.08);
        body.push({ p: [cx + r.range(-.18, .18) * R + Math.sin(u * 3 + k) * R * .15, y, cz + r.range(-.25, .25) * R], rad, axis });
        y += rad * r.range(.42, .6);
      }
      // a crown: three puffs side by side under the top
      for (let i = 0; i < 4; i++) body.push({ p: [cx + (i - 1.5) * R * .42 + r.range(-.1, .1) * R, top - R * r.range(.4, .6), cz + r.range(-.3, .3) * R], rad: R * r.range(.45, .6), axis });
    }
    // the shoulders between towers and a broad base
    for (let i = 0; i < towers * 2; i++) {
      const fx = r.range(-.5, .5), R = R0 * r.range(.8, 1.1);
      body.push({ p: [base.x + fx * w, base.y + R * r.range(.45, .9), base.z + r.range(-.3, .3) * d], rad: R, axis: { x: base.x + fx * w, z: base.z, top: base.y + R * 1.2, R } });
    }
    const bigN = (q, a) => {   // the body's normal at q: away from the tower's axis, and up near its top
      const cy = Math.min(q[1], a.top - a.R * .9);
      const v = new THREE.Vector3(q[0] - a.x, q[1] - cy, q[2] - a.z); return v.lengthSq() < 1e-6 ? new THREE.Vector3(0, 1, 0) : v.normalize();
    };
    const grow = (src, kMin, kMax, sMin, sMax, upBias) => {
      const out = [];
      for (const b of src) {
        const k = Math.round(r.range(kMin, kMax) * lumps);
        for (let i = 0; i < k; i++) {
          const u = r.range(upBias, 1), a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
          const dir = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
          const rs = b.rad * r.range(sMin, sMax), off = b.rad - rs * r.range(.15, .45);
          out.push({ p: [b.p[0] + dir.x * off, b.p[1] + dir.y * off, b.p[2] + dir.z * off], rad: rs, axis: b.axis });
        }
      }
      return out;
    };
    const lv1 = grow(body, 16, 22, .26, .38, -.45), lv2 = grow(lv1, 4, 6, .3, .42, -.2);
    const all = [...body, ...lv1, ...lv2].filter(b => b.p[1] + b.rad * .2 > base.y);
    // occlusion toward the sun: how much of the mass a ray from the puff toward the sun passes through
    const sun = this.sunDir, yTop = Math.max(...all.map(b => b.p[1] + b.rad));
    for (const b of all) {
      let occ = 0;
      for (let s = 1; s <= 6; s++) {
        const q = [b.p[0] + sun.x * R0 * s * .5, b.p[1] + sun.y * R0 * s * .5, b.p[2] + sun.z * R0 * s * .5];
        for (const o of body) { const dx = q[0] - o.p[0], dy = q[1] - o.p[1], dz = q[2] - o.p[2]; if (dx * dx + dy * dy + dz * dz < o.rad * o.rad) { occ += .2; break; } }
      }
      this.puffs.push({ c: [...b.p, b.rad], n: bigN(b.p, b.axis).toArray(), occ: clamp(occ), hgt: clamp((b.p[1] - base.y) / (yTop - base.y)), seed: r(), haze });
    }
    return all.length;
  }
}
