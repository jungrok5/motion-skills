// flash-step-arena · gpu.js — the WebGL2 half of a frame.
//
// 1. A screen-space fluid (stable fluids: advect · vorticity · buoyancy · pressure projection) that carries the
//    elemental energy — heat (fire), charge (chakra / plasma) and smoke — injected by the game as capsule splats.
//    Bodies are ellipse obstacles, so a stream of fire parts round a foe instead of passing through it. The fluid is
//    held in world place as the camera moves (a shift in the advection). This is the "2.5D fluid" idea from the
//    r4nM4 post: the sim runs on a 2D plane and is lit and composed into the 3D scene.
// 2. The compositor: a wet stone floor traced per pixel from the camera (flagstones, grout, puddles, ripples, point
//    lights with wet specular streaks, planar reflections from the game's mirrored layer), then the 2D layers (base:
//    bodies, shadows, decals · emit: light, added), the fluid lit as fire / charge / smoke, bloom, and the post
//    (radial blur, chromatic split, impact frames, tone map, grade, vignette, grain).
//
//   const G = createGPU(canvas, { preserve, quality })
//   G.resize(W, H)                         render size in device pixels
//   G.splat({ x, y, x2, y2, r, heat, charge, smoke, vx, vy })   screen px · px/s (queued for the next step)
//   G.step(dt, shiftPx, obstacles)        obstacles: [{ x, y, rx, ry }] screen px
//   G.render({ base, refl, emit, cam, lights, floor, post, time })
import { clamp } from './core.js';

const VS = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
`;

const FS = {
  // ---- fluid ----
  curl: `uniform sampler2D uV; uniform vec2 uT;
void main(){ float L = texture(uV, vUv - vec2(uT.x,0)).y, R = texture(uV, vUv + vec2(uT.x,0)).y, B = texture(uV, vUv - vec2(0,uT.y)).x, T = texture(uV, vUv + vec2(0,uT.y)).x;
  o = vec4(.5 * (R - L - T + B), 0, 0, 1); }`,
  forces: `uniform sampler2D uV, uC, uD; uniform vec2 uT; uniform float uDt, uCurl, uBuoyH, uBuoyC, uAsp;
uniform int uN; uniform vec4 uSA[24]; uniform vec4 uSV[24];
uniform int uNO; uniform vec4 uOb[24];
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.); return length(pa - ba * h); }
void main(){
  vec2 v = texture(uV, vUv).xy;
  float L = texture(uC, vUv - vec2(uT.x,0)).x, R = texture(uC, vUv + vec2(uT.x,0)).x, B = texture(uC, vUv - vec2(0,uT.y)).x, T = texture(uC, vUv + vec2(0,uT.y)).x, C = texture(uC, vUv).x;
  vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L)); f /= length(f) + 1e-4; f *= uCurl * C * vec2(1, -1);
  v += f * uDt;
  vec4 d = texture(uD, vUv);
  v.y += (d.r * uBuoyH + d.g * uBuoyC - d.b * .15) * uDt;
  vec2 pa = vUv * vec2(uAsp, 1.);
  for (int i = 0; i < 24; i++) { if (i >= uN) break;
    float dd = segD(pa, uSA[i].xy * vec2(uAsp, 1.), uSA[i].zw * vec2(uAsp, 1.));
    v += uSV[i].xy * exp(-dd * dd / max(uSV[i].z, 1e-7)); }
  for (int i = 0; i < 24; i++) { if (i >= uNO) break;
    vec2 q = (vUv - uOb[i].xy) / uOb[i].zw; float r = length(q);
    if (r < 1.) { vec2 n = q / max(r, 1e-4); float vn = dot(v, n); v -= n * min(vn, 0.) * (1. - r * .6); v *= mix(.35, 1., r); v += n * (1. - r) * 30.; } }
  o = vec4(v, 0, 1); }`,
  div: `uniform sampler2D uV; uniform vec2 uT;
