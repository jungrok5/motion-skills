// anime-scenery-render · paint.js — the shaders that turn a 3D set into a hand-painted anime background:
//   solid   — buildings, stone, wood, metal: three to four flat painted tones split by light and cast shadow, the split
//             lines broken by world-space noise (a brush, not a ramp), dabbed mottle, hairline cracks;
//   ground  — the earth under the grass, quantised into the grass palette in big patches;
//   strokes — every blade of grass and every leaf is one painted stroke (instanced), one flat tone each, bent by wind;
//   puffs   — cumulus as sphere impostors that cut into each other (gl_FragDepth): cream, pearl and cool grey bands;
//   sky     — a deep two-colour gradient;
//   post    — supersample down, creases inked from normals and depth, the grade, a still paper tooth.
// Every colour is sRGB as painted; nothing goes through a linear workflow. No Math.random: time is a uniform.
import * as THREE from 'three';

export const NOISE1 = /* glsl */`
float h11(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h11(i), h11(i + 1.), f); }
`;
export const NOISE = NOISE1 + /* glsl */`
float h13(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= .5; } return s / .9375; }
// distance to the nearest cell wall of a 3-D Voronoi pattern (for cracks)
float cellWall(vec3 p){
  vec3 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 g = vec3(x, y, z), o = vec3(h13(i + g), h13(i + g + 7.1), h13(i + g + 3.3));
    float d = length(g + o - f);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
`;

export const SHADOW = /* glsl */`
uniform sampler2D uShadow; uniform mat4 uShadowMat; uniform float uShadowOn;
float shadowTap(vec3 wp){
  vec4 s = uShadowMat * vec4(wp, 1.); vec3 c = s.xyz / s.w * .5 + .5;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  return c.z - .0012 > texture(uShadow, c.xy).r ? 0. : 1.;
}
// a painted shadow edge: the position is pushed about by noise before the lookup, so the edge wanders like a brush
float shadowAt(vec3 wp, float wobble){
  if (uShadowOn < .5) return 1.;
  vec3 o = (vec3(vnoise(wp * 1.7), vnoise(wp * 1.7 + 19.), vnoise(wp * 1.7 + 41.)) - .5) * wobble;
  return shadowTap(wp + o);
}
`;

const COMMON_U = () => ({
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 },
  uShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
  uSkyFill: { value: new THREE.Color(0.4, 0.55, 0.7) },
});

// ── solids ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export function solidMaterial(p, shared, tone = 0) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      cLit: { value: new THREE.Color(...p.lit) }, cMid: { value: new THREE.Color(...p.mid) },
      cShade: { value: new THREE.Color(...p.shade) }, cDark: { value: new THREE.Color(...p.dark) },
      uMottle: { value: p.mottle }, uCrack: { value: p.crack }, uScale: { value: p.scale }, uWobble: { value: p.wobble },
      uStreak: { value: p.streak }, uAO: { value: p.ao }, uTone: { value: tone },
    },
    vertexShader: /* glsl */`
      out vec3 vW; out vec3 vN; out vec3 vO;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform vec3 uSun; uniform vec3 cLit, cMid, cShade, cDark; uniform float uMottle, uCrack, uScale, uWobble, uStreak, uAO, uTone;
      in vec3 vW; in vec3 vN; in vec3 vO;
      ${NOISE}${SHADOW}
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float ndl = dot(n, uSun);
        float sh = ndl > 0. ? shadowAt(vW + n * .03, uWobble) : 0.;
        float v = clamp(ndl * 1.25, 0., 1.) * sh;                     // 0 shade … 1 full sun
        // the brush: dabs stretched along the streak direction, at the paint's scale
        vec3 q = vW * uScale; q.y *= mix(1., 3.5, uStreak);
        float m = fbm(q), m2 = vnoise(vW * uScale * 4.1 + 5.);
        float lit = v - (m - .35) * uMottle * 1.2 + (m2 - .5) * uMottle * .35 + uTone;
        float faceDown = clamp(-n.y, 0., 1.);
        lit -= faceDown * .25 + uAO * clamp(1. - (vO.y + .5), 0., 1.) * .0;
        // three splits, each edge broken by noise — flat tones, not a ramp
        float j = (vnoise(vW * 3.1) - .5) * .12;
        vec3 c = cDark;
        c = mix(c, cShade, smoothstep(-.32 + j, -.27 + j, lit - .22));
        c = mix(c, cMid, smoothstep(.30 + j, .34 + j, lit));
        c = mix(c, cLit, smoothstep(.62 + j, .66 + j, lit));
        // hairline cracks and chips
        if (uCrack > 0.){
          float w = cellWall(vW * uScale * .55 + 3.);
          float k = (1. - smoothstep(.0, .035, w)) * smoothstep(.45, .6, vnoise(vW * uScale * .9 + 9.));
          c = mix(c, cDark * .7, k * uCrack);
        }
        oc = vec4(c, 1.);
      }`,
  });
}

