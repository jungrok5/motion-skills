// canopy-light-loop · canopy.js — the runtime. One call, canopy(cfg), turns a film's numbers into a page:
// the wood grown at load (grow.js), its pictures painted (paint.js), the bird built (flier.js), and every frame drawn
// from nothing by seek(t):
//
//   1. the sun map    (once, again when the season moves) — the wood seen from the sun: an oblique projection onto
//                     the ground along the sun's direction, folded into one stretch of the lane, with 8 height slices
//                     that each hold the optical depth of everything above them (a deep opacity map)
//   2. the scene      sky, floor, bark, leaf cards, the bird, motes → linear HDR (+ depth), lit by the sun map
//   3. the shafts     half size: every pixel marches through the haze to what it sees, adding the sun the map leaves
//                     at each place, forward-scattered — the crowns cut the haze into beams
//   4. composite, bloom, tone map, grade, vignette, grain → the canvas; words on top (2D)
//
// Exact loop: the wood is one stretch of `stretch` metres repeated along the lane; the eye walks one stretch a loop;
// wind, flutter, mist, motes, the bird and the eye's sway all run whole cycles of the loop.
import * as THREE from 'three';
import { buildWood, packTrees, rng } from './grow.js';
import { leafAtlas, barkTexture, litterTexture, featherTexture } from './paint.js';
import { makeFlier } from './flier.js';

const D2R = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const col = c => new THREE.Color(c).convertSRGBToLinear();
const v3 = c => { const k = col(c); return new THREE.Vector3(k.r, k.g, k.b); };

export const DEFAULTS = {
  size: [1080, 1920], fps: 30, duration: 18, seed: 1, stretch: 18,
  lane: { half: 1.7, width: 26 },
  sun: { elev: 30, azim: 0, color: '#fff0d6', power: 6.5 },
  sky: { zenith: '#a9c2bf', horizon: '#e8eedf', glow: 1.0 },
  haze: { density: .055, top: 24, falloff: 14, clear: 5, tint: '#86c3b8', ambient: .16, forward: .78, air: 3, patch: .55, patchSize: 7 },
  light: { ambient: '#6f8f94', ambientPower: .75, bounce: '#3a3122', translucency: '#d7e86a', leafTau: .55, sheen: .6 },
  floor: { color: '#3d3324', colors: null, lane: '#6a5a40' },
  season: 0,
  wind: { sway: .28, flutter: .22, gusts: 1 },
  motes: { count: 14000, kind: 'dust', size: 1, color: '#fff4dc', bright: 1 },
  camera: { fov: 86, pitch: 40, fovL: 50, pitchL: 46, height: 1.65, sway: .12, follow: .12, steps: 1.8 },
  grade: { exposure: 1, contrast: 1.12, saturation: .92, shadows: '#0d2b2e', highlights: '#fff0d4', lift: .015, crush: .02, vignette: .38, grain: .03, bloom: .35 },
  quality: { samples: 4, shaftSteps: 40, sunRes: [1024, 512] },
};
const merge = (a, b) => { const o = { ...a }; for (const k in b || {}) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !(b[k] instanceof Function) ? merge(a[k], b[k]) : b[k]; return o; };

// --------------------------------------------------------------------------------------------- GLSL shared
const GLSL_COMMON = /* glsl */`
uniform sampler2D uSunA, uSunB; uniform vec3 uSunDir; uniform vec3 uSunBox; uniform float uSlice;
uniform float uT, uD, uL; uniform vec4 uWind; uniform vec3 uEye;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// the wind field: travelling gusts whose wavelengths fit the stretch and whose periods fit the loop (so it closes)
vec2 wind(vec3 p){
  float k = 6.2831853 / uL, w = 6.2831853 / uD;
  float g = sin(2. * k * p.z + .21 * p.x + 3. * w * uT + 1.3) * .55 + sin(1. * k * p.z - .13 * p.x + 2. * w * uT) * .45
          + uWind.z * .35 * sin(3. * k * p.z + .3 * p.x + 7. * w * uT + 2.1);
  float h = sin(1. * k * p.z + .17 * p.x + 4. * w * uT + .5);
  return vec2(g, h * .55) * uWind.x;
}
// optical depth of everything above p toward the sun (deep opacity: 8 slices by height, folded into one stretch)
float sunDepth(vec3 p, float lod){
  vec2 g = p.xz - p.y * uSunDir.xz / uSunDir.y;
  vec2 uv = vec2((g.x - uSunBox.x) / uSunBox.y, g.y / uSunBox.z);
  vec4 a = textureLod(uSunA, uv, lod), b = textureLod(uSunB, uv, lod);
  float s = max(p.y / uSlice, 0.); int k = int(floor(s)); float f = fract(s);
  if (k >= 8) return 0.;
  float d[9] = float[9](a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w, 0.);
  return mix(d[k], d[k + 1], f);
}
// the light map is drawn with the crowns at rest; shift the look-up by how far the crowns above have moved
float sunDepthWind(vec3 p, float lod){ vec2 w = wind(vec3(p.x, 0., p.z)) * .55; return sunDepth(p - vec3(w.x, 0., w.y), lod); }
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
`;