void main(){ float L = texture(uV, vUv - vec2(uT.x,0)).x, R = texture(uV, vUv + vec2(uT.x,0)).x, B = texture(uV, vUv - vec2(0,uT.y)).y, T = texture(uV, vUv + vec2(0,uT.y)).y;
  vec2 c = texture(uV, vUv).xy;
  if (vUv.x - uT.x < 0.) L = -c.x; if (vUv.x + uT.x > 1.) R = -c.x; if (vUv.y + uT.y > 1.) T = -c.y; if (vUv.y - uT.y < 0.) B = -c.y;
  o = vec4(.5 * (R - L + T - B), 0, 0, 1); }`,
  scale: `uniform sampler2D uX; uniform float uK; void main(){ o = texture(uX, vUv) * uK; }`,
  jacobi: `uniform sampler2D uP, uDiv; uniform vec2 uT;
void main(){ float L = texture(uP, vUv - vec2(uT.x,0)).x, R = texture(uP, vUv + vec2(uT.x,0)).x, B = texture(uP, vUv - vec2(0,uT.y)).x, T = texture(uP, vUv + vec2(0,uT.y)).x;
  o = vec4((L + R + B + T - texture(uDiv, vUv).x) * .25, 0, 0, 1); }`,
  grad: `uniform sampler2D uP, uV; uniform vec2 uT;
void main(){ float L = texture(uP, vUv - vec2(uT.x,0)).x, R = texture(uP, vUv + vec2(uT.x,0)).x, B = texture(uP, vUv - vec2(0,uT.y)).x, T = texture(uP, vUv + vec2(0,uT.y)).x;
  o = vec4(texture(uV, vUv).xy - vec2(R - L, T - B), 0, 1); }`,
  advV: `uniform sampler2D uV; uniform vec2 uT; uniform float uDt, uDis; uniform vec2 uShift;
void main(){ vec2 c = vUv - uDt * texture(uV, vUv).xy * uT - uShift; vec2 v = texture(uV, c).xy;
  float e = step(0., c.x) * step(c.x, 1.) * step(0., c.y) * step(c.y, 1.);
  o = vec4(v * e / (1. + uDis * uDt), 0, 1); }`,
  advD: `uniform sampler2D uV, uD; uniform vec2 uT, uShift; uniform float uDt, uAsp; uniform vec4 uDis; uniform float uYield;
uniform int uN; uniform vec4 uSA[24]; uniform vec4 uSD[24]; uniform vec4 uSR[24];
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.); return length(pa - ba * h); }
void main(){ vec2 c = vUv - uDt * texture(uV, vUv).xy * uT - uShift; vec4 d = texture(uD, c);
  float e = step(0., c.x) * step(c.x, 1.) * step(0., c.y) * step(c.y, 1.); d *= e;
  vec4 k = exp(-uDis * uDt); float h0 = d.r; d *= k; d.b += (h0 - d.r) * uYield;
  vec2 pa = vUv * vec2(uAsp, 1.);
  for (int i = 0; i < 24; i++) { if (i >= uN) break;
    float dd = segD(pa, uSA[i].xy * vec2(uAsp, 1.), uSA[i].zw * vec2(uAsp, 1.));
    d += uSD[i] * exp(-dd * dd / max(uSR[i].x, 1e-7)); }
  o = min(d, vec4(6.)); }`,
  // ---- compositor ----
  compose: `uniform sampler2D uBase, uRefl, uEmit, uDye; uniform vec2 uRes; uniform float uTime;