// ── ground under the grass ─────────────────────────────────────────────────────────────────────────────────────────
export function groundMaterial(paletteTex, row, rows, shared, o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...shared, uPal: { value: paletteTex }, uRow: { value: (row + .5) / rows }, uLift: { value: o.lift ?? -.18 }, uWobble: { value: .35 } },
    vertexShader: /* glsl */`
      out vec3 vW; out vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform vec3 uSun; uniform sampler2D uPal; uniform float uRow, uLift, uWobble;
      in vec3 vW; in vec3 vN;
      ${NOISE}${SHADOW}
      void main(){
        vec3 n = normalize(vN);
        float sh = shadowAt(vW + n * .05, uWobble);
        float v = clamp(dot(n, uSun) * .9 + .25, 0., 1.) * mix(.45, 1., sh);
        v += (fbm(vW * vec3(.35, .35, .35)) - .5) * .5 + uLift;
        float idx = clamp(floor(v * 6.), 0., 5.);
        oc = vec4(texture(uPal, vec2((idx + .5) / 8., uRow)).rgb, 1.);
      }`,
  });
}

// ── strokes: grass blades and leaves ───────────────────────────────────────────────────────────────────────────────
// One instance = one stroke: a root, an axis (where the stroke points), length and width, its base light, a palette
// row, a shape (0 blade · 1 fern · 2 leaf), how much the wind takes it, a seed. Billboarded about its own axis.
export function strokeGeometry(batch) {
  const SEG = 5, g = new THREE.InstancedBufferGeometry();
  const pos = [], idx = [];
  for (let i = 0; i <= SEG; i++) { const v = i / SEG; pos.push(-1, v, 0, 1, v, 0); }
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const n = batch.count;
  g.setAttribute('iRoot', new THREE.InstancedBufferAttribute(batch.root, 3));
  g.setAttribute('iAxis', new THREE.InstancedBufferAttribute(batch.axis, 3));
  g.setAttribute('iSize', new THREE.InstancedBufferAttribute(batch.size, 2));
  g.setAttribute('iTone', new THREE.InstancedBufferAttribute(batch.tone, 4));   // base light, palette row, shape, wind
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(batch.seed, 1));
  g.instanceCount = n;
  return g;
}

export const WIND = /* glsl */`
uniform vec2 uWindDir; uniform float uWindSpeed, uWindAmp, uGustLen, uFlutter;
// a gust band moving downwind at the wind's speed; across the wind it breaks into tongues
float gust(vec2 p, float t){
  vec2 d = normalize(uWindDir);
  float along = dot(p, d), across = dot(p, vec2(-d.y, d.x));
  float x = (along - t * uWindSpeed) / uGustLen + (n1(across / (uGustLen * 1.7) + 5.) - .5) * 1.6;
  float g = smoothstep(.35, .95, n1(x));
  return g * (.55 + .45 * n1(across / (uGustLen * 2.3) + 31.));
}
`;