// -------------------------------------------------------------------------------------------- the runtime
export function canopy(cfgIn) {
  const cfg = merge(DEFAULTS, cfgIn);
  const Q = new URLSearchParams(location.search), RENDER = Q.has('render'), SS = +(Q.get('ss') || 1);
  const [W0, H0] = cfg.size;
  // live: draw at the size it is shown (no more than 1.5 device pixels a CSS pixel), so a phone keeps up; renders: full size
  const SC = Q.has('scale') ? +Q.get('scale') : RENDER ? 1 : Math.min(1, Math.max(.3, Math.min(innerWidth / W0, innerHeight / H0) * Math.min(devicePixelRatio || 1, 1.5)));
  const W = Math.round(W0 * SC), H = Math.round(H0 * SC), RW = Math.round(W * SS), RH = Math.round(H * SS);
  const D = cfg.duration, FPS = cfg.fps, L = cfg.stretch, SEED = cfg.seed;
  const sunDir = new THREE.Vector3(Math.sin(cfg.sun.azim * D2R) * Math.cos(cfg.sun.elev * D2R), Math.sin(cfg.sun.elev * D2R), -Math.cos(cfg.sun.azim * D2R) * Math.cos(cfg.sun.elev * D2R)).normalize();
  const speed = L / D;

  // ---- the page
  document.body.style.cssText = 'margin:0;background:#050606;display:grid;place-items:center;min-height:100vh;overflow:hidden';
  const film = document.createElement('canvas'); film.id = 'film'; film.width = W; film.height = H;
  const fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); film.style.width = (W * k) + 'px'; film.style.height = (H * k) + 'px'; };
  if (!RENDER) { fit(); addEventListener('resize', fit); }
  document.body.appendChild(film);
  const fx = film.getContext('2d');
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(RW, RH, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const gl = renderer.getContext();

  // ---- the eye: walks one stretch a loop (toward −z), a little step bob and sway, all in whole cycles
  const steps = Math.max(1, Math.round(cfg.camera.steps * D));
  const eyeAt = t => [cfg.camera.sway * .5 * Math.sin(TAU * 2 * t / D + .4), cfg.camera.height + .012 * Math.cos(TAU * steps * t / D) + cfg.camera.sway * .15 * Math.sin(TAU * 3 * t / D), -speed * t];

  // ---- grow the wood
  const species = cfg.species || {};
  const flier = cfg.flier ? makeFlier(cfg.flier, { duration: D, seed: SEED, sunDir: sunDir.toArray(), eyeAt }) : null;
  // the flight's corridor: the bird's path folded into the stretch; nothing grows within reach of its swept wings
  const corridor = [];
  if (flier) { for (let i = 0; i < 360; i++) { const t = D * i / 360, p = flier.rootAt(t); corridor.push([p[0], p[1], ((p[2] % L) + L) % L]); } }
  const reach = flier ? flier.cfg.span * .62 + .35 : 0;
  const clear = flier ? p => { const z = ((p[2] % L) + L) % L; for (const c of corridor) { let dz = Math.abs(c[2] - z); dz = Math.min(dz, L - dz); if (dz < reach && Math.hypot(c[0] - p[0], c[1] - p[1], dz) < reach) return true; } return false; } : null;
  const wood = buildWood({ seed: SEED, L, X: cfg.lane.width, lane: cfg.lane.half, gaps: cfg.gaps ?? 2, stands: cfg.stands, clear }, n => { if (!species[n]) throw new Error(`no species "${n}"`); return species[n]; });
  const maxH = wood.maxH, slice = (maxH + 1) / 8;
  // copies of the stretch the sun pass needs: everything whose shadow, cast along the sun, falls within one stretch
  const kRange = (() => { const sh = (maxH + 1) * Math.abs(sunDir.z / sunDir.y) + 2; return [Math.floor(-sh / L) - 1, Math.ceil(sh / L) + 1]; })();
  const NSUN = kRange[1] - kRange[0] + 1;

  // ---- textures (one atlas + bark per species; a film may have several)
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const spNames = [...new Set(cfg.stands.map(s => s.species))];
  const atlases = {}, barks = {};
  spNames.forEach((n, i) => { atlases[n] = tex(leafAtlas(species[n], SEED + i * 13)); const b = tex(barkTexture(species[n], SEED + i * 7)); b.wrapS = b.wrapT = THREE.RepeatWrapping; barks[n] = b; });
  const litter = tex(litterTexture({ color: cfg.floor.color, colors: cfg.floor.colors }, SEED)); litter.wrapS = litter.wrapT = THREE.RepeatWrapping;
  const featherTex = tex(featherTexture(SEED, cfg.flier?.bars ?? 4));

  // ---- the sun map (two RGBA16F targets: slices 0–3 and 4–7)
  const [SRW, SRH] = cfg.quality.sunRes;
  const sunRT = [0, 1].map(() => { const r = new THREE.WebGLRenderTarget(SRW, SRH, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); r.texture.wrapS = THREE.ClampToEdgeWrapping; r.texture.wrapT = THREE.RepeatWrapping; return r; });
  const shx = (maxH + 1) * sunDir.x / sunDir.y, bx0 = -cfg.lane.width - 6 - Math.max(0, shx), bx1 = cfg.lane.width + 6 - Math.min(0, shx);
  const sunBox = new THREE.Vector3(bx0, bx1 - bx0, L);   // x: the wood's width plus how far its shadows are thrown sideways

  const common = {
    uSunA: { value: sunRT[0].texture }, uSunB: { value: sunRT[1].texture }, uSunDir: { value: sunDir }, uSunBox: { value: sunBox }, uSlice: { value: slice },
    uT: { value: 0 }, uD: { value: D }, uL: { value: L }, uWind: { value: new THREE.Vector4(cfg.wind.sway, cfg.wind.flutter, cfg.wind.gusts, 0) }, uEye: { value: new THREE.Vector3() },
    uSeason: { value: 0 }, uFrame: { value: 0 },
  };
  const sp0 = species[spNames[0]] || {};
  const seasonCols = n => { const s = species[n] || {}, lf = s.leaf || {}; return { summer: v3(lf.summer || '#55802c'), spring: v3(lf.spring || lf.summer || '#7aa83a'), autumn: [v3((lf.autumn || ['#d3a227', '#b4541e'])[0]), v3((lf.autumn || ['#d3a227', '#b4541e'])[1])], dry: v3(lf.dry || '#9c6a3c'), twig: v3(lf.twig || '#6e4632'), bark: s.bark || {} }; };
  void sp0;

  // ---- materials ------------------------------------------------------------------------------------------
  const LEAF_VS = /* glsl */`
    attribute vec3 hub; attribute vec3 off; attribute vec3 nrm; attribute vec4 card; attribute vec2 sway;
    uniform float uSeason, uSun;  // uSun = 1 in the sun pass (no thinning, no flutter)
    varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec4 vCard; varying float vFall, vTurn, vDry, vDist;
    vec3 rot(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
    void main(){
      vec4 wh = modelMatrix * vec4(hub, 1.);
      float d = distance(wh.xyz, uEye);
      float keep = uSun > .5 ? 1. : mix(1., .4, smoothstep(15., 25., d));
      float sc = card.w < keep ? inversesqrt(keep) * smoothstep(keep, keep - .03, card.w) : 0.;
      // seasons: 0 summer → 1 autumn → 2 winter → 3 spring (= summer)
      float a = clamp(uSeason, 0., 1.), f = clamp(uSeason - 1., 0., 1.), g = clamp(uSeason - 2., 0., 1.);
      float turn = card.y;
      float marc = step(sway.x, .22);                  // the low parts keep their dried leaves through winter
      float turned = smoothstep(turn - .12, turn + .12, a * 1.25 - .1) * (1. - smoothstep(turn - .12, turn + .12, g * 1.3 - .1));
      float fallen = step(turn + .02, f * 1.15) * (1. - marc) * (1. - step(turn, g * 1.2 - .05));
      vTurn = turned; vDry = marc * smoothstep(.2, .8, f) * (1. - g);
      vFall = fallen;
      float show = fallen > .5 ? step(card.x, .22) : 1.;
      vec3 o = off * sc * show; vec3 n = nrm;
      float fl = uSun > .5 ? 0. : uWind.y * (.6 + .8 * card.x) * sin(6.2831853 * floor(14. + card.x * 30.) * uT / uD + card.x * 40.);
      vec3 ax = normalize(vec3(card.x - .5, .35, fract(card.x * 7.3) - .5));
      o = rot(o, ax, fl); n = rot(n, ax, fl);
      vec3 w = wh.xyz + o;
      vec2 wv = uSun > .5 ? vec2(0.) : wind(wh.xyz) * sway.x;
      w.xz += wv;
      vW = w; vN = n; vCard = card; vDist = d;
      vUv = (uv + vec2(mod(card.z, 2.), floor(card.z / 2.))) * .5;
      #ifdef SUNPASS
        vec2 gg = w.xz - w.y * uSunDir.xz / uSunDir.y;
        gl_Position = vec4((gg.x - uSunBox.x) / uSunBox.y * 2. - 1., gg.y / uSunBox.z * 2. - 1., 0., 1.);
      #else
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      #endif
    }`;
  const SUNPASS_FS = /* glsl */`
    uniform float uBase, uTau;
    float slices(float y, float k){ return smoothstep(k * uSlice - .35, k * uSlice + .35, y); }
    vec4 accum(float y, float a){ return a * uTau * vec4(slices(y, uBase), slices(y, uBase + 1.), slices(y, uBase + 2.), slices(y, uBase + 3.)); }`;
  const leafMat = (n, sun) => {
    const sc = seasonCols(n);
    return new THREE.ShaderMaterial({
      defines: sun ? { SUNPASS: 1 } : {},
      uniforms: { ...common, uAtlas: { value: atlases[n] }, uSun: { value: sun ? 1 : 0 }, uBase: { value: 0 }, uTau: { value: cfg.light.leafTau },
        uSummer: { value: sc.summer }, uSpring: { value: sc.spring }, uAut0: { value: sc.autumn[0] }, uAut1: { value: sc.autumn[1] }, uDry: { value: sc.dry }, uTwig: { value: sc.twig },
        uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) }, uBounce: { value: v3(cfg.light.bounce) },
        uTrans: { value: v3(cfg.light.translucency) }, uSheen: { value: cfg.light.sheen } },
      vertexShader: GLSL_COMMON + LEAF_VS,
      fragmentShader: GLSL_COMMON + SUNPASS_FS + /* glsl */`
        uniform sampler2D uAtlas; uniform vec3 uSummer, uSpring, uAut0, uAut1, uDry, uTwig, uSunCol, uAmb, uBounce, uTrans; uniform float uSheen;
        varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec4 vCard; varying float vFall, vTurn, vDry, vDist;
        void main(){
          vec4 tx = texture2D(uAtlas, vUv);
          float al = vFall > .5 ? tx.b : tx.a;
          #ifdef SUNPASS
            if (al < .4) discard;
            gl_FragColor = accum(vW.y, 1.);
          #else
            // far copies dissolve in leaf by leaf over their last metres; a crisp edge for alpha to coverage
            float fade = (1. - smoothstep(48., 62., vDist)) * smoothstep(1.4, 3.2, vDist);   // dissolve in far away; none brush the lens
            float cut = .5 + (1. - fade) * .5 * hash12(floor(vW.xz * 7.) + vCard.x * 91.);
            al = clamp((al - cut) / max(fwidth(al), 1e-3) + .5, 0., 1.);
            if (al < .02) discard;
            vec3 V = normalize(uEye - vW), S = uSunDir;
            vec3 n = normalize(vN); if (dot(n, V) < 0.) n = -n;
            // colour: summer → autumn (each card its own mix of yellow and copper) → bare → spring
            vec3 c = mix(uSummer, mix(uAut0, uAut1, smoothstep(.3, .9, fract(vCard.x * 5.3))), vTurn);
            c = mix(c, uDry, vDry);
            c *= .55 + .7 * tx.r;
            c = mix(c, uTwig * (.6 + .5 * tx.r), vFall > .5 ? 1. : tx.g);
            float Ts = exp(-sunDepthWind(vW, 0.));
            float front = max(dot(n, S), 0.), back = max(-dot(n, S), 0.);
            float toward = pow(max(dot(-V, S), 0.), 5.);
            vec3 trans = uTrans * c * 2.2 * back * (.35 + 1.3 * toward) * (1. - vFall);
            float edge = pow(1. - abs(dot(normalize(vN), S)), 10.) * toward * uSheen * (1. - vFall);
            float open = exp(-.22 * sunDepth(vW, 4.5));
            vec3 col = c * (uSunCol * Ts * front * .9 + uAmb * open * (.55 + .45 * n.y) + uBounce * (.4 - .4 * n.y)) + uSunCol * Ts * (trans * .55 + edge * c * 1.4);
            gl_FragColor = vec4(col, al);
          #endif
        }`,
      side: THREE.DoubleSide, transparent: false,
      ...(sun ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false } : { alphaToCoverage: true }),
    });
  };
  const BARK_VS = /* glsl */`
    attribute vec2 sway; attribute float rad; varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vDist, vRad;
    void main(){ vRad = rad;
      vec4 w = modelMatrix * vec4(position, 1.);
      vDist = distance(w.xyz, uEye);
      #ifndef SUNPASS
        w.xz += wind(w.xyz) * sway.x;
      #endif
      vW = w.xyz; vN = normal; vUv = uv;
      #ifdef SUNPASS
        vec2 gg = w.xz - w.y * uSunDir.xz / uSunDir.y;
        gl_Position = vec4((gg.x - uSunBox.x) / uSunBox.y * 2. - 1., gg.y / uSunBox.z * 2. - 1., 0., 1.);
      #else
        gl_Position = projectionMatrix * viewMatrix * w;
      #endif
    }`;
  const barkMat = (n, sun) => new THREE.ShaderMaterial({
    defines: sun ? { SUNPASS: 1 } : {},
    uniforms: { ...common, uBark: { value: barks[n] }, uBase: { value: 0 }, uTau: { value: 3.0 }, uTwig: { value: seasonCols(n).twig }, uThin: { value: (species[n].bark || {}).thin ?? .04 },
      uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) }, uBounce: { value: v3(cfg.light.bounce) } },
    vertexShader: GLSL_COMMON + BARK_VS,
    fragmentShader: GLSL_COMMON + SUNPASS_FS + /* glsl */`
      uniform sampler2D uBark; uniform vec3 uSunCol, uAmb, uBounce, uTwig; uniform float uThin;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vDist, vRad;
      void main(){
        #ifdef SUNPASS
          gl_FragColor = accum(vW.y, 1.);
        #else
          float fade = 1. - smoothstep(52., 64., vDist);
          if (hash12(gl_FragCoord.xy) > fade) discard;
          vec3 c = toLin(texture2D(uBark, vUv * vec2(1., .5)).rgb);
          c = mix(uTwig * (.7 + .5 * c), c, smoothstep(uThin * .3, uThin, vRad));   // thin branches take the twig's colour
          vec3 n = normalize(vN);
          float Ts = exp(-sunDepth(vW + n * .25, 0.));
          float open = exp(-.22 * sunDepth(vW + n * .4, 4.5));
          vec3 col = c * (uSunCol * Ts * max(dot(n, uSunDir), 0.) + uAmb * open * (.6 + .4 * n.y) + uBounce * .5 * (.5 - .5 * n.y));
          gl_FragColor = vec4(col, 1.);
        #endif
      }`,
    side: sun ? THREE.DoubleSide : THREE.FrontSide,
    ...(sun ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false } : {}),
  });

  // ---- geometry: the stretch (all trees of one species in one bark mesh and one leaf mesh), drawn in copies
  const groups = [];
  const bySpecies = {};
  for (const n of spNames) bySpecies[n] = packSpecies(wood, n);
  for (const n of spNames) {
    const P = bySpecies[n];
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(P.bark.pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(P.bark.nrm, 3));
    bg.setAttribute('uv', new THREE.BufferAttribute(P.bark.uv, 2)); bg.setAttribute('sway', new THREE.BufferAttribute(P.bark.sway, 2)); bg.setAttribute('rad', new THREE.BufferAttribute(P.bark.rad, 1)); bg.setIndex(new THREE.BufferAttribute(P.bark.idx, 1));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(P.leaves.hub, 3));
    lg.setAttribute('hub', new THREE.BufferAttribute(P.leaves.hub, 3)); lg.setAttribute('off', new THREE.BufferAttribute(P.leaves.off, 3)); lg.setAttribute('nrm', new THREE.BufferAttribute(P.leaves.nrm, 3));
    lg.setAttribute('uv', new THREE.BufferAttribute(P.leaves.uv, 2)); lg.setAttribute('card', new THREE.BufferAttribute(P.leaves.card, 4)); lg.setAttribute('sway', new THREE.BufferAttribute(P.leaves.sway, 2));
    lg.setIndex(new THREE.BufferAttribute(P.leaves.idx, 1));
    groups.push({ n, bg, lg, cards: P.leaves.count, barkM: barkMat(n, false), leafM: leafMat(n, false), barkS: barkMat(n, true), leafS: leafMat(n, true) });
  }
  const scene = new THREE.Scene(), sunScene = new THREE.Scene();
  const NCOPY = 9;
  for (const g of groups) {
    g.copies = [];
    for (let i = 0; i < NCOPY; i++) {
      const b = new THREE.Mesh(g.bg, g.barkM), l = new THREE.Mesh(g.lg, g.leafM);
      b.frustumCulled = l.frustumCulled = false; b.visible = l.visible = false; l.renderOrder = 2;
      scene.add(b, l); g.copies.push({ b, l });
    }
    g.sunCopies = [];
    for (let i = 0; i < NSUN; i++) { const b = new THREE.Mesh(g.bg, g.barkS), l = new THREE.Mesh(g.lg, g.leafS); b.frustumCulled = l.frustumCulled = false; sunScene.add(b, l); g.sunCopies.push({ b, l }); }
  }

  // ---- sky (a full-screen triangle behind everything)
  const fsTri = new THREE.BufferGeometry(); fsTri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const camera = new THREE.PerspectiveCamera(60, W / H, .1, 400);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uInvVP: { value: new THREE.Matrix4() }, uZen: { value: v3(cfg.sky.zenith) }, uHor: { value: v3(cfg.sky.horizon) }, uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uGlow: { value: cfg.sky.glow } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: GLSL_COMMON + `uniform mat4 uInvVP; uniform vec3 uZen, uHor, uSunCol; uniform float uGlow; varying vec2 vP;
      void main(){ vec4 a = uInvVP * vec4(vP, 1., 1.); vec3 d = normalize(a.xyz / a.w - uEye);
        float h = clamp(d.y, 0., 1.), c = max(dot(d, uSunDir), 0.);
        vec3 col = mix(uHor, uZen, pow(h, .6)) * 1.25;
        col += uSunCol * uGlow * (smoothstep(.99985, .99993, c) * 8. + pow(c, 900.) * 1.5 + pow(c, 60.) * .28 + pow(c, 8.) * .06);
        gl_FragColor = vec4(col, 0.); }`,
    depthTest: false, depthWrite: false,
  });
  const sky = new THREE.Mesh(fsTri, skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ---- the floor: litter, the lane, lit through the sun map
  const floorGeo = new THREE.PlaneGeometry(cfg.lane.width * 2 + 30, 110, 1, 1); floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uLit: { value: litter }, uLane: { value: v3(cfg.floor.lane) }, uLaneHalf: { value: cfg.lane.half }, uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + `uniform sampler2D uLit; uniform vec3 uLane, uSunCol, uAmb; uniform float uLaneHalf; varying vec3 vW;
      void main(){ vec3 c = toLin(texture2D(uLit, vW.xz / 3.2).rgb);
        float lane = 1. - smoothstep(uLaneHalf * .7, uLaneHalf * 1.15, abs(vW.x + .25 * sin(vW.z * 6.2831853 / uL)));
        c = mix(c, uLane * (.7 + .6 * texture2D(uLit, vW.xz / 1.3).r), lane * .8);
        float Ts = exp(-sunDepth(vW + vec3(0., .05, 0.), 0.)), open = exp(-.22 * sunDepth(vW + vec3(0., .3, 0.), 4.5));
        gl_FragColor = vec4(c * (uSunCol * Ts * uSunDir.y + uAmb * open), 1.); }`,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.frustumCulled = false; floor.renderOrder = -1; scene.add(floor);

  // ---- the bird
  let bird = null;
  if (flier) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(flier.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(flier.uv, 2)); g.setAttribute('kind', new THREE.BufferAttribute(flier.kind, 1));
    g.setIndex(new THREE.BufferAttribute(flier.index, 1));
    const fc = flier.cfg.color;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...common, uFeather: { value: featherTex }, uDark: { value: v3(fc.dark) }, uVane: { value: v3(fc.vane) }, uGlowCol: { value: v3(fc.glow) }, uGlowAmt: { value: flier.cfg.glow },
        uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) }, uBirdP: { value: new THREE.Vector3() }, uLitAll: { value: 0 }, uNS: { value: flier.cfg.wing.secondaries * flier.sMem / flier.sw } },
      vertexShader: `attribute float kind; varying vec2 vUv; varying float vK; varying vec3 vW; varying vec3 vN;
        void main(){ vUv = uv; vK = kind; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMON + `uniform sampler2D uFeather; uniform vec3 uDark, uVane, uGlowCol, uSunCol, uAmb, uBirdP; uniform float uGlowAmt, uLitAll, uNS;
        varying vec2 vUv; varying float vK; varying vec3 vW; varying vec3 vN;
        void main(){
          vec4 f = texture2D(uFeather, vUv);
          if (vK > 3.5) {   // the arm's surface: secondaries as soft lines chordwise, their dark tips along the trailing edge
            float lx = fract(vUv.x * uNS);
            f = vec4(.8 - .12 * smoothstep(.85, 1., lx) - .3 * smoothstep(.86, .97, vUv.y), (.75 - .15 * smoothstep(.85, 1., lx)) * (1. - .45 * smoothstep(.86, .97, vUv.y)), 0., 1.);
          }
          bool feather = vK > .5 && vK < 2.5 || vK > 3.5;
          if (feather && f.a < .5) discard;
          vec3 V = normalize(uEye - vW); vec3 n = normalize(vN); if (dot(n, V) < 0.) n = -n;
          float Ts = uLitAll > .5 ? 1. : exp(-sunDepth(uBirdP, 0.) * .8);
          vec3 base = feather ? mix(uDark, uVane, f.r) : uDark;
          vec3 col = base * (uAmb * (.45 + .3 * n.y) + uSunCol * Ts * max(dot(n, uSunDir), 0.) * .35);
          if (feather) {
            // against the sun the vane lets light through: beyond the coverts, more at the free edge and the tip
            float beyond = vK > 3.5 ? smoothstep(.42, .62, vUv.y) : vK < 1.5 ? smoothstep(.3, .62, vUv.x) : smoothstep(.15, .5, vUv.x);
            float toward = pow(max(dot(-V, uSunDir), 0.), 3.);
            col += uGlowCol * uSunCol * Ts * uGlowAmt * f.g * beyond * (.25 + .75 * toward) * .45;
          }
          gl_FragColor = vec4(col, 1.);
        }`,
      side: THREE.DoubleSide,
    });
    bird = new THREE.Mesh(g, m); bird.frustumCulled = false; bird.renderOrder = 3; scene.add(bird);
  }

  // ---- motes: dust in the light (or snow, pollen, seeds); periodic around the eye
  let motes = null;
  if (cfg.motes && cfg.motes.count > 0) {
    const N = cfg.motes.count, R = rng(SEED * 3 + 41), a = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) a[i] = R();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4));
    const ZR = L * Math.max(1, Math.ceil(34 / L));
    const kind = { dust: 0, snow: 1, pollen: 2, seeds: 2 }[cfg.motes.kind] ?? 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...common, uZR: { value: ZR }, uKind: { value: kind }, uSize: { value: cfg.motes.size * H / 1920 * SS }, uMoteCol: { value: v3(cfg.motes.color) }, uBright: { value: cfg.motes.bright },
        uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) }, uFall: { value: Math.max(1, Math.round(D / 18 * 1)) } },
      vertexShader: GLSL_COMMON + `attribute vec4 seed; uniform float uZR, uKind, uSize, uFall, uBright; uniform vec3 uMoteCol, uSunCol, uAmb; varying vec3 vC; varying float vA;
        void main(){
          float w = 6.2831853 / uD;
          float n1 = floor(1. + seed.w * 3.), n2 = floor(1. + fract(seed.w * 7.) * 3.);
          vec3 p;
          p.x = (seed.x - .5) * 18. + .5 * sin(n1 * w * uT + seed.y * 20.);
          float yr = uKind == 1. ? 15. : 13.;
          p.y = .3 + seed.y * yr + .35 * sin(n2 * w * uT + seed.z * 20.);
          if (uKind == 1.) p.y = .3 + mod(seed.y * yr - uFall * yr * uT / uD, yr);
          float zr = mod(seed.z * uZR - uEye.z + .4 * sin(n1 * w * uT + seed.x * 9.), uZR);
          p.z = uEye.z - zr + 3.;
          p.x += uEye.x;
          float edge = smoothstep(0., 2., zr) * smoothstep(uZR, uZR - 6., zr) * (uKind == 1. ? smoothstep(0., .8, p.y - .3) * smoothstep(yr, yr - 1., p.y - .3) : 1.);
          vec4 mv = viewMatrix * vec4(p, 1.); float dist = -mv.z;
          float Ts = exp(-uWind.w - 1.6 * sunDepth(p, 0.));
          vec3 V = normalize(p - uEye); float c = max(dot(V, uSunDir), 0.);
          float tw = .55 + .45 * sin(floor(20. + seed.w * 60.) * w * uT + seed.x * 50.);
          vec3 lit = uKind == 1. ? uMoteCol * (uAmb * .8 + uSunCol * Ts * .25) : uMoteCol * uSunCol * Ts * (.03 + .9 * pow(c, 6.) + .15 * pow(c, 2.)) * tw;
          float sz = uSize * (uKind == 1. ? 34. : 16.) * (.5 + seed.w) / max(dist, .5);
          float k = clamp(sz / 1.6, 0., 1.); gl_PointSize = max(sz, 1.6);
          vC = lit * k * k * uBright; vA = edge * smoothstep(.6, 1.8, dist);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * vA * (1. - r) * (1. - r), 0.); }`,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false, transparent: true,
    });
    motes = new THREE.Points(g, m); motes.frustumCulled = false; motes.renderOrder = 5; scene.add(motes);
  }

  // ---- targets and post
  const sceneRT = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: cfg.quality.samples, depthTexture: new THREE.DepthTexture(RW, RH, THREE.UnsignedIntType) });
  const HW = Math.ceil(RW / 2), HH = Math.ceil(RH / 2);
  const shaftRT = new THREE.WebGLRenderTarget(HW, HH, { type: THREE.HalfFloatType, depthBuffer: false });
  const compRT = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, depthBuffer: false });
  const bloomRT = [4, 8, 16].map(k => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(RW / k), Math.ceil(RH / k), { type: THREE.HalfFloatType, depthBuffer: false })));
  const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(fsTri, null); quad.frustumCulled = false; post.add(quad);
  const FS_VS = `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(post, postCam); };
  const hz = cfg.haze;
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uDepth: { value: sceneRT.depthTexture }, uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uNear: { value: camera.near }, uFar: { value: camera.far },
      uDens: { value: hz.density }, uTop: { value: hz.top }, uFallH: { value: hz.falloff }, uClear: { value: hz.clear }, uTint: { value: v3(hz.tint) }, uHAmb: { value: hz.ambient }, uG: { value: hz.forward },
      uAir: { value: hz.air }, uPatch: { value: hz.patch }, uPatchS: { value: hz.patchSize }, uSunCol: { value: v3(cfg.sun.color).multiplyScalar(cfg.sun.power) }, uSteps: { value: cfg.quality.shaftSteps }, uAmb: { value: v3(cfg.light.ambient).multiplyScalar(cfg.light.ambientPower) } },
    vertexShader: FS_VS,
    fragmentShader: GLSL_COMMON + `uniform sampler2D uDepth; uniform mat4 uInvP, uCamW; uniform float uNear, uFar, uDens, uTop, uFallH, uClear, uHAmb, uG, uAir, uPatch, uPatchS, uSteps; uniform vec3 uTint, uSunCol, uAmb; uniform float uFrame; varying vec2 vUv;
      float vhash(vec3 c){ return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      // value noise, periodic along z with the stretch (cells repeat), drifting round a circle in a loop
      float vnoise(vec3 p, float nz){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.;
        for (int k = 0; k < 8; k++){ vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 c = i + o; c.z = mod(c.z, nz);
          float w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y) * mix(1. - f.z, f.z, o.z); r += w * vhash(c); } return r; }
      float density(vec3 p){
        float h = clamp(1. - p.y / uTop, 0., 1.); float d = uDens * exp(-p.y / uFallH) * h * h;
        float nz = max(1., floor(uL / uPatchS + .5)); float a = 6.2831853 * uT / uD;
        vec3 q = vec3(p.x / uPatchS + 1.3 * cos(a), p.y / uPatchS * 1.6 + .8 * sin(a), p.z / uL * nz);
        float n = vnoise(q, nz) * .65 + vnoise(q * 2.03 + 7.1, nz * 2.) * .35;
        return d * (1. - uPatch + uPatch * 2.2 * n * n);
      }
      void main(){
        float z = texture2D(uDepth, vUv).x;
        vec4 vp = uInvP * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vp.xyz /= vp.w;
        vec4 far = uInvP * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = normalize(far.xyz / far.w);
        float dist = z >= .99999 ? 200. : length(vp.xyz);
        vec3 rd = normalize(mat3(uCamW) * dv), ro = uEye;
        float tEnd = min(dist, 120.); if (rd.y > 0.) tEnd = min(tEnd, (uTop - ro.y) / rd.y);
        float t0 = uClear; vec3 L = vec3(0.); float T = 1.;
        if (tEnd > t0) {
          float n = uSteps, dt = (tEnd - t0) / n, j = fract(hash12(gl_FragCoord.xy) + uFrame * .618034);
          float cth = dot(rd, uSunDir), g = uG;
          float ph = mix(1. / 12.566, (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * cth, 1.5)), .85);
          for (int i = 0; i < 64; i++) { if (float(i) >= n) break;
            vec3 p = ro + rd * (t0 + (float(i) + j) * dt);
            float de = density(p); if (de < 1e-5) continue;
            float Ts = exp(-uAir * sunDepthWind(p, 0.));
            L += T * de * dt * (uSunCol * Ts * ph * 7. + uAmb * uHAmb) * uTint;
            T *= exp(-de * dt);
          }
        }
        gl_FragColor = vec4(L, T);
      }`,
    depthTest: false, depthWrite: false,
  });
  const compMat = new THREE.ShaderMaterial({
    uniforms: { uScene: { value: sceneRT.texture }, uShaft: { value: shaftRT.texture }, uDepth: { value: sceneRT.depthTexture }, uHalf: { value: new THREE.Vector2(HW, HH) }, uNear: { value: camera.near }, uFar: { value: camera.far } },
    vertexShader: FS_VS,
    fragmentShader: `uniform sampler2D uScene, uShaft, uDepth; uniform vec2 uHalf; uniform float uNear, uFar; varying vec2 vUv;
      float lin(float z){ return uNear * uFar / (uFar - z * (uFar - uNear)); }
      void main(){
        vec3 s = texture2D(uScene, vUv).rgb; float zc = lin(texture2D(uDepth, vUv).x);
        // depth-aware upsampling of the half-size shafts: no halo along a trunk's edge against the bright air
        vec2 h = vUv * uHalf - .5, b = floor(h), f = h - b; vec4 acc = vec4(0.); float wsum = 0.;
        // a 4×4 tent over the half-size texels (smooths the march's dither), weighted by depth
        for (int k = 0; k < 16; k++) { vec2 o = vec2(k & 3, k >> 2) - 1.; vec2 uv = (b + o + .5) / uHalf;
          vec2 dd = abs(o - f); float w = max(0., 1.6 - dd.x) * max(0., 1.6 - dd.y) + 1e-3;
          float zk = lin(texture2D(uDepth, uv).x); w *= exp(-abs(zk - zc) / (.08 * zc + .2));
          acc += texture2D(uShaft, uv) * w; wsum += w; }
        acc /= max(wsum, 1e-4);
        if (wsum < 1e-3) acc = texture2D(uShaft, vUv);
        gl_FragColor = vec4(s * acc.a + acc.rgb, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const brightMat = new THREE.ShaderMaterial({ uniforms: { uSrc: { value: compRT.texture }, uTexel: { value: new THREE.Vector2(1 / RW, 1 / RH) } }, vertexShader: FS_VS,
    fragmentShader: `uniform sampler2D uSrc; uniform vec2 uTexel; varying vec2 vUv; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++){ vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; c += texture2D(uSrc, vUv + o * uTexel * 1.5).rgb; } c *= .25; float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(c * smoothstep(1.2, 4., l), 1.); }`, depthTest: false });
  const blurMat = new THREE.ShaderMaterial({ uniforms: { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: FS_VS,
    fragmentShader: `uniform sampler2D uSrc; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 c = texture2D(uSrc, vUv).rgb * .227; c += (texture2D(uSrc, vUv + uDir * 1.385).rgb + texture2D(uSrc, vUv - uDir * 1.385).rgb) * .316; c += (texture2D(uSrc, vUv + uDir * 3.231).rgb + texture2D(uSrc, vUv - uDir * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }`, depthTest: false });
  const copyMat = new THREE.ShaderMaterial({ uniforms: { uSrc: { value: null } }, vertexShader: FS_VS, fragmentShader: `uniform sampler2D uSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uSrc, vUv); }`, depthTest: false });
  const G = cfg.grade;
  const finalMat = new THREE.ShaderMaterial({
    uniforms: { uSrc: { value: compRT.texture }, uB1: { value: bloomRT[0][0].texture }, uB2: { value: bloomRT[1][0].texture }, uB3: { value: bloomRT[2][0].texture },
      uExp: { value: G.exposure }, uCon: { value: G.contrast }, uSat: { value: G.saturation }, uSh: { value: v3(G.shadows) }, uHi: { value: v3(G.highlights) }, uLift: { value: G.lift }, uCrush: { value: G.crush },
      uVig: { value: G.vignette }, uGrain: { value: G.grain }, uBloom: { value: G.bloom }, uFrame: common.uFrame, uAspect: { value: W / H } },
    vertexShader: FS_VS,
    fragmentShader: `uniform sampler2D uSrc, uB1, uB2, uB3; uniform float uExp, uCon, uSat, uLift, uCrush, uVig, uGrain, uBloom, uFrame, uAspect; uniform vec3 uSh, uHi; varying vec2 vUv;
      float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){
        vec3 c = texture2D(uSrc, vUv).rgb + uBloom * (texture2D(uB1, vUv).rgb * .5 + texture2D(uB2, vUv).rgb * .8 + texture2D(uB3, vUv).rgb * 1.1);
        c = aces(c * uExp * .6);
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, uSat);
        c = c * mix(uSh * 2.2 + .45, uHi, smoothstep(.0, .75, l)) ;
        c = (c - .18) * uCon + .18;
        c = max(c - uCrush, 0.) / (1. - uCrush) + uLift * uSh * 3.;
        vec2 q = vUv - .5; q.x *= uAspect; c *= 1. - uVig * smoothstep(.25, .95, length(q) * 1.15);
        c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
        c += (hash(gl_FragCoord.xy + uFrame * 17.31) - .5) * uGrain;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false,
  });

  // ---- the sun map: draw the stretch from the sun (only when the season moves)
  let sunSeason = -1;
  function drawSun(season) {
    common.uSeason.value = season;
    for (const g of groups) g.sunCopies.forEach((c, i) => { const k = kRange[0] + i; const on = k <= kRange[1]; c.b.visible = c.l.visible = on; c.b.position.z = c.l.position.z = k * L; });
    for (let h = 0; h < 2; h++) {
      for (const g of groups) { g.barkS.uniforms.uBase.value = h * 4; g.leafS.uniforms.uBase.value = h * 4; }
      renderer.setRenderTarget(sunRT[h]); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
      renderer.render(sunScene, camera);
    }
    renderer.setRenderTarget(null);
    sunSeason = season;
  }

  // ---- camera per frame
  const portrait = H > W, sq = Math.abs(W - H) / Math.max(W, H) < .05;
  const cam = cfg.camera;
  const u = clamp((W / H - 9 / 16) / (16 / 9 - 9 / 16));
  const vfov = portrait && !sq ? cam.fov : sq ? 64 : cam.fovL, pitch0 = portrait && !sq ? cam.pitch : sq ? 43 : cam.pitchL; void u;
  camera.fov = vfov; camera.aspect = W / H; camera.updateProjectionMatrix();
  const SHEET = Q.get('sheet');           // ?sheet=side | top: the stretch drawn flat, to judge the trees' growth
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400);
  function setCamera(t) {
    const e = eyeAt(t); camera.position.set(...e);
    if (SHEET) {
      const zc = -L * 1.5, hw = L * 1.6, hh = hw * H / W;
      if (SHEET === 'top') { ortho.position.set(0, 120, zc); ortho.up.set(0, 0, -1); ortho.lookAt(0, 0, zc); ortho.left = -hw; ortho.right = hw; ortho.top = hh; ortho.bottom = -hh; }
      else { ortho.position.set(-80, maxH * .5, zc); ortho.up.set(0, 1, 0); ortho.lookAt(0, maxH * .5, zc); ortho.left = -hw; ortho.right = hw; ortho.top = hh * .5 + maxH * .1; ortho.bottom = -hh * .5 + maxH * .1; }
      ortho.updateProjectionMatrix(); ortho.updateMatrixWorld(); camera.position.copy(ortho.position); return;
    }
    let yaw = 0, pitch = pitch0 * D2R;
    if (flier) {
      const b = flier.rootAt(t), d = [b[0] - e[0], b[1] - e[1], b[2] - e[2]];
      const by = Math.atan2(d[0], -d[2]), bp = Math.atan2(d[1], Math.hypot(d[0], d[2]));
      // follow the bird a little (smooth: its path is smooth)
      yaw = cam.follow * (by - Math.atan2(sunDir.x, -sunDir.z)) + Math.atan2(sunDir.x, -sunDir.z) * .6; pitch += cam.follow * (bp - pitch);
    }
    yaw += .018 * Math.sin(TAU * 2 * t / D + 1.1);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    camera.up.set(Math.sin(TAU * t / D) * .008, 1, 0); camera.lookAt(camera.position.clone().add(dir)); camera.updateMatrixWorld();
  }

  // ---- season track: a number or [[t, v], …] (eased between keys)
  const seasonAt = t => {
    const s = cfg.season; if (typeof s === 'number') return s; if (Q.get('season') !== null) return +Q.get('season');
    if (t <= s[0][0]) return s[0][1]; for (let i = 1; i < s.length; i++) if (t <= s[i][0]) { const [a, va] = s[i - 1], [b, vb] = s[i]; return va + (vb - va) * sstep(0, 1, (t - a) / (b - a)); } return s[s.length - 1][1];
  };
  const seasonQ = () => Q.get('season') !== null ? +Q.get('season') : null;

  // ---- words (2D, over the picture): kicker, title, caption, shown in [at0, at1] and faded at both ends
  const words = cfg.words || null;
  const fontsReady = (async () => {
    try {
      const base = new URL('./fonts/', import.meta.url);
      const ff = [new FontFace('CL Serif', `url(${base}SourceSerif4-Variable.woff2)`, { weight: '200 900' }), new FontFace('CL Sans', `url(${base}Inter-500.woff2)`, { weight: '500' })];
      for (const f of ff) { await f.load(); document.fonts.add(f); }
      return true;
    } catch { return false; }
  })();
  const texts = [];
  function drawWords(t) {
    texts.length = 0; if (!words || !words.title) return;
    const [a, b] = words.at || [D - 5, D - .6]; const k = sstep(a, a + 1.2, t) * (1 - sstep(b - 1, b, t)); if (k <= 0) return;
    const U = W / 1080 * (portrait ? 1 : .8);
    fx.save(); fx.globalAlpha = k; fx.textAlign = 'center'; fx.fillStyle = words.color || '#f5f1e6'; fx.shadowColor = 'rgba(0,0,0,.55)'; fx.shadowBlur = 24 * U;
    const y0 = H * (words.y ?? (portrait ? .80 : .74));
    if (words.kicker) { fx.font = `500 ${Math.round(26 * U)}px "CL Sans", sans-serif`; fx.letterSpacing = `${Math.round(6 * U)}px`; fx.fillText(words.kicker.toUpperCase(), W / 2, y0 - 92 * U); texts.push({ role: 'kicker', px: 26 * U / (W / 1080) }); }
    fx.letterSpacing = '0px'; fx.font = `400 ${Math.round(76 * U)}px "CL Serif", serif`; fx.fillText(words.title, W / 2, y0); texts.push({ role: 'title', px: 76 * U / (W / 1080) });
    if (words.caption) { fx.font = `500 ${Math.round(28 * U)}px "CL Sans", sans-serif`; fx.globalAlpha = k * .85; fx.fillText(words.caption, W / 2, y0 + 62 * U); texts.push({ role: 'caption', px: 28 * U / (W / 1080) }); }
    fx.restore();
  }

  // ---- seek(t): every frame from nothing
  let lastT = 0;
  const birdOut = { screen: null };
  function seek(t) {
    t = ((t % D) + D) % D; lastT = t;
    const frame = Math.round(t * FPS);
    common.uT.value = t; common.uFrame.value = frame % 64;
    const season = seasonQ() ?? seasonAt(t);
    if (Math.abs(season - sunSeason) > .004) drawSun(season);
    common.uSeason.value = season;
    setCamera(t); common.uEye.value.copy(camera.position);
    // copies of the stretch within the window [eye − 14, eye + 64] along −z
    const ez = camera.position.z, zA = ez - 66, zB = ez + 14;
    for (const g of groups) {
      const k0 = Math.floor(zA / L) - 1; let i = 0;
      for (let k = k0; i < NCOPY; k++, i++) {
        const z0 = k * L, z1 = z0 + L, on = z1 > zA - 6 && z0 < zB + 6, c = g.copies[i];
        c.b.visible = c.l.visible = on; c.b.position.z = c.l.position.z = z0;
        // far copies need only the first part of the (shuffled) cards
        const dmin = Math.max(0, Math.min(Math.abs(z0 - ez), Math.abs(z1 - ez), (ez > z0 && ez < z1) ? 0 : 1e9));
        const keep = 1 - .6 * sstep(15, 25, dmin);
        c.l.geometry = g.lg; c.l.userData.count = Math.ceil(keep * g.cards + 8);
      }
    }
    floor.position.set(camera.position.x, 0, ez - 40);
    if (bird) {
      flier.build(t); bird.geometry.attributes.position.needsUpdate = true; bird.geometry.computeVertexNormals();
      const p = flier.rootAt(t); bird.material.uniforms.uBirdP.value.set(...p);
      const v = new THREE.Vector3(...p).project(camera); birdOut.screen = [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H];
    }
    skyMat.uniforms.uInvVP.value.copy(camera.projectionMatrixInverse).premultiply(camera.matrixWorld);
    // draw
    renderer.setRenderTarget(sceneRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    for (const g of groups) for (const c of g.copies) c.l.onBeforeRender = (r, s, cm, geo) => { geo.setDrawRange(0, c.l.userData.count * 6); };
    if (SHEET) { common.uEye.value.set(0, 1.7, -L * 1.5); for (const g of groups) g.copies.forEach((cp, i) => { cp.b.visible = cp.l.visible = i < 3; cp.b.position.z = cp.l.position.z = -(i + 1) * L; cp.l.userData.count = g.cards; }); if (bird) bird.visible = false; if (motes) motes.visible = false; sky.visible = false; renderer.setClearColor(0xcfd3cc, 1); renderer.clear(); }
    renderer.render(scene, SHEET ? ortho : camera);
    for (const g of groups) g.lg.setDrawRange(0, Infinity);
    if (SHEET) shaftMat.uniforms.uDens.value = 0;
    shaftMat.uniforms.uInvP.value.copy(camera.projectionMatrixInverse); shaftMat.uniforms.uCamW.value.copy(camera.matrixWorld);
    pass(shaftMat, shaftRT);
    if (Q.get('only') === 'shafts') { copyMat.uniforms.uSrc.value = shaftRT.texture; pass(copyMat, compRT); } else
    pass(compMat, compRT);
    // bloom
    pass(brightMat, bloomRT[0][0]);
    for (let i = 0; i < 3; i++) {
      if (i > 0) { copyMat.uniforms.uSrc.value = bloomRT[i - 1][0].texture; pass(copyMat, bloomRT[i][0]); }
      const [a, b] = bloomRT[i], w = a.width, h = a.height;
      blurMat.uniforms.uSrc.value = a.texture; blurMat.uniforms.uDir.value.set(1 / w, 0); pass(blurMat, b);
      blurMat.uniforms.uSrc.value = b.texture; blurMat.uniforms.uDir.value.set(0, 1 / h); pass(blurMat, a);
    }
    pass(finalMat, null);
    fx.imageSmoothingEnabled = true; fx.imageSmoothingQuality = 'high';
    fx.drawImage(renderer.domElement, 0, 0, W, H);
    drawWords(t);
    if (Q.has('debug')) { fx.save(); fx.font = '14px monospace'; fx.fillStyle = '#fff'; fx.fillText(`t ${t.toFixed(2)}  season ${season.toFixed(2)}  tris ${wood.stats.tris}`, 12, 20); fx.restore(); }
  }

  // ---- the cast sheet (?cast=1): the bird alone, four views × three poses, both sides
  function cast() {
    const views = [['below, behind', [0, -2.2, -3.2]], ['left side', [-3.6, .2, 0]], ['right side', [3.6, .2, 0]], ['front, above', [0, 1.8, 3.4]]];
    const poses = [['glide', { env: 0, phi: 0 }], ['bottom of the downstroke', { env: 1, phi: flier.cfg.stroke.down }], ['mid upstroke', { env: 1, phi: (1 + flier.cfg.stroke.down) / 2 }]];
    const cw = Math.floor(W / 3), ch = Math.floor(H / 4);
    fx.fillStyle = '#d9d6cc'; fx.fillRect(0, 0, W, H);
    const c2 = new THREE.PerspectiveCamera(32, cw / ch, .05, 50);
    const s2 = new THREE.Scene(); s2.add(bird); bird.material.uniforms.uLitAll.value = 1;
    const ident = { p: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], fwd: [0, 0, 1], bank: 0 };
    renderer.setSize(cw, ch, false);
    common.uEye.value.set(0, 0, 0);
    views.forEach(([vn, vp], r) => poses.forEach(([pn, st], k) => {
      flier.build(0, { angles: flier.angles(0, st), frame: ident }); bird.geometry.attributes.position.needsUpdate = true; bird.geometry.computeVertexNormals();
      c2.position.set(...vp).setLength(2.8 * flier.cfg.span); c2.lookAt(0, 0, 0); c2.updateMatrixWorld(); common.uEye.value.copy(c2.position);
      renderer.setRenderTarget(null); renderer.setClearColor(0xe4e1d8, 1); renderer.clear(); renderer.render(s2, c2);
      fx.drawImage(renderer.domElement, k * cw, r * ch, cw, ch);
      fx.fillStyle = '#222'; fx.font = `${Math.round(16 * W / 1080)}px sans-serif`; fx.fillText(`${vn} · ${pn}`, k * cw + 10, r * ch + 22);
    }));
  }

  // ---- what the checks read
  const info = { title: words?.title || cfg.title || '', duration: D, fps: FPS, size: [W0, H0], stretch: L, stats: wood.stats, species: spNames, buildMs: wood.ms };
  window.__canopy = {
    cfg, wood: { stats: wood.stats, maxH, trees: wood.trees.length }, eyeAt, sunDir: sunDir.toArray(), texts,
    birdAt(t) { if (!flier) return null; seek(t); const P = flier.pose(t); const fr = flier.frame(t); const tips = [flier.cfg.span / 2, -flier.cfg.span / 2].map(x => { const w = [fr.p[0] + fr.x[0] * x, fr.p[1] + fr.x[1] * x, fr.p[2] + fr.x[2] * x]; const v = new THREE.Vector3(...w).project(camera); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; }); return { root: P.root, joints: P.joints, bank: P.bank, env: P.env, screen: birdOut.screen, tips }; },
    pose(t) { return flier ? (({ root, joints, bank, env }) => ({ root, joints, bank, env }))(flier.pose(t)) : null; },
    sunScreen(t) { setCamera(t); const v = new THREE.Vector3().copy(camera.position).addScaledVector(sunDir, 300).project(camera); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H, v.z < 1]; },
    // how close the bird's swept wings come to bark and leaves (metres), sampled over the loop
    clearance(n = 120) {
      if (!flier) return null; const segs = wood.segments, pts = wood.cardPoints; let best = 1e9, at = 0;
      const segDist = (s, o, x, y, z) => { const ax = s[0], ay = s[1], az = s[2] + o, dx = s[3] - ax, dy = s[4] - ay, dz = s[5] + o - az, l2 = dx * dx + dy * dy + dz * dz || 1; const u = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2); return Math.hypot(ax + dx * u - x, ay + dy * u - y, az + dz * u - z) - s[6]; };
      for (let i = 0; i < n; i++) {
        const t = D * i / n, P = flier.build(t), root = flier.rootAt(t), z0 = ((root[2] % L) + L) % L, zs = root[2] - z0;
        // only what lies within the bird's reach of its root (the wing's half-span and a margin) is tested
        let rx = 0; for (let q = 0; q < P.length; q += 3) rx = Math.max(rx, Math.hypot(P[q] - root[0], P[q + 1] - root[1], P[q + 2] - root[2]));
        const R = rx + 1, cx = root[0], cy = root[1], cz = z0, nearS = [], nearC = [];
        for (const s of segs) for (const o of [-L, 0, L]) if (segDist(s, o, cx, cy, cz) < R) nearS.push([s, o]);
        for (const c of pts) for (const o of [-L, 0, L]) if (Math.abs(c[2] + o - cz) < R + .25 && Math.hypot(c[0] - cx, c[1] - cy, c[2] + o - cz) < R + .25) nearC.push([c[0], c[1], c[2] + o]);
        for (let q = 0; q < P.length; q += 30) {
          const x = P[q], y = P[q + 1], z = P[q + 2] - zs;
          for (const [s, o] of nearS) { const d = segDist(s, o, x, y, z); if (d < best) { best = d; at = t; } }
          for (const c of nearC) { const d = Math.hypot(c[0] - x, c[1] - y, c[2] - z) - .25; if (d < best) { best = d; at = t; } }
        }
      }
      return { min: Math.min(best, 1), at }; // 1 m: nothing within reach
    },
    // read back numbers of the current frame: sky/wood coverage, the shafts' contrast
    measure() {
      const half = new Uint16Array(HW * HH * 4); renderer.readRenderTargetPixels(shaftRT, 0, 0, HW, HH, half);
      const h2f = h => { const s = (h & 0x8000) >> 15, e = (h & 0x7C00) >> 10, f = h & 0x03FF; return (s ? -1 : 1) * (e === 0 ? 6.103515625e-5 * (f / 1024) : e === 31 ? (f ? NaN : Infinity) : Math.pow(2, e - 15) * (1 + f / 1024)); };
      // shafts: luminance of in-scattered light along rows across the frame (beams = contrast across x)
      let sum = 0, sum2 = 0, n = 0; const rows = [.25, .4, .55, .7]; const rowStats = [];
      for (const ry of rows) { const y = Math.floor(HH * ry); let rs = 0, rs2 = 0, rn = 0; for (let x = 0; x < HW; x += 2) { const i = (y * HW + x) * 4; const l = .2126 * h2f(half[i]) + .7152 * h2f(half[i + 1]) + .0722 * h2f(half[i + 2]); rs += l; rs2 += l * l; rn++; sum += l; sum2 += l * l; n++; } const m = rs / rn; rowStats.push(Math.sqrt(Math.max(0, rs2 / rn - m * m)) / (m || 1)); }
      const mean = sum / n;
      return { shaftMean: mean, shaftContrast: rowStats.reduce((a, b) => a + b, 0) / rowStats.length };
    },
    seasonAt,
  };
  window.seek = seek; window.DURATION = D; window.FPS = FPS; window.SIZE = [W0, H0]; window.filmInfo = () => info;

  // ---- start
  const t0 = Q.get('t');
  fontsReady.then(ok => {
    window.__canopy.fontsOk = ok;
    if (Q.has('cast') && flier) { cast(); window.seek = () => {}; window.__ready = true; return; }
    seek(t0 != null ? +t0 : 0);
    window.__ready = true;
    if (RENDER || t0 != null && Q.has('hold')) return;
    let playing = t0 == null, clock = +(t0 || 0), last = performance.now();
    const tick = now => { if (playing) { clock = (clock + (now - last) / 1000) % D; seek(clock); } last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    film.addEventListener('click', () => { playing = !playing; });
    addEventListener('keydown', e => {
      if (e.code === 'Space') { playing = !playing; e.preventDefault(); }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { clock = ((clock + (e.code === 'ArrowRight' ? 1 : -1)) % D + D) % D; seek(clock); }
    });
  });
  return { seek, info };
}

// one species' trees as typed arrays (each species gets its own textures)
const packSpecies = (wood, name) => packTrees({ trees: wood.trees.filter(t => t.stand.species === name), seed: wood.seed });