uniform vec3 uCP, uCR, uCU, uCF; uniform float uFocal; uniform vec2 uCC;
uniform int uNL; uniform vec4 uLP[16]; uniform vec4 uLC[16];
uniform vec3 uMoonD, uMoonC; uniform vec3 uSlateA, uSlateB, uGrout, uAmb, uFog, uFire0, uFire1, uCh0, uCh1; uniform vec4 uFloor; uniform float uRain; // rowH, wetBase, arenaR, puddle · rain (0 = none, 1 = steady)
uniform vec2 uArena; uniform float uEmitGain, uFluidGain;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n21(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
vec3 fireCol(float h){ return h < .3 ? mix(vec3(0), uFire0 * .6, h / .3) : h < .9 ? mix(uFire0 * .6, uFire0, (h - .3) / .6) : h < 1.8 ? mix(uFire0, uFire1, (h - .9) / .9) : mix(uFire1, uFire1 * vec3(1.15, 1.2, 1.3), clamp((h - 1.8) / 1.5, 0., 1.)); }
vec3 chCol(float c){ return c < .8 ? mix(vec3(0), uCh0, c / .8) : mix(uCh0, uCh1, clamp((c - .8) / 1.2, 0., 1.)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 dir = normalize(uCR * (px.x - uCC.x) + uCU * (uCC.y - px.y) + uCF * uFocal);
  vec3 col = uFog * .6;
  if (dir.y < -1e-3) {
    float t = -uCP.y / dir.y; vec3 W = uCP + dir * t; vec2 g = W.xz;
    // flagstones: rows of irregular slabs, grout, per-slab tone, fine grain
    float rh = uFloor.x, row = floor(g.y / rh), zz = fract(g.y / rh);
    float wdt = .75 + h21(vec2(row, 3.1)) * .7, xr = g.x + h21(vec2(row, 7.7)) * 4., cl = floor(xr / wdt), xx = fract(xr / wdt);
    float ed = min(min(xx, 1. - xx) * wdt, min(zz, 1. - zz) * rh);
    float grout = smoothstep(.012, .03, ed), bevel = smoothstep(.03, .07, ed);
    float tone = h21(vec2(row, cl)) * .6 + fbm(g * 2.3) * .5 + fbm(g * 9.) * .18;
    vec3 alb = mix(uSlateA, uSlateB, clamp(tone, 0., 1.)) * mix(.95, 1.05, n21(g * 31.));
    alb = mix(uGrout, alb, grout);
    // puddles and the wet sheen
    float pud = smoothstep(.5, .64, fbm(g * .22 + 3.7) + (1. - grout) * .2);
    float wet = max(uFloor.y, pud * uFloor.w);
    alb *= mix(1., .55, wet);
    // normal: bevel at the slab edges + rain rings (only when it rains: one drop per cell, each its own time and size,
    // looked up in the 3 × 3 cells around, so no ring is cut at a cell's edge)
    vec2 eg = vec2(xx < .5 ? -1. : 1., zz < .5 ? -1. : 1.) * (1. - bevel) * .12 * grout;
    float rp = 0.;
    if (uRain > 0.) { vec2 rg = g * 2.4, cell = floor(rg);
      for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 cc = cell + vec2(float(a), float(b));
        float hs = h21(cc + 1.7); if (hs > uRain) continue;
        vec2 ctr = cc + vec2(h21(cc), h21(cc + 9.)); float per = .7 + h21(cc + 5.) * .8, ph = fract(uTime / per + h21(cc + 3.));
        float rr = length(rg - ctr) - ph * (.35 + .25 * hs); rp += sin(rr * 55.) * exp(-rr * rr * 160.) * (1. - ph) * (1. - ph); }
      rp *= mix(.25, 1., pud); }
    vec3 N = normalize(vec3(eg.x * (1. - wet) + rp * .25, 1., eg.y * (1. - wet) + rp * .25));
    vec3 V = -dir;
    float rough = mix(.25, 1., grout);
    vec3 c = alb * uAmb * (.85 + .3 * N.y);
    { vec3 L = normalize(uMoonD); float dif = max(dot(N, L), 0.); float sp = pow(max(dot(N, normalize(L + V)), 0.), mix(30., 400., wet)) * mix(.03, 1.6, wet) * rough;
      c += uMoonC * (alb * dif + sp); }
    for (int i = 0; i < 16; i++) { if (i >= uNL) break;
      vec3 L = uLP[i].xyz - W; float d = length(L); L /= d;
      float att = uLC[i].w / (1. + d * d / (uLP[i].w * uLP[i].w)) * smoothstep(uLP[i].w * 4., uLP[i].w * 1.5, d);
      float dif = max(dot(N, L), 0.);
      float sp = pow(max(dot(N, normalize(L + V)), 0.), mix(24., 260., wet)) * mix(.06, 2.2, wet);
      c += uLC[i].rgb * att * (alb * dif + sp * rough); }
    // planar reflection from the mirrored layer (blurred a little, broken by the ripples)
    vec2 ru = vec2(px.x, uRes.y - px.y) / uRes + vec2(rp * .004, 0.);
    vec4 rf = (texture(uRefl, ru) * .4 + texture(uRefl, ru + vec2(0, 2.5 / uRes.y)) * .3 + texture(uRefl, ru - vec2(0, 2.5 / uRes.y)) * .3);
    float fres = .2 + .8 * pow(1. - max(V.y, 0.), 3.);
    c += rf.rgb * mix(.18, .85, wet) * fres;
    // the arena fades into night beyond its edge
    float rA = length(g - uArena) ; float fo = smoothstep(uFloor.z, uFloor.z + 9., rA);
    col = mix(c, uFog, fo);
  }
  vec2 uv = vUv;
  vec4 b = texture(uBase, uv);
  col = b.rgb + col * (1. - b.a);
  vec4 dy = texture(uDye, uv);
  float sm = clamp(dy.b, 0., 1.5);
  col *= 1. - clamp(sm * .55, 0., .8);
  col += vec3(.06, .07, .09) * sm * .5;
  vec3 fl = fireCol(dy.r) * min(dy.r, 1.4) + chCol(dy.g) * min(dy.g, 1.2);
  col += fl * uFluidGain;
  col += texture(uEmit, uv).rgb * uEmitGain;
  o = vec4(col, 1.); }`,
  bright: `uniform sampler2D uX; uniform float uTh;
void main(){ vec3 c = texture(uX, vUv).rgb; float l = max(c.r, max(c.g, c.b)); float k = max(l - uTh, 0.); k = k * k / (k + .3); o = vec4(c * k / max(l, 1e-4), 1.); }`,
  down: `uniform sampler2D uX; uniform vec2 uT;
void main(){ vec3 c = texture(uX, vUv).rgb * 4.; c += texture(uX, vUv - uT).rgb + texture(uX, vUv + uT).rgb + texture(uX, vUv + vec2(uT.x, -uT.y)).rgb + texture(uX, vUv - vec2(uT.x, -uT.y)).rgb; o = vec4(c / 8., 1.); }`,
  up: `uniform sampler2D uX, uY; uniform vec2 uT; uniform float uK;
void main(){ vec3 c = vec3(0);
  c += texture(uX, vUv + vec2(-uT.x * 2., 0)).rgb + texture(uX, vUv + vec2(uT.x * 2., 0)).rgb + texture(uX, vUv + vec2(0, -uT.y * 2.)).rgb + texture(uX, vUv + vec2(0, uT.y * 2.)).rgb;
  c += (texture(uX, vUv + vec2(-uT.x, uT.y)).rgb + texture(uX, vUv + vec2(uT.x, uT.y)).rgb + texture(uX, vUv + vec2(-uT.x, -uT.y)).rgb + texture(uX, vUv + vec2(uT.x, -uT.y)).rgb) * 2.;
  o = vec4(c / 12. + texture(uY, vUv).rgb * uK, 1.); }`,
  final: `uniform sampler2D uX, uB; uniform vec2 uRes; uniform float uTime, uBloom, uExp, uCA, uRad, uImpact, uFlash, uSat, uVig, uGrain; uniform vec2 uRC; uniform vec3 uLift, uGain;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec2 uv = vUv, rc = vec2(uRC.x, 1. - uRC.y);
  vec3 c;
  if (uRad > .001) { vec3 s = vec3(0); for (int i = 0; i < 10; i++) { float k = float(i) / 9.; s += texture(uX, mix(uv, rc, k * uRad)).rgb; } c = s / 10.; }
  else c = texture(uX, uv).rgb;
  if (uCA > .0001) { vec2 d = (uv - rc) * uCA; c.r = texture(uX, uv + d).r; c.b = texture(uX, uv - d).b; }
  c += texture(uB, uv).rgb * uBloom;
  c *= uExp;
  c = aces(c);
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, uSat);
  c = c * uGain + uLift * (1. - c);
  vec2 q = uv - .5; c *= 1. - uVig * dot(q, q) * 1.6;
  if (uImpact > .5) { float m = smoothstep(.32, .36, l); c = uImpact > 1.5 ? vec3(1. - m) * vec3(1., .96, .92) : mix(vec3(.02), vec3(1., .97, .94), m); }
  c += uFlash;
  c += (h(uv * uRes + uTime) - .5) * uGrain;
  o = vec4(c, 1.); }`,
};

export function createGPU(canvas, opt = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: !!opt.preserve, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is needed');
  const hf = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const Q = { sim: 128, dye: 384, jacobi: 18, ...(opt.quality || {}) };

  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.slice(0, 400)); return s; };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const P = {};
  for (const k in FS) {
    const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + FS[k])); gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); U[nm] = gl.getUniformLocation(p, a.name); }
    P[k] = { p, U };
  }
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const FMT = { rgba: hf ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE], rg: hf ? [gl.RG16F, gl.RG, gl.HALF_FLOAT] : [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE], r: hf ? [gl.R16F, gl.RED, gl.HALF_FLOAT] : [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] };
  const target = (w, h, f = 'rgba', filter = gl.LINEAR) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const [i, fo, ty] = FMT[f]; gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, fo, ty, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const dbl = (w, h, f) => { let a = target(w, h, f), b = target(w, h, f); return { get r() { return a; }, get w() { return b; }, swap() { const t = a; a = b; b = t; }, w0: w, h0: h }; };
  const canvasTex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const T = { base: canvasTex(), refl: canvasTex(), emit: canvasTex() };

  let W = 0, H = 0, sim = null, scene = null, chain = [];
  const G = { gl, halfFloat: hf, splats: [], Q };
  G.resize = (w, h) => {
    if (w === W && h === H) return; W = w; H = h;
    const asp = w / h, sh_ = Q.sim, sw = Math.round(sh_ * asp), dh = Q.dye, dw = Math.round(dh * asp);
    sim = { w: sw, h: sh_, asp, vel: dbl(sw, sh_, 'rg'), prs: dbl(sw, sh_, 'r'), div: target(sw, sh_, 'r'), curl: target(sw, sh_, 'r'), dye: dbl(dw, dh, 'rgba'), dw, dh };
    scene = target(w, h, 'rgba');
    chain = []; let cw = w >> 1, ch = h >> 1; for (let i = 0; i < 6 && cw > 4 && ch > 4; i++) { chain.push({ d: target(cw, ch), u: target(cw, ch) }); cw >>= 1; ch >>= 1; }
  };
  const use = (k) => { gl.useProgram(P[k].p); return P[k].U; };
  const draw = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  let unit = 0;
  const tx = (U, name, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U[name], unit); unit++; };
  const begin = () => { unit = 0; };

  G.splat = s => { G.splats.push(s); };
  G.clear = () => { if (!sim) return; for (const t of [sim.vel.r, sim.vel.w, sim.dye.r, sim.dye.w, sim.prs.r, sim.prs.w]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
  // fluid parameters (per element look; the game may change them)
  G.fluid = { curl: 22, buoyH: 90, buoyC: 30, velDis: .9, dis: [2.2, 4.2, .7, 3], yield: .35 };

  G.step = (dt, shift = [0, 0], obs = []) => {
    if (!sim || dt <= 0) { G.splats.length = 0; return; }
    const tS = [1 / sim.w, 1 / sim.h], sU = [shift[0] / W, -shift[1] / H];
    const list = G.splats.splice(0, 24);
    const SA = new Float32Array(96), SV = new Float32Array(96), SD = new Float32Array(96), SR = new Float32Array(96);
    list.forEach((s, i) => {
      const x2 = s.x2 ?? s.x, y2 = s.y2 ?? s.y, r = (s.r || 20) / H;
      SA.set([s.x / W, 1 - s.y / H, x2 / W, 1 - y2 / H], i * 4);
      SV.set([(s.vx || 0) * sim.w / W, -(s.vy || 0) * sim.h / H, r * r * 1.4, 0], i * 4);
      SD.set([s.heat || 0, s.charge || 0, s.smoke || 0, 0], i * 4);
      SR.set([r * r, 0, 0, 0], i * 4);
    });
    const OB = new Float32Array(96); const no = Math.min(24, obs.length);
    for (let i = 0; i < no; i++) { const b = obs[i]; OB.set([b.x / W, 1 - b.y / H, Math.max(1, b.rx) / W, Math.max(1, b.ry) / H], i * 4); }
    gl.disable(gl.BLEND);
    let U = use('curl'); begin(); tx(U, 'uV', sim.vel.r.tex); gl.uniform2fv(U.uT, tS); draw(sim.curl);
    U = use('forces'); begin(); tx(U, 'uV', sim.vel.r.tex); tx(U, 'uC', sim.curl.tex); tx(U, 'uD', sim.dye.r.tex);
    gl.uniform2fv(U.uT, tS); gl.uniform1f(U.uDt, dt); gl.uniform1f(U.uCurl, G.fluid.curl); gl.uniform1f(U.uBuoyH, G.fluid.buoyH); gl.uniform1f(U.uBuoyC, G.fluid.buoyC); gl.uniform1f(U.uAsp, sim.asp);
    gl.uniform1i(U.uN, list.length); gl.uniform4fv(U.uSA, SA); gl.uniform4fv(U.uSV, SV); gl.uniform1i(U.uNO, no); gl.uniform4fv(U.uOb, OB);
    draw(sim.vel.w); sim.vel.swap();
    U = use('div'); begin(); tx(U, 'uV', sim.vel.r.tex); gl.uniform2fv(U.uT, tS); draw(sim.div);
    U = use('scale'); begin(); tx(U, 'uX', sim.prs.r.tex); gl.uniform1f(U.uK, .8); draw(sim.prs.w); sim.prs.swap();
    U = use('jacobi'); gl.uniform2fv(U.uT, tS);
    for (let i = 0; i < Q.jacobi; i++) { begin(); tx(U, 'uP', sim.prs.r.tex); tx(U, 'uDiv', sim.div.tex); draw(sim.prs.w); sim.prs.swap(); }
    U = use('grad'); begin(); tx(U, 'uP', sim.prs.r.tex); tx(U, 'uV', sim.vel.r.tex); gl.uniform2fv(U.uT, tS); draw(sim.vel.w); sim.vel.swap();
    U = use('advV'); begin(); tx(U, 'uV', sim.vel.r.tex); gl.uniform2fv(U.uT, tS); gl.uniform1f(U.uDt, dt); gl.uniform1f(U.uDis, G.fluid.velDis); gl.uniform2fv(U.uShift, sU); draw(sim.vel.w); sim.vel.swap();
    U = use('advD'); begin(); tx(U, 'uV', sim.vel.r.tex); tx(U, 'uD', sim.dye.r.tex); gl.uniform2fv(U.uT, tS); gl.uniform2fv(U.uShift, sU); gl.uniform1f(U.uDt, dt); gl.uniform1f(U.uAsp, sim.asp);
    gl.uniform4fv(U.uDis, G.fluid.dis); gl.uniform1f(U.uYield, G.fluid.yield);
    gl.uniform1i(U.uN, list.length); gl.uniform4fv(U.uSA, SA); gl.uniform4fv(U.uSD, SD); gl.uniform4fv(U.uSR, SR);
    draw(sim.dye.w); sim.dye.swap();
    if (G.splats.length) G.step(1e-4, [0, 0], obs);   // more than 24 splats: apply the rest now
  };

  const up = (tex, cv) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); };
  const hex3 = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const lin3 = (h, k = 1) => hex3(h).map(x => Math.pow(x, 2.2) * k);

  G.render = (F) => {
    up(T.base, F.base); up(T.refl, F.refl); up(T.emit, F.emit);
    const c = F.cam, fl = F.floor, po = F.post || {};
    let U = use('compose'); begin();
    tx(U, 'uBase', T.base); tx(U, 'uRefl', T.refl); tx(U, 'uEmit', T.emit); tx(U, 'uDye', sim.dye.r.tex);
    gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uTime, F.time || 0);
    gl.uniform3fv(U.uCP, c.pos); gl.uniform3fv(U.uCR, c.r); gl.uniform3fv(U.uCU, c.u); gl.uniform3fv(U.uCF, c.f); gl.uniform1f(U.uFocal, c.focal); gl.uniform2f(U.uCC, c.cx, c.cy);
    const L = (F.lights || []).slice(0, 16), LP = new Float32Array(64), LC = new Float32Array(64);
    L.forEach((l, i) => { LP.set([l.x, l.y, l.z, l.rad], i * 4); const cc = lin3(l.col); LC.set([cc[0], cc[1], cc[2], l.i], i * 4); });
    gl.uniform1i(U.uNL, L.length); gl.uniform4fv(U.uLP, LP); gl.uniform4fv(U.uLC, LC);
    const md = fl.moonDir || [-.5, .8, -.4], ml = Math.hypot(...md); gl.uniform3fv(U.uMoonD, md.map(x => x / ml)); gl.uniform3fv(U.uMoonC, lin3(fl.moon || '#8fa6d6', fl.moonK ?? .5));
    gl.uniform3fv(U.uSlateA, lin3(fl.slateA)); gl.uniform3fv(U.uSlateB, lin3(fl.slateB)); gl.uniform3fv(U.uGrout, lin3(fl.grout)); gl.uniform3fv(U.uAmb, lin3(fl.amb, fl.ambK ?? 1)); gl.uniform3fv(U.uFog, lin3(fl.fog));
    gl.uniform3fv(U.uFire0, lin3(fl.fire0 || '#c2360c', 1.1)); gl.uniform3fv(U.uFire1, lin3(fl.fire1 || '#ffb43a', 1.5)); gl.uniform3fv(U.uCh0, lin3(fl.ch0 || '#1e8cff', 1.5)); gl.uniform3fv(U.uCh1, lin3(fl.ch1 || '#bff6ff', 2.4));
    gl.uniform4f(U.uFloor, fl.rowH ?? .9, fl.wet ?? .3, fl.arenaR ?? 12, fl.puddle ?? 1); gl.uniform1f(U.uRain, fl.rain ?? 0); gl.uniform2f(U.uArena, fl.cx ?? 0, fl.cz ?? 0);
    gl.uniform1f(U.uEmitGain, po.emitGain ?? 1.6); gl.uniform1f(U.uFluidGain, po.fluidGain ?? 1);
    draw(scene);
    // bloom
    U = use('bright'); begin(); tx(U, 'uX', scene.tex); gl.uniform1f(U.uTh, po.bloomTh ?? .75); draw(chain[0].d);
    U = use('down');
    for (let i = 1; i < chain.length; i++) { begin(); tx(U, 'uX', chain[i - 1].d.tex); gl.uniform2f(U.uT, 1 / chain[i - 1].d.w, 1 / chain[i - 1].d.h); draw(chain[i].d); }
    U = use('up');
    const last = chain.length - 1;
    for (let i = last; i >= 0; i--) {
      begin(); const src = i === last ? chain[i].d : chain[i + 1].u;
      tx(U, 'uX', src.tex); tx(U, 'uY', chain[i].d.tex); gl.uniform2f(U.uT, .5 / src.w, .5 / src.h); gl.uniform1f(U.uK, i === last ? 0 : 1); draw(chain[i].u);
    }
    U = use('final'); begin(); tx(U, 'uX', scene.tex); tx(U, 'uB', chain[0].u.tex);
    gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uTime, (F.time || 0) * 60 % 1000);
    gl.uniform1f(U.uBloom, po.bloom ?? .9); gl.uniform1f(U.uExp, po.exposure ?? 1); gl.uniform1f(U.uCA, po.ca ?? 0); gl.uniform1f(U.uRad, po.radial ?? 0);
    gl.uniform2f(U.uRC, (po.rc ? po.rc[0] : W / 2) / W, (po.rc ? po.rc[1] : H / 2) / H);
    gl.uniform1f(U.uImpact, po.impact ?? 0); gl.uniform1f(U.uFlash, po.flash ?? 0); gl.uniform1f(U.uSat, po.sat ?? 1); gl.uniform1f(U.uVig, po.vignette ?? .6); gl.uniform1f(U.uGrain, po.grain ?? .035);
    gl.uniform3fv(U.uLift, po.lift || [.01, .025, .045]); gl.uniform3fv(U.uGain, po.gain || [1.02, 1, .97]);
    draw(null);
  };
  return G;
}
export const clamp01 = clamp;
