// live2d-novel · stage.js: the scene. Background depth layers with camera parallax and a variant
// crossfade (dusk -> night), characters drawn into their own buffers and laid in with the scene's
// light (rim from the light side, ambient tint), lantern glow and floating light, then bloom, grade,
// vignette. Pure function of the frame state it is given: render(state) draws exactly that.

import { Rig, shader, texture, target, loadImage } from './rig.js';
import { clamp, lerp, noise } from './principles.js';

const QUAD_VS = `#version 300 es
in vec2 a_p;
uniform vec4 u_rect;   // x, y, w, h in px (y down)
uniform vec2 u_res;
uniform vec4 u_uv;     // u0, v0, u1, v1
out vec2 v_uv; out vec2 v_scr;
void main() {
  vec2 p = u_rect.xy + a_p * u_rect.zw;
  v_uv = mix(u_uv.xy, u_uv.zw, a_p); v_scr = p / u_res;
  gl_Position = vec4(p / u_res * 2.0 - 1.0, 0.0, 1.0); gl_Position.y = -gl_Position.y;
}`;
const TEX_FS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_t; uniform float u_a; uniform vec3 u_mul; out vec4 o;
void main() { vec4 c = texture(u_t, v_uv); o = vec4(c.rgb * u_mul, c.a) * u_a; }`;
// a render target read back (flipped v)
const RT_FS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_t; uniform float u_a; out vec4 o;
void main() { o = texture(u_t, vec2(v_uv.x, 1.0 - v_uv.y)) * u_a; }`;
// character over the scene: rim light on the edge that faces the light, ambient tint, dim
const CHAR_FS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_t; uniform vec2 u_px; uniform vec2 u_dir; uniform vec3 u_rim; uniform float u_rimAmt;
uniform vec3 u_tint; uniform float u_tintAmt; uniform float u_dim; uniform float u_a; uniform vec3 u_shadow;
out vec4 o;
float A(vec2 d) { return texture(u_t, vec2(v_uv.x, 1.0 - v_uv.y) + d * u_px).a; }
void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec4 c = texture(u_t, uv);
  if (c.a < 0.002) { o = vec4(0); return; }
  vec3 col = c.rgb / c.a;
  // how much of the character lies toward the light: an edge with empty space on the light side
  float open = 0.0;
  for (int i = 1; i <= 6; i++) open += 1.0 - A(u_dir * float(i) * 2.2);
  open /= 6.0;
  float rim = smoothstep(0.15, 0.85, open);
  // the far side falls into soft shade (a turned-away edge)
  float shade = 0.0;
  for (int i = 1; i <= 5; i++) shade += 1.0 - A(-u_dir * float(i) * 4.0);
  shade = smoothstep(0.2, 1.0, shade / 5.0);
  col = mix(col, col * u_tint, u_tintAmt);
  col = mix(col, col * u_shadow, shade * 0.35);
  col += u_rim * rim * u_rimAmt * (0.6 + 0.4 * dot(col, vec3(0.333)));
  col *= u_dim;
  o = vec4(col, 1.0) * c.a * u_a;
}`;
// points: glows, motes, stars, sky lanterns
const PT_VS = `#version 300 es
in vec4 a_d;  // x, y (px), size (px), alpha
in vec3 a_c;
uniform vec2 u_res;
out vec4 v_c;
void main() {
  gl_Position = vec4(a_d.xy / u_res * 2.0 - 1.0, 0.0, 1.0); gl_Position.y = -gl_Position.y;
  gl_PointSize = a_d.z; v_c = vec4(a_c, a_d.w);
}`;
const PT_FS = `#version 300 es
precision highp float;
in vec4 v_c; uniform float u_kind; out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d);
  float a;
  if (u_kind < 0.5) a = exp(-r * r * 3.2) * (1.0 - smoothstep(0.85, 1.0, r));      // soft glow
  else if (u_kind < 1.5) a = smoothstep(1.0, 0.0, r) * smoothstep(1.0, 0.25, r) + exp(-r * r * 40.0);  // mote
  else { float x = max(0.0, 1.0 - abs(d.x) * 6.0) * max(0.0, 1.0 - abs(d.y)) + max(0.0, 1.0 - abs(d.y) * 6.0) * max(0.0, 1.0 - abs(d.x));
         a = exp(-r * r * 30.0) + 0.35 * x * (1.0 - r); }                                   // star
  o = vec4(v_c.rgb * a * v_c.a, 0.0);                                                       // additive
}`;
// sky lantern: a small paper lantern, lit from inside
const LAN_FS = `#version 300 es
precision highp float;
in vec4 v_c; out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float body = smoothstep(0.42, 0.36, abs(d.x) * (1.0 + 0.25 * d.y)) * smoothstep(0.62, 0.55, abs(d.y + 0.05));
  float glow = exp(-dot(d, d) * 2.6);
  vec3 c = mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.85, 0.55), smoothstep(0.5, -0.4, d.y));
  o = vec4(c * (body * 1.1 + glow * 0.55) * v_c.a, body * v_c.a * 0.9);
}`;
const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_t; uniform vec2 u_d; out vec4 o;
void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  float w[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec4 c = texture(u_t, uv) * w[0];
  for (int i = 1; i < 5; i++) { c += texture(u_t, uv + u_d * float(i)) * w[i]; c += texture(u_t, uv - u_d * float(i)) * w[i]; }
  o = c;
}`;
const BRIGHT_FS = `#version 300 es
precision highp float;
// bright pass; where a character covers the frame it feeds bloom only weakly (painted skin and white hair
// would bloom into a glow, and a clean cel look keeps faces crisp: the light belongs to lamps and sky)
in vec2 v_uv; uniform sampler2D u_t; uniform sampler2D u_c; uniform float u_th; uniform float u_cov; out vec4 o;
void main() { vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y); vec3 c = texture(u_t, uv).rgb; float l = max(c.r, max(c.g, c.b));
  float cov = texture(u_c, uv).a;
  o = vec4(c * smoothstep(u_th, u_th + 0.25, l) * (1.0 - u_cov * cov), 1.0); }`;
