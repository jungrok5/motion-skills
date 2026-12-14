// live2d-novel · rig.js: one character, cut into layers by scripts/cut.py, drawn as deforming
// WebGL2 meshes. Own code; the ideas are from koma-rig (MIT © 2026 haskaomni: a head warp driven by
// yaw/pitch/roll, depth per layer, pendulum hair) and live2d-forge (MIT © 2026 Peng Xiao: drawn-frame
// blinks and mouths, acting director). See references/SOURCES.md.
//
// Every frame: pose(params) moves the vertices on the CPU (a few thousand per character), draw() renders
// the parts in order into the character's own framebuffer. Nothing here reads a clock or Math.random,
// so the same params give the same picture on every run.

import { clamp, lerp, smooth } from './principles.js';

const DEG = Math.PI / 180;

// ---------------------------------------------------------------- GL helpers
export function shader(gl, vs, fs) {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

export function texture(gl, img, { mips = true, premultiply = true } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mips) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}

export function target(gl, w, h, { float = false } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const f16 = float && gl.getExtension('EXT_color_buffer_float');
  gl.texImage2D(gl.TEXTURE_2D, 0, f16 ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, f16 ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fb, w, h };
}

export const loadImage = src => new Promise((res, rej) => {
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => res(im); im.onerror = () => rej(new Error('image failed: ' + src)); im.src = src;
});

// ---------------------------------------------------------------- shaders
const PART_VS = `#version 300 es
in vec2 a_pos; in vec2 a_uv;
uniform vec2 u_res;          // target size in px
uniform vec3 u_xf;           // art px -> target px: scale, offset x, offset y
out vec2 v_uv; out vec2 v_scr;
void main() {
  vec2 p = a_pos * u_xf.x + u_xf.yz;
  v_uv = a_uv; v_scr = p / u_res;
  gl_Position = vec4(p / u_res * 2.0 - 1.0, 0.0, 1.0);
  gl_Position.y = -gl_Position.y;
}`;
const PART_FS = `#version 300 es
precision highp float;
in vec2 v_uv; in vec2 v_scr;
uniform sampler2D u_tex; uniform sampler2D u_mask;
uniform float u_alpha; uniform float u_useMask;
out vec4 o;
void main() {
  vec4 c = texture(u_tex, v_uv);
  if (u_useMask > 0.5) c *= texture(u_mask, vec2(v_scr.x, 1.0 - v_scr.y)).a;
  o = c * u_alpha;
}`;

// ---------------------------------------------------------------- the rig
export class Rig {
  // data: rig.json; base: URL of the folder that holds it
  static async load(gl, base, opts = {}) {
    const data = await (await fetch(base + 'rig.json')).json();
    const imgs = await Promise.all(data.parts.map(p => loadImage(base + p.file)));
    return new Rig(gl, data, imgs, opts);
  }

  constructor(gl, data, imgs, opts = {}) {
    this.gl = gl; this.data = data; this.opts = opts;
    this.prog = Rig._prog ||= new WeakMap();
    if (!this.prog.has(gl)) this.prog.set(gl, shader(gl, PART_VS, PART_FS));
    this.sh = this.prog.get(gl);
    const L = data.landmarks; this.L = L;
    // derived anatomy (art px)
    const f = L.face, eyes = L.eyes;
    this.hc = { x: f.x + f.w / 2, y: f.y + f.h * 0.5 };                 // head centre
    this.R = { x: f.w * 0.52, y: f.h * 0.56 };                          // head radii
    this.neck = { x: L.neck.x, y: L.neck.y };
    this.chin = L.chin.y;
    this.eyeY = (eyes[0].cy + eyes[1].cy) / 2;
    this.eyeH = (eyes[0].h + eyes[1].h) / 2; this.eyeW = (eyes[0].w + eyes[1].w) / 2;
    this.bottom = L.figure.y + L.figure.h;
    this.top = L.figure.y;
    this.shoulderY = this.chin + f.h * 0.42;
    this.collarY = this.chin + f.h * 0.3;                // where the neck meets the collar: below it, skin moves with the body
    this.waistY = this.chin + (this.bottom - this.chin) * 0.5;
    this.hairBottom = L.hair.y + L.hair.h;
    this.parts = data.parts.map((p, i) => this._part(p, imgs[i]));
    this.byName = Object.fromEntries(this.parts.map(p => [p.name, p]));
    this.clip = this.parts.find(p => p.role === 'clip');
    this.mask = null;
  }