export function strokeMaterial(paletteTex, rows, shared, wind) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared, uPal: { value: paletteTex }, uRows: { value: rows },
      uWindDir: { value: new THREE.Vector2(...wind.dir) }, uWindSpeed: { value: wind.speed }, uWindAmp: { value: wind.amp },
      uGustLen: { value: wind.gust }, uFlutter: { value: wind.flutter }, uSheen: { value: wind.sheen },
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      in vec3 iRoot; in vec3 iAxis; in vec2 iSize; in vec4 iTone; in float iSeed;
      out vec2 vUV; out vec3 vW; flat out vec4 vTone; flat out float vSeed; out float vGust;
      ${NOISE1}
      ${WIND}
      void main(){
        float L = iSize.x, Wd = iSize.y, v = position.y;
        vec3 A = normalize(iAxis);
        float g = gust(iRoot.xz, uTime);
        float fl = sin(uTime * (2.8 + iSeed * 2.) + iSeed * 40.) * .5 + sin(uTime * (5.3 + iSeed) + iSeed * 13.) * .25;
        vec3 Wv = normalize(vec3(uWindDir.x, 0., uWindDir.y));
        float bend = iTone.w * uWindAmp * (.25 + g + fl * uFlutter);
        vec3 off = (Wv * bend - vec3(0., abs(bend) * .35, 0.)) * L;
        vec3 P = iRoot + A * L * v + off * v * v;
        vec3 T = normalize(A * L + 2. * off * v);
        vec3 toCam = normalize(cameraPosition - P);
        vec3 S = cross(T, toCam); float sl = length(S);
        S = sl > 1e-4 ? S / sl : normalize(cross(T, vec3(0., 1., 0.)) + 1e-4);
        P += S * Wd * .5 * position.x;
        vUV = vec2(position.x, v); vW = P; vTone = iTone; vSeed = iSeed; vGust = g * iTone.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
      }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform sampler2D uPal; uniform float uRows, uSheen;
      in vec2 vUV; in vec3 vW; flat in vec4 vTone; flat in float vSeed; in float vGust;
      ${NOISE}${SHADOW}
      void main(){
        float v = vUV.y, x = vUV.x;
        int shape = int(vTone.z + .5);
        float w;
        if (shape == 0)      w = pow(sin(3.14159 * pow(v, .55)), .8) * (1. - v * .45);        // blade: wide low, long point
        else if (shape == 1) w = pow(sin(3.14159 * pow(v, .7)), .7) * (.75 + .25 * abs(sin(v * 26. + vSeed * 20.)));  // fern: serrated
        else                 w = pow(sin(3.14159 * v), .65);                                   // leaf: lens
        x += (v * v) * (fract(vSeed * 7.31) - .5) * 1.2;                                       // a little curve
        if (abs(x) > w) discard;
        float sh = shadowAt(vW, .25);
        float val = vTone.x * mix(.42, 1., sh) + vGust * uSheen * sh;
        // a stroke is one flat tone; the odd one (a third) carries a lighter tip where the sun is on it
        float tip = step(.62, v) * step(.66, fract(vSeed * 5.3)) * step(.5, sh);
        float idx = clamp(floor(val * 6.) + tip, 0., 5.);
        oc = vec4(texture(uPal, vec2((idx + .5) / 8., (vTone.y + .5) / uRows)).rgb, 1.);
      }`,
  });
}

// ── cumulus puffs ──────────────────────────────────────────────────────────────────────────────────────────────────
export function puffGeometry(batch) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(batch.c, 4));    // centre, radius
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(batch.s, 4));    // occlusion, height in cloud 0..1, seed, haze
  g.setAttribute('iN', new THREE.InstancedBufferAttribute(batch.n, 3));    // the body's normal (world)
  g.instanceCount = batch.count;
  return g;
}
export function puffMaterial(shared, look) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      ...shared, uDrift: { value: new THREE.Vector3() },
      cLit: { value: new THREE.Color(...look.lit) }, cPearl: { value: new THREE.Color(...look.pearl) },
      cMid: { value: new THREE.Color(...look.mid) }, cShade: { value: new THREE.Color(...look.shade) },
      cHaze: { value: new THREE.Color(...look.haze) },
    },
    vertexShader: /* glsl */`
      uniform vec3 uDrift; in vec4 iC; in vec4 iS; in vec3 iN;
      out vec3 vVP; flat out vec3 vC; flat out float vR; flat out vec4 vS; flat out vec3 vNB;
      void main(){
        vec3 c = (viewMatrix * vec4(iC.xyz + uDrift, 1.)).xyz;
        float r = iC.w * 1.25;
        vec3 p = c + vec3(position.xy * r, 0.);
        // pull the quad toward the eye so it stays in front of the sphere it stands for
        p += normalize(-c) * iC.w;
        vVP = p; vC = c; vR = iC.w; vS = iS; vNB = iN;
        gl_Position = projectionMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform vec3 uSunV; uniform vec3 cLit, cPearl, cMid, cShade, cHaze; uniform mat4 uInvView, uProj;
      uniform vec3 uSunW;
      in vec3 vVP; flat in vec3 vC; flat in float vR; flat in vec4 vS; flat in vec3 vNB;
      ${NOISE}
      void main(){
        vec3 d = normalize(vVP);
        float b = dot(d, vC), cc = dot(vC, vC) - vR * vR, h = b * b - cc;
        if (h < 0.) discard;
        float t = b - sqrt(h);
        vec3 p = d * t, n = (p - vC) / vR;
        vec4 clip = uProj * vec4(p, 1.);
        gl_FragDepth = clip.z / clip.w * .5 + .5;
        vec3 nw = (uInvView * vec4(n, 0.)).xyz;
        // the body's light picks the region (big shapes); the puff's own light only draws crescents inside it
        vec3 nb = normalize(vNB + nw * .35);
        float lb = dot(nb, uSunW), lp = dot(nw, uSunW);
        float br = (fbm(nw * 1.7 + vS.z * 11.) - .5);
        float body = .58 + lb * .5 - vS.x * .42 + (vS.y - .5) * .2 + br * .16;
        float puff = lp + br * .5;
        float litR = smoothstep(.5, .53, body);
        // every bump's rim on its shaded side gets a soft grey crescent where it lies over the bump behind it
        float rim = 1. - clamp(n.z, 0., 1.), crest = rim + (.2 - puff) * .35 + br * .25;
        vec3 inLit = mix(cLit, cPearl, smoothstep(.76, .8, crest));
        inLit = mix(inLit, cMid, smoothstep(1.02, 1.06, crest));
        inLit = mix(inLit, cPearl, 1. - smoothstep(-.62, -.56, puff));
        vec3 inShade = mix(cShade, cMid, smoothstep(.38, .44, puff + body * .4 - rim * .3));
        vec3 c = mix(inShade, inLit, litR);
        c = mix(c, cHaze, vS.w * (1. - vS.y) * .6);                          // the low, far parts sink into the sky
        oc = vec4(c, 1.);
      }`,
  });
}

// ── sky ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function skyMaterial(sky) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthWrite: false, depthTest: false,
    uniforms: {
      uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() },
      cTop: { value: new THREE.Color(...sky.top) }, cMid: { value: new THREE.Color(...sky.mid) }, cLow: { value: new THREE.Color(...sky.low) },
      uBend: { value: new THREE.Vector2(...sky.bend) },
    },
    vertexShader: /* glsl */`out vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform mat4 uInvProj, uInvView; uniform vec3 cTop, cMid, cLow; uniform vec2 uBend; in vec2 vP;
      void main(){
        vec4 v = uInvProj * vec4(vP, 1., 1.); vec3 d = normalize((uInvView * vec4(v.xyz / v.w, 0.)).xyz);
        float e = clamp(asin(clamp(d.y, -1., 1.)) / 1.2 + dot(d.xz, uBend) , 0., 1.);
        vec3 c = mix(cLow, cMid, smoothstep(0., .45, e));
        c = mix(c, cTop, smoothstep(.35, 1., e));
        oc = vec4(c, 1.);
      }`,
  });
}

// ── normals + depth for the ink pass ───────────────────────────────────────────────────────────────────────────────
export function infoMaterial(kind) {   // kind 1 solid (inked), .5 ground, 0 stroke (covers)
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: { uKind: { value: kind } },
    vertexShader: /* glsl */`out vec3 vN; out float vZ; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;uniform float uKind; in vec3 vN; in float vZ; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; oc = vec4(n * .5 + .5, uKind) ; gl_FragDepth = gl_FragCoord.z; }`,
  });
}

// ── post ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export function postMaterial(look) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthWrite: false, depthTest: false,
    uniforms: {
      tColor: { value: null }, tInfo: { value: null }, tDepth: { value: null }, uSrc: { value: new THREE.Vector2(1, 1) },
      uSS: { value: 1 }, uInk: { value: look.ink }, uInkColor: { value: new THREE.Color(...look.inkColor) },
      uGrade: { value: new THREE.Vector3(...look.grade) }, uTooth: { value: look.tooth }, uNear: { value: .1 }, uFar: { value: 1000 },
    },
    vertexShader: /* glsl */`out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`
      out highp vec4 oc;
      uniform sampler2D tColor, tInfo, tDepth; uniform vec2 uSrc; uniform float uSS, uInk, uTooth, uNear, uFar; uniform vec3 uInkColor, uGrade;
      in vec2 vUv;
      ${NOISE}
      float lin(float z){ z = z * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      void main(){
        vec2 px = 1. / uSrc;
        // box-filter the supersampled frame down
        vec3 c = vec3(0.); float k = 0.;
        int n = int(uSS + .5);
        for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++){ if (x >= n || y >= n) continue;
          vec2 o = (vec2(float(x), float(y)) - (float(n) - 1.) * .5) * px; c += texture(tColor, vUv + o).rgb; k += 1.; }
        c /= k;
        // ink: creases and silhouettes of inked solids
        if (uInk > 0.){
          vec4 i0 = texture(tInfo, vUv);
          float e = 0.;
          if (i0.a > .75 || true){
            float z0 = lin(texture(tDepth, vUv).r);
            for (int s = 0; s < 4; s++){
              vec2 o = (s == 0 ? vec2(1, 0) : s == 1 ? vec2(-1, 0) : s == 2 ? vec2(0, 1) : vec2(0, -1)) * px * uSS * .9;
              vec4 i1 = texture(tInfo, vUv + o); float z1 = lin(texture(tDepth, vUv + o).r);
              bool inked = i0.a > .75 || i1.a > .75;
              if (!inked || i0.a < .25 && i1.a < .25) continue;
              if (i0.a < .25 || i1.a < .25) { if (z1 < z0 - .02 * z0 && i1.a < .25 && i0.a > .75) continue; }
              float dn = 1. - dot(i0.rgb * 2. - 1., i1.rgb * 2. - 1.);
              float dz = abs(z1 - z0) / max(z0, .001);
              e = max(e, max(smoothstep(.25, .6, dn), smoothstep(.01, .03, dz)));
            }
          }
          e *= .55 + .45 * vnoise(vec3(vUv * uSrc / 9., 3.));
          c = mix(c, c * uInkColor, e * uInk);
        }
        // grade: contrast around mid, saturation, lift
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, uGrade.y);
        c = (c - .5) * uGrade.x + .5 + uGrade.z;
        // paper tooth: still (it belongs to the sheet, not the frame)
        float t = vnoise(vec3(vUv * uSrc / uSS / 1.6, 1.)) * .6 + vnoise(vec3(vUv * uSrc / uSS / 5., 7.)) * .4;
        c *= 1. + (t - .5) * uTooth;
        oc = vec4(clamp(c, 0., 1.), 1.);
      }`,
  });
}