const FINAL_FS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_t; uniform sampler2D u_b; uniform float u_bloom;
uniform vec3 u_lift; uniform vec3 u_gain; uniform float u_gamma; uniform float u_sat; uniform float u_vig;
uniform float u_fade; uniform vec3 u_fadeCol; uniform float u_grain; uniform float u_time; uniform vec2 u_res;
out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec3 c = texture(u_t, uv).rgb + texture(u_b, uv).rgb * u_bloom;
  c = c * u_gain + u_lift * (1.0 - c);
  c = pow(max(c, 0.0), vec3(1.0 / u_gamma));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, u_sat);
  vec2 q = v_uv - 0.5; c *= 1.0 - u_vig * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.82)) * 1.25);
  c += (h(v_uv * u_res + u_time * 61.0) - 0.5) * u_grain;
  c = mix(c, u_fadeCol, u_fade);
  o = vec4(c, 1.0);
}`;

export class Stage {
  constructor(canvas, { w = 1920, h = 1080, scale = 1 } = {}) {
    this.cv = canvas; this.W = w; this.H = h; this.scale = scale;
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    const gl = this.gl = canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL2 is required');
    this.px = [canvas.width, canvas.height];
    this.p = {
      tex: shader(gl, QUAD_VS, TEX_FS), rt: shader(gl, QUAD_VS, RT_FS), chr: shader(gl, QUAD_VS, CHAR_FS),
      blur: shader(gl, QUAD_VS, BLUR_FS), bright: shader(gl, QUAD_VS, BRIGHT_FS), fin: shader(gl, QUAD_VS, FINAL_FS),
      pt: shader(gl, PT_VS, PT_FS), lan: shader(gl, PT_VS, LAN_FS),
    };
    // unit quad
    this.qvao = gl.createVertexArray(); gl.bindVertexArray(this.qvao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    for (const k in this.p) { const l = gl.getAttribLocation(this.p[k].p, 'a_p'); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); } }
    // points
    this.pvao = gl.createVertexArray(); gl.bindVertexArray(this.pvao);
    this.pbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
    const ld = gl.getAttribLocation(this.p.pt.p, 'a_d'), lc = gl.getAttribLocation(this.p.pt.p, 'a_c');
    gl.enableVertexAttribArray(ld); gl.vertexAttribPointer(ld, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(lc); gl.vertexAttribPointer(lc, 3, gl.FLOAT, false, 28, 16);
    gl.bindVertexArray(null);
    const [W, H] = this.px;
    this.rt = { scene: target(gl, W, H), bg: target(gl, W, H), bgb: target(gl, W, H), chr: target(gl, W, H), mask: target(gl, W, H),
      b1: target(gl, W >> 2, H >> 2), b2: target(gl, W >> 2, H >> 2), d1: target(gl, W >> 1, H >> 1), d2: target(gl, W >> 1, H >> 1) };
    this.bgs = {}; this.cast = {};
  }

  async loadBg(name, base) {
    const gl = this.gl, j = await (await fetch(base + 'bg.json')).json();
    const root = base.replace(/[^/]+\/$/, '');      // bg.json paths are relative to the parent
    const tex = async f => texture(gl, await loadImage(root + f));
    const L = {}; for (const l of j.layers) L[l.name] = { ...l, tex: await tex(l.file) };
    const V = {}; for (const [k, v] of Object.entries(j.variants || {})) V[k] = { far: await tex(v.far), near: await tex(v.near), lights: v.lights };
    this.bgs[name] = { ...j, L, V };
  }
  async loadCast(name, base) { this.cast[name] = await Rig.load(this.gl, base); return this.cast[name]; }

  // ------------------------------------------------------------- drawing helpers
  _use(prog) { const gl = this.gl; gl.useProgram(prog.p); gl.uniform2f(prog.u.u_res, this.px[0], this.px[1]); return prog; }
  _bind(rt) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, rt ? rt.fb : null); gl.viewport(0, 0, rt ? rt.w : this.px[0], rt ? rt.h : this.px[1]); }
  _quad(prog, rect, uv = [0, 0, 1, 1], res = this.px) {
    const gl = this.gl; gl.uniform2f(prog.u.u_res, res[0], res[1]);
    gl.uniform4f(prog.u.u_rect, rect[0], rect[1], rect[2], rect[3]); gl.uniform4f(prog.u.u_uv, uv[0], uv[1], uv[2], uv[3]);
    gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  _tex(t, unit = 0) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  _points(prog, data, kind, add = true) {
    if (!data.length) return;
    const gl = this.gl; gl.useProgram(prog.p); gl.uniform2f(prog.u.u_res, this.px[0], this.px[1]);
    if (prog.u.u_kind) gl.uniform1f(prog.u.u_kind, kind);
    gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, data.length / 7);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // where a background layer of depth d sits for this camera (px rect, logical 1920 space -> device)
  _layerRect(bg, d, cam) {
    const k = this.scale, over = 1.06 + 0.04 * d;              // overscan so parallax never shows an edge
    const z = 1 + (cam.zoom - 1) * (0.35 + 0.65 * d);
    const w = this.W * over * z, h = this.H * over * z;
    const cx = this.W / 2 - cam.x * 120 * d - (cam.zoom - 1) * (cam.fx - this.W / 2) * d * 0.9;
    const cy = this.H / 2 - cam.y * 60 * d - (cam.zoom - 1) * (cam.fy - this.H / 2) * d * 0.9;
    return [(cx - w / 2) * k, (cy - h / 2) * k, w * k, h * k];
  }
  // camera for the character plane (depth 1.15: a touch in front of the near layer)
  _camXf(cam) {
    const d = 1.15, z = 1 + (cam.zoom - 1) * (0.35 + 0.65 * d);
    const cx = this.W / 2 - cam.x * 120 * d - (cam.zoom - 1) * (cam.fx - this.W / 2) * d * 0.9;
    const cy = this.H / 2 - cam.y * 60 * d - (cam.zoom - 1) * (cam.fy - this.H / 2) * d * 0.9;
    return p => [(cx + (p[0] - this.W / 2) * z), (cy + (p[1] - this.H / 2) * z), z];
  }

  render(S) {
    const gl = this.gl, k = this.scale, [W, H] = this.px, t = S.time || 0;
    const cam = { x: 0, y: 0, zoom: 1, fx: this.W / 2, fy: this.H * 0.4, ...(S.cam || {}) };
    if (S.cam && S.cam.shake) { cam.x += noise(t * 9, 3) * S.cam.shake; cam.y += noise(t * 9.7, 5) * S.cam.shake; }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // ---- background into rt.bg
    this._bind(this.rt.bg); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const bg = this.bgs[S.bg?.name], mix = clamp(S.bg?.mix ?? 0), V = bg && S.bg.variant ? bg.V[S.bg.variant] : null;
    const L = S.light || {};
    if (bg) {
      const tp = this._use(this.p.tex); gl.uniform1i(tp.u.u_t, 0);
      const draw = (tex, d, a, mul = [1, 1, 1]) => { if (a <= 0.001) return; this._use(tp); gl.uniform1f(tp.u.u_a, a); gl.uniform3f(tp.u.u_mul, ...mul); this._tex(tex); this._quad(tp, this._layerRect(bg, d, cam)); };
      const dFar = bg.L.far.depth, dNear = bg.L.near.depth;
      draw(bg.L.far.tex, dFar, 1);
      if (V) draw(V.far, dFar, mix);
      // sky things live between the far plate and the near structures
      this._sky(S, bg, cam, dFar, t, mix);
      draw(bg.L.near.tex, dNear, 1);
      if (V) draw(V.near, dNear, mix);
      this._glows(S, bg, V, cam, dNear, t, mix, 'bg');
    }
    // ---- depth of field on the background (characters stay sharp)
    let bgTex = this.rt.bg.tex;
    const dof = S.dof || 0;
    if (dof > 0.01) {
      const bp = this._use(this.p.blur); gl.uniform1i(bp.u.u_t, 0);
      this._bind(this.rt.d1); this._tex(this.rt.bg.tex); gl.disable(gl.BLEND);
      gl.uniform2f(bp.u.u_d, dof * 2.2 / (W >> 1), 0); this._quad(bp, [0, 0, W >> 1, H >> 1], [0, 0, 1, 1], [W >> 1, H >> 1]);
      this._bind(this.rt.d2); this._tex(this.rt.d1.tex);
      gl.uniform2f(bp.u.u_d, 0, dof * 2.2 / (H >> 1)); this._quad(bp, [0, 0, W >> 1, H >> 1], [0, 0, 1, 1], [W >> 1, H >> 1]);
      gl.enable(gl.BLEND);
    }
    // ---- scene = bg (sharp mixed with blurred) + characters + foreground light
    this._bind(this.rt.bgb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);   // character coverage
    this._bind(this.rt.scene); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const rp = this._use(this.p.rt); gl.uniform1i(rp.u.u_t, 0);
    this._tex(bgTex); gl.uniform1f(rp.u.u_a, 1); this._quad(rp, [0, 0, W, H]);
    if (dof > 0.01) { this._tex(this.rt.d2.tex); gl.uniform1f(rp.u.u_a, clamp(dof * 1.4)); this._quad(rp, [0, 0, W, H]); }

    const camXf = this._camXf(cam);
    for (const a of (S.actors || [])) {
      const rig = this.cast[a.name]; if (!rig || (a.alpha ?? 1) <= 0.001) continue;
      // placement: a.x (0..1 across), a.y (px from the top where the head top sits), a.h (px the figure spans)
      const fig = rig.L.figure, s0 = (a.h || 1150) / fig.h;
      const sx = a.x * this.W - (fig.x + fig.w / 2) * s0, sy = (a.y ?? 90) - fig.y * s0;
      const [ox, oy, z] = camXf([sx, sy]);
      rig.pose(a.P);
      this._bind(this.rt.chr); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      rig.draw(a.vis, [s0 * z * k, ox * k, oy * k], this.rt.chr, this.rt.mask);
      // composite with the scene's light
      this._bind(this.rt.scene);
      const cp = this._use(this.p.chr); gl.uniform1i(cp.u.u_t, 0); this._tex(this.rt.chr.tex);
      const dir = L.rimDir || [-1, -0.4], dl = Math.hypot(dir[0], dir[1]) || 1;
      gl.uniform2f(cp.u.u_px, 1 / W * k, 1 / H * k); gl.uniform2f(cp.u.u_dir, dir[0] / dl, dir[1] / dl);
      gl.uniform3f(cp.u.u_rim, ...(L.rim || [1, 0.75, 0.5])); gl.uniform1f(cp.u.u_rimAmt, L.rimAmt ?? 0.35);
      gl.uniform3f(cp.u.u_tint, ...(L.tint || [1, 1, 1])); gl.uniform1f(cp.u.u_tintAmt, L.tintAmt ?? 0);
      gl.uniform3f(cp.u.u_shadow, ...(L.shadow || [0.75, 0.75, 0.9]));
      gl.uniform1f(cp.u.u_dim, a.dim ?? 1); gl.uniform1f(cp.u.u_a, a.alpha ?? 1);
      this._quad(cp, [0, 0, W, H]);
      this._bind(this.rt.bgb); const rq = this._use(this.p.rt); gl.uniform1i(rq.u.u_t, 0); gl.uniform1f(rq.u.u_a, a.alpha ?? 1); this._quad(rq, [0, 0, W, H]);
      this._bind(this.rt.scene);
    }
    if (bg) this._glows(S, bg, V, cam, bg.L.near.depth, t, mix, 'fg');

    // ---- bloom
    const bl = S.grade?.bloom ?? 0.35;
    gl.disable(gl.BLEND);
    const bt = this._use(this.p.bright); gl.uniform1i(bt.u.u_t, 0); gl.uniform1f(bt.u.u_th, S.grade?.bloomTh ?? 0.72);
    gl.uniform1i(bt.u.u_c, 1); gl.uniform1f(bt.u.u_cov, S.grade?.charBloom != null ? 1 - S.grade.charBloom : 0.85);
    this._bind(this.rt.b1); this._tex(this.rt.scene.tex); this._tex(this.rt.bgb.tex, 1); this._quad(bt, [0, 0, W >> 2, H >> 2], [0, 0, 1, 1], [W >> 2, H >> 2]);
    const bp = this._use(this.p.blur); gl.uniform1i(bp.u.u_t, 0);
    this._tex(null, 1);
    for (let i = 0; i < 2; i++) {
      this._bind(this.rt.b2); this._tex(this.rt.b1.tex); gl.uniform2f(bp.u.u_d, (1.6 + i) / (W >> 2), 0); this._quad(bp, [0, 0, W >> 2, H >> 2], [0, 0, 1, 1], [W >> 2, H >> 2]);
      this._bind(this.rt.b1); this._tex(this.rt.b2.tex); gl.uniform2f(bp.u.u_d, 0, (1.6 + i) / (H >> 2)); this._quad(bp, [0, 0, W >> 2, H >> 2], [0, 0, 1, 1], [W >> 2, H >> 2]);
    }
    // ---- final
    this._bind(null);
    const fp = this._use(this.p.fin); gl.uniform1i(fp.u.u_t, 0); gl.uniform1i(fp.u.u_b, 1);
    this._tex(this.rt.scene.tex, 0); this._tex(this.rt.b1.tex, 1);
    const G = { lift: [0, 0, 0], gain: [1, 1, 1], gamma: 1, sat: 1, vig: 0.35, grain: 0.012, ...(S.grade || {}) };
    gl.uniform1f(fp.u.u_bloom, bl); gl.uniform3f(fp.u.u_lift, ...G.lift); gl.uniform3f(fp.u.u_gain, ...G.gain);
    gl.uniform1f(fp.u.u_gamma, G.gamma); gl.uniform1f(fp.u.u_sat, G.sat); gl.uniform1f(fp.u.u_vig, G.vig);
    gl.uniform1f(fp.u.u_fade, clamp(S.fade ?? 0)); gl.uniform3f(fp.u.u_fadeCol, ...(S.fadeCol || [0, 0, 0]));
    gl.uniform1f(fp.u.u_grain, G.grain); gl.uniform1f(fp.u.u_time, Math.floor(t * 24) / 24); gl.uniform2f(fp.u.u_res, W, H);
    this._quad(fp, [0, 0, W, H]);
    gl.enable(gl.BLEND);
    this._tex(null, 1);
  }

  // stars (night) and rising sky lanterns, behind the near layer
  _sky(S, bg, cam, d, t, mix) {
    const F = S.fx || {}, k = this.scale, r = this._layerRect(bg, d, cam);
    const P = (u, v) => [r[0] + u * r[2], r[1] + v * r[3]];
    const night = F.stars ?? mix;
    if (night > 0.01) {
      const pts = [];
      for (let i = 0; i < 140; i++) {
        const u = hash(i, 1), v = hash(i, 2) * 0.42, [x, y] = P(u, v);
        const tw = 0.55 + 0.45 * Math.sin(t * (1.3 + hash(i, 3) * 2.4) + hash(i, 4) * 6.28);
        const big = hash(i, 5) > 0.93;
        pts.push(x, y, (big ? 15 : 6 + hash(i, 6) * 4) * k, night * tw * (big ? 0.9 : 0.55) * (1 - v * 1.4), 0.85, 0.9, 1.0);
      }
      this._points(this.p.pt, pts, 2);
    }
    const lan = F.lanterns || 0;
    if (lan > 0.01) {
      const pts = [];
      for (let i = 0; i < 26; i++) {
        const sp = 0.012 + hash(i, 7) * 0.018, ph = hash(i, 8);
        const v = 0.62 - ((t * sp + ph) % 1) * 0.75, u = hash(i, 9) * 0.9 + 0.05 + 0.01 * Math.sin(t * 0.6 + i);
        if (v < -0.05) continue;
        const [x, y] = P(u, v), sz = (8 + hash(i, 10) * 16) * (0.6 + v) * k;
        const fl = 0.85 + 0.15 * noise(t * 3 + i * 7, 4);
        pts.push(x, y, sz * 3.2, lan * fl * 0.35 * smoothIn(v), 1.0, 0.62, 0.3);
      }
      this._points(this.p.pt, pts, 0);
      const body = [];
      for (let i = 0; i < 26; i++) {
        const sp = 0.012 + hash(i, 7) * 0.018, ph = hash(i, 8);
        const v = 0.62 - ((t * sp + ph) % 1) * 0.75, u = hash(i, 9) * 0.9 + 0.05 + 0.01 * Math.sin(t * 0.6 + i);
        if (v < -0.05) continue;
        const [x, y] = P(u, v), sz = (8 + hash(i, 10) * 16) * (0.6 + v) * k;
        body.push(x, y, sz, lan * smoothIn(v), 1, 1, 1);
      }
      this._points(this.p.lan, body, 0, false);
    }
  }

  // lantern glow on the light points of the near layer, motes drifting in front
  _glows(S, bg, V, cam, d, t, mix, pass) {
    const F = S.fx || {}, k = this.scale, r = this._layerRect(bg, d, cam);
    const sx = r[2] / bg.w, sy = r[3] / bg.h;
    if (pass === 'bg' && (F.glow ?? 1) > 0.01) {
      const pts = [], lights = mix > 0.5 && V?.lights?.length ? V.lights : bg.lights || [];
      const amt = (F.glow ?? 1) * (0.55 + 0.75 * mix);
      lights.forEach((l, i) => {
        const fl = 0.82 + 0.12 * noise(t * 2.1 + i * 3.7, 11) + 0.06 * noise(t * 7.3 + i, 13);
        pts.push(r[0] + l.x * sx, r[1] + l.y * sy, Math.min(420, l.r * sx * 9) , amt * fl * 0.5, 1.0, 0.68, 0.32);
      });
      this._points(this.p.pt, pts, 0);
    }
    if (pass === 'fg' && (F.motes || 0) > 0) {
      const pts = [], n = Math.round(F.motes);
      for (let i = 0; i < n; i++) {
        const sp = 0.02 + hash(i, 21) * 0.05;
        const v = 1.05 - ((t * sp + hash(i, 22)) % 1) * 1.15;
        const u = (hash(i, 23) + 0.03 * Math.sin(t * (0.3 + hash(i, 24)) + i)) % 1;
        const depth = 0.6 + hash(i, 25) * 0.9, x = (u * this.W - cam.x * 120 * depth) * k, y = (v * this.H) * k;
        const sz = (3 + hash(i, 26) * 7) * depth * k, fl = 0.6 + 0.4 * Math.sin(t * (2 + hash(i, 27) * 3) + i);
        pts.push(x, y, sz * 3, 0.5 * fl * (F.moteAmt ?? 1), 1.0, 0.78, 0.45);
      }
      this._points(this.p.pt, pts, 1);
    }
  }
}

function hash(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
const smoothIn = v => clamp((v + 0.05) / 0.25);