  _part(p, img) {
    const gl = this.gl;
    const cell = p.group === 'head' ? (p.role === 'patch' || p.role === 'iris' || p.role === 'clip' ? 8 : 12) : 18;
    // alpha-trim: keep cells that hold any ink (plus a one-cell margin)
    const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const A = cx.getImageData(0, 0, p.w, p.h).data;
    const nx = Math.max(1, Math.ceil(p.w / cell)), ny = Math.max(1, Math.ceil(p.h / cell));
    const ink = new Uint8Array(nx * ny);
    for (let y = 0; y < p.h; y += 2) for (let x = 0; x < p.w; x += 2) if (A[(y * p.w + x) * 4 + 3] > 2) ink[Math.floor(y / cell) * nx + Math.floor(x / cell)] = 1;
    const keep = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let k = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && ink[jj * nx + ii]) k = 1; }
      keep[j * nx + i] = k;
    }
    const vx = [], uv = [], idx = [], vid = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
    const V = (i, j) => {
      const k = j * (nx + 1) + i; if (vid[k] >= 0) return vid[k];
      const x = Math.min(i * cell, p.w), y = Math.min(j * cell, p.h);
      vx.push(p.x + x, p.y + y); uv.push(x / p.w, y / p.h); return (vid[k] = vx.length / 2 - 1);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (keep[j * nx + i]) {
      const a = V(i, j), b = V(i + 1, j), c = V(i, j + 1), d = V(i + 1, j + 1); idx.push(a, b, c, b, d, c);
    }
    const rest = new Float32Array(vx), pos = new Float32Array(vx);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    const la = gl.getAttribLocation(this.sh.p, 'a_pos'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    const ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const lu = gl.getAttribLocation(this.sh.p, 'a_uv'); gl.enableVertexAttribArray(lu); gl.vertexAttribPointer(lu, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    const I = vx.length / 2 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { ...p, tex: texture(gl, img), vao, pb, rest, pos, count: idx.length, itype: I instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }

  // -------------------------------------------------------------- deformation
  // P: { yaw, pitch, roll (deg), lean (deg), bodyTurn (-1..1), breath (0..1), bob (px),
  //      eyeX, eyeY (-1..1), hair: { bangs:[x,y], L:[x,y], R:[x,y], back:[x,y], hem:[x,y], acc:[x,y] } }
  pose(P) {
    const { hc, R, neck } = this;
    const yaw = (P.yaw || 0) * DEG, pitch = (P.pitch || 0) * DEG, roll = (P.roll || 0) * DEG;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const lean = (P.lean || 0) * DEG, cl = Math.cos(lean), sl = Math.sin(lean);
    const breath = P.breath || 0, bob = P.bob || 0, turn = P.bodyTurn || 0;
    const H = P.hair || {}, z2 = [0, 0];
    const hb = H.bangs || z2, hL = H.L || z2, hR = H.R || z2, hk = H.back || z2, hm = H.hem || z2, ha = H.acc || z2;
    const fw = this.L.face.w, fh = this.L.face.h;
    const eyeX = clamp(P.eyeX || 0, -1, 1), eyeY = clamp(P.eyeY || 0, -1, 1);
    const pivX = (this.L.figure.x + this.L.figure.w / 2), pivY = this.bottom;            // hips: planted
    const span = this.bottom - this.top;
    // where the neck lands after breath + lean (the head rides on it)
    const neckLift = breath * 1.6 + bob;
    const nwy = clamp((pivY - neck.y) / span, 0, 1);
    const nx0 = neck.x + turn * 5 * nwy, ny0 = neck.y - neckLift;
    const nX = pivX + (nx0 - pivX) * cl - (ny0 - pivY) * sl, nY = pivY + (nx0 - pivX) * sl + (ny0 - pivY) * cl;
    const headDX = nX - neck.x, headDY = nY - neck.y;
    this.headPos = { x: hc.x + headDX, y: hc.y + headDY };

    // the body's own motion for a point: breath, bob, the shoulders' turn, the lean about the planted hips
    const bodyXf = (x, y) => {
      // 6. breath: chest and shoulders rise, the chest widens a hair
      const chest = smooth((y - (this.shoulderY - 60)) / 90) * (1 - smooth((y - this.waistY + 40) / 160));
      const sh = 1 - smooth((y - this.shoulderY - 40) / 200);
      y -= breath * (1.3 * sh + 1.1 * chest) + bob * (1 - smooth((y - this.waistY) / 300));
      x += (x - pivX) * breath * 0.004 * chest;
      // 7. the upper body turns a little with the head (shoulders lead, hips stay)
      x += turn * 5 * clamp((pivY - y) / span, 0, 1);
      // 8. lean about the planted hips
      const dx = x - pivX, dy = y - pivY;
      return [pivX + dx * cl - dy * sl, pivY + dx * sl + dy * cl];
    };
    const neckW = {};
    for (const p of this.parts) {
      const r = p.rest, o = p.pos, role = p.role, head = p.group === 'head';
      const crown = this.L.face.y, jaw = hc.y + R.y * 0.4;
      for (let i = 0; i < r.length; i += 2) {
        let x = r[i], y = r[i + 1];
        // 1. local: the iris looks around inside its clip
        if (role === 'iris') { x += eyeX * this.eyeW * 0.24; y += eyeY * this.eyeH * 0.2; }
        // 2. hair and cloth springs (offsets in art px, weighted along the strand)
        if (role === 'front_hair') {
          if (y < this.eyeY - this.eyeH * 0.3 && Math.abs(x - hc.x) < fw * 0.42) {
            const w = smooth((y - this.L.face.y) / (this.eyeY - this.L.face.y)) * 0.9;
            x += hb[0] * w; y += hb[1] * w * 0.4;
          } else {
            const w = Math.pow(clamp((y - this.eyeY + this.eyeH) / (this.hairBottom - this.eyeY), 0, 1), 1.25);
            const s = smooth((x - hc.x) / (fw * 0.5) * 0.5 + 0.5);              // 0 left .. 1 right
            x += lerp(hL[0], hR[0], s) * w; y += lerp(hL[1], hR[1], s) * w * 0.5;
          }
        } else if (role === 'back_hair') {
          const w = Math.pow(clamp((y - (this.L.face.y + fh * 0.55)) / (this.hairBottom - this.L.face.y), 0, 1), 1.15);
          const s = smooth((x - hc.x) / fw * 0.5 + 0.5);
          x += (hk[0] + lerp(hL[0], hR[0], s) * 0.35) * w; y += hk[1] * w * 0.4;
        } else if (role === 'accessory') {
          const w = Math.pow(clamp((y - this.chin) / (this.waistY - this.chin), 0, 1.4), 1.3);
          x += ha[0] * w; y += ha[1] * w * 0.4;
        }
        if ((role === 'body' || role === 'fix') && !head && y > this.waistY) {
          const w = Math.pow(clamp((y - this.waistY) / (this.bottom - this.waistY), 0, 1), 1.6)
            * clamp(Math.abs(x - pivX) / (fw * 0.9), 0.25, 1);                  // the hem swings, the legs don't
          x += hm[0] * w; y += hm[1] * w * 0.3;
        }
        if (head) {
          // 3. the head turns as a ball: a point at depth z slides sideways by z·sin(yaw)
          //    (hair below the chin follows less and less)
          let hw = 1;
          if (y > this.chin) hw = 1 - smooth((y - this.chin) / (fh * 1.4)) * (role === 'back_hair' || role === 'front_hair' ? 0.8 : 0);
          // depth off the skull: none at the crown (front and back hair meet there and must move as one),
          // the bangs' tips stand forward, the back hair sits behind the head from the ears down
          const depth = role === 'front_hair' ? 0.16 * smooth((y - crown) / (this.eyeY - crown))
            : role === 'back_hair' ? -0.42 * smooth((y - hc.y + R.y * 0.2) / (jaw - hc.y + R.y * 0.2)) : 0;
          const u = (x - hc.x) / R.x, v = (y - hc.y) / R.y;
          const zs = Math.sqrt(Math.max(0, 1 - 0.78 * u * u - 0.5 * v * v)) + depth;
          const u1 = u * cy + zs * sy * 0.92;
          const zr = -u * sy + zs * cy;
          const v1 = v * cp + zr * sp * 0.92;                                  // +pitch: the face tips down (chin to chest)
          const X = hc.x + u1 * R.x, Y = hc.y + v1 * R.y;
          x = lerp(x, X, hw); y = lerp(y, Y, hw);
          // 4. roll about the neck
          const dx = x - neck.x, dy = y - neck.y, rr = roll * hw;
          const c = rr === roll ? cr : Math.cos(rr), s = rr === roll ? sr : Math.sin(rr);
          x = neck.x + dx * c - dy * s; y = neck.y + dx * s + dy * c;
          // 5. ride on the neck
          x += headDX; y += headDY;
        } else {
          [x, y] = bodyXf(x, y);
        }
        o[i] = x; o[i + 1] = y;
        // the neck is a hinge: below the chin, skin (not hair) follows the head less and the body more, so the
        // neck never slides over the collar (blended after the head's lean, below)
        if (neckW && head && role !== 'front_hair' && role !== 'back_hair' && r[i + 1] > this.chin) {
          const w = smooth((r[i + 1] - this.chin) / (this.collarY - this.chin));
          if (w > 0) (neckW[p.name] ||= []).push(i, w, ...bodyXf(r[i], r[i + 1]));
        }
      }
      // the lean also carries the head group: rotate it rigidly about the hips at the neck
      if (head && lean) for (let i = 0; i < o.length; i += 2) {
        // (head already rides on the leaned neck through headDX/DY; turn the head with the lean too)
        const dx = o[i] - this.headPos.x, dy = o[i + 1] - this.headPos.y;
        o[i] = this.headPos.x + dx * cl - dy * sl; o[i + 1] = this.headPos.y + dx * sl + dy * cl;
      }
      const nw = neckW[p.name];
      if (nw) for (let j = 0; j < nw.length; j += 4) { const i = nw[j], w = nw[j + 1]; o[i] = lerp(o[i], nw[j + 2], w); o[i + 1] = lerp(o[i + 1], nw[j + 3], w); }
    }
  }

  // -------------------------------------------------------------- drawing
  // vis: { eyes: 'open'|'half'|'closed', mouth: 'rest'|'a'|'i'|'o', expr: 'neutral'|name, exprMix?: 0..1 }
  // xf: [scale, ox, oy] art px -> target px; dst: target (or null for the canvas); mask: a target for the eye clip
  draw(vis, xf, dst, maskTarget) {
    const gl = this.gl, sh = this.sh;
    const W = dst ? dst.w : gl.drawingBufferWidth, H = dst ? dst.h : gl.drawingBufferHeight;
    gl.useProgram(sh.p);
    gl.uniform2f(sh.u.u_res, W, H); gl.uniform3f(sh.u.u_xf, xf[0], xf[1], xf[2]);
    gl.uniform1i(sh.u.u_tex, 0); gl.uniform1i(sh.u.u_mask, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const upload = p => { gl.bindBuffer(gl.ARRAY_BUFFER, p.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.pos); };
    const one = (p, a = 1, useMask = 0) => {
      if (a <= 0.001) return;
      upload(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
      gl.uniform1f(sh.u.u_alpha, a); gl.uniform1f(sh.u.u_useMask, useMask);
      gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, p.itype, 0);
    };
    // the eye clip goes into the mask target first
    if (this.clip && maskTarget) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);   // no feedback loop into the mask
      gl.bindFramebuffer(gl.FRAMEBUFFER, maskTarget.fb); gl.viewport(0, 0, maskTarget.w, maskTarget.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      one(this.clip);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null); gl.viewport(0, 0, W, H);
    if (maskTarget) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskTarget.tex); }
    const expr = vis.expr && vis.expr !== 'neutral' ? 'expr:' + vis.expr : null;
    const eyes = vis.eyes && vis.eyes !== 'open' ? 'eyes:' + vis.eyes : null;
    const mouth = vis.mouth && vis.mouth !== 'rest' ? 'mouth:' + vis.mouth : null;
    // order: base layers, (whites, iris), expression, lids, mouth, front hair
    const later = [];
    for (const p of this.parts) {
      if (p.role === 'clip') continue;
      if (p.role === 'front_hair') { later.push(p); continue; }
      if (p.role === 'iris') { one(p, 1, maskTarget ? 1 : 0); continue; }
      if (p.role === 'patch') {
        if (p.state === 'iris_base') { one(p); continue; }
        continue;
      }
      one(p);
    }
    const pick = st => this.parts.find(p => p.state === st);
    if (expr) one(pick(expr), vis.exprMix ?? 1);
    if (eyes) one(pick(eyes));
    // the mouth: an expression's own mouth (if it was cut apart) holds while silent (an open one only for a beat,
    // vis.open); while talking an open
    // expression mouth (laugh, gasp) flaps against the rest mouth, a closed one (pout) holds under a / i / o
    const em = expr && pick('exprm:' + vis.expr), kind = em && this.data.expr_mouth?.[vis.expr];
    if (em && !vis.talk) { if (kind !== 'open' || vis.open !== false) one(em, vis.exprMix ?? 1); }
    else if (em && kind === 'open') { if (mouth) one(em); }
    else if (em) { one(em); if (mouth) one(pick(mouth)); }
    else if (mouth) one(pick(mouth));
    for (const p of later) one(p);
  }
}
