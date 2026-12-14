// anime-scenery-render · film.js — the film around the sets: shots on a timeline (hard cuts), keyed cameras, the
// passes (sky → cumulus → set → ink → post), the live player and the contract the scripts read.
// Every frame is seek(t): the same page plays live and renders to MP4.
import * as THREE from 'three';
import { Stage } from './kit.js';
import { keyed, clamp, ease, hash } from './core.js';
import { solidMaterial, groundMaterial, strokeGeometry, strokeMaterial, puffGeometry, puffMaterial, skyMaterial, infoMaterial, postMaterial } from './paint.js';

const Q = new URLSearchParams(location.search);
export const LOOK = { ink: .55, inkColor: [.38, .34, .36], grade: [1.04, 1.06, 0], tooth: .05, ss: 2, shadowRes: 4096 };

export class Film {
  constructor(o) {
    this.o = o;
    this.W = o.size?.[0] ?? 1920; this.H = o.size?.[1] ?? 1080; this.FPS = o.fps ?? 24;
    this.look = { ...LOOK, ...(o.look || {}) };
    let t = 0;
    this.shots = o.shots.map((s, i) => { const sh = { ...s, i, start: t, dur: s.dur ?? 10 }; t += sh.dur; return sh; });
    this.DURATION = +t.toFixed(3);
  }

  async start() {
    this.scale = +(Q.get('scale') || 1);
    this.ss = +(Q.get('ss') || this.look.ss);
    const W = Math.round(this.W * this.scale), H = Math.round(this.H * this.scale);
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    document.body.style.cssText = 'margin:0;background:#111;overflow:hidden';
    document.body.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colours are written as painted (sRGB) — no conversion
    this.renderer.autoClear = false;
    const RW = W * this.ss, RH = H * this.ss;
    this.rtColor = new THREE.WebGLRenderTarget(RW, RH, { depthBuffer: true });
    // sky and cumulus are drawn at the output size (they are big, soft-edged shapes and the costliest pass), then laid
    // under the supersampled set
    this.rtSky = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
    this.blit = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: this.rtSky.texture } },
      vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D t; in vec2 vUv; out highp vec4 oc; void main(){ oc = vec4(texture(t, vUv).rgb, 1.); }' }));
    this.blit.frustumCulled = false; this.blitScene = new THREE.Scene(); this.blitScene.add(this.blit);
    this.rtInfo = new THREE.WebGLRenderTarget(RW, RH, { depthBuffer: true });
    this.rtInfo.depthTexture = new THREE.DepthTexture(RW, RH); this.rtInfo.depthTexture.type = THREE.UnsignedIntType;
    this.post = postMaterial(this.look);
    this.post.uniforms.tColor.value = this.rtColor.texture; this.post.uniforms.tInfo.value = this.rtInfo.texture; this.post.uniforms.tDepth.value = this.rtInfo.depthTexture;
    this.post.uniforms.uSrc.value.set(RW, RH); this.post.uniforms.uSS.value = this.ss;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post); this.quad.frustumCulled = false;
    this.postScene = new THREE.Scene(); this.postScene.add(this.quad);
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.sets = {};
    for (const id of new Set(this.shots.map(s => s.scene))) {
      const def = this.o.scenes[id];
      if (!def) throw new Error(`shot uses scene "${id}" but scenes has no such key`);
      const S = new Stage({ seed: def.seed ?? hash(...[...id].map(c => c.charCodeAt(0))) });
      S.aspect = this.W / this.H;
      // the eyes the strokes are scattered for: every key of every shot of this scene
      for (const sh of this.shots.filter(s => s.scene === id)) for (const k of [].concat(sh.cam)) S.eyes.push({ pos: k.pos, look: k.look, fov: k.fov ?? 50 });
      const t0 = performance.now();
      await def.build(S);
      const t1 = performance.now();
      this.sets[id] = this._prepare(S);
      if (Q.has('debug')) console.log(`scene ${id}: build ${(t1 - t0).toFixed(0)} ms, prepare ${(performance.now() - t1).toFixed(0)} ms`);
      this.sets[id].def = def;
    }
    this._contract();
    if (Q.has('render')) this.seek(Q.has('t') ? +Q.get('t') : 0);
    else this._live(Q.has('t') ? +Q.get('t') : 0, Q.has('t'));
    window.__ready = true;
    return this;
  }

  _prepare(S) {
    const shared = {
      uSun: { value: S.sunDir.clone() }, uTime: { value: 0 },
      uShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
    };
    const set = { S, shared, scene: new THREE.Scene(), info: new THREE.Scene(), clouds: new THREE.Scene(), sky: new THREE.Scene(), casters: new THREE.Scene() };
    // the palette texture: one row per palette, six tones
    const rows = Math.max(1, S.palettes.length), data = new Uint8Array(8 * rows * 4);
    S.palettes.forEach((p, r) => p.forEach((c, i) => { const o = (r * 8 + i) * 4; data[o] = c[0] * 255; data[o + 1] = c[1] * 255; data[o + 2] = c[2] * 255; data[o + 3] = 255; }));
    const pal = new THREE.DataTexture(data, 8, rows); pal.magFilter = pal.minFilter = THREE.NearestFilter; pal.needsUpdate = true;
    const inkSolid = infoMaterial(1), inkPlain = infoMaterial(.5);
    for (const s of S.solids) {
      const m = new THREE.Mesh(s.geo, solidMaterial(s.paint, shared, s.tone)); m.matrixAutoUpdate = false; m.matrix.copy(s.matrix); m.matrixWorld.copy(s.matrix);
      set.scene.add(m);
      if (s.shadow) { const c = new THREE.Mesh(s.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); c.matrixAutoUpdate = false; c.matrix.copy(s.matrix); set.casters.add(c); }
      const i = new THREE.Mesh(s.geo, s.paint.ink && !s.thin ? inkSolid : inkPlain); i.matrixAutoUpdate = false; i.matrix.copy(s.matrix); set.info.add(i);
    }
    for (const t of S.terrains) {
      set.scene.add(new THREE.Mesh(t.geo, groundMaterial(pal, t.palette, rows, shared, { lift: t.lift })));
      set.casters.add(new THREE.Mesh(t.geo, new THREE.MeshBasicMaterial()));
      set.info.add(new THREE.Mesh(t.geo, inkPlain));
    }
    const st = S.strokes, n = st.seed.length;
    if (n) {
      const g = strokeGeometry({ count: n, root: new Float32Array(st.root), axis: new Float32Array(st.axis), size: new Float32Array(st.size), tone: new Float32Array(st.tone), seed: new Float32Array(st.seed) });
      const m = new THREE.Mesh(g, set.strokeMat = strokeMaterial(pal, rows, shared, S.windDef)); m.frustumCulled = false; set.scene.add(m);
      const mi = strokeMaterial(pal, rows, shared, S.windDef);
      mi.fragmentShader = mi.fragmentShader.replace(/oc = vec4\(texture\(uPal[^;]*;/, 'oc = vec4(.5, .5, 1., 0.);');
      mi.uniforms = set.strokeMat.uniforms;
      const i = new THREE.Mesh(g, mi); i.frustumCulled = false; set.info.add(i);
    }
    if (S.puffs.length) {
      const c = new Float32Array(S.puffs.length * 4), s = new Float32Array(S.puffs.length * 4), nb = new Float32Array(S.puffs.length * 3);
      // far puffs first does not matter (depth is exact), but keep a stable order
      S.puffs.forEach((p, i) => { c.set(p.c, i * 4); s.set([p.occ, p.hgt, p.seed, p.haze], i * 4); nb.set(p.n, i * 3); });
      set.puffMat = puffMaterial(shared, S.cloudDef);
      set.puffMat.uniforms.uSunV = { value: new THREE.Vector3() }; set.puffMat.uniforms.uInvView = { value: new THREE.Matrix4() }; set.puffMat.uniforms.uProj = { value: new THREE.Matrix4() }; set.puffMat.uniforms.uSunW = { value: S.sunDir.clone() };
      const m = new THREE.Mesh(puffGeometry({ count: S.puffs.length, c, s, n: nb }), set.puffMat); m.frustumCulled = false; set.clouds.add(m);
    }
    set.skyMat = skyMaterial(S.skyDef);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), set.skyMat); sq.frustumCulled = false; set.sky.add(sq);
    this._shadow(set);
    set.counts = { solids: S.solids.length, strokes: n, puffs: S.puffs.length, terrains: S.terrains.length, palettes: S.palettes.length };
    return set;
  }

  // the sun's shadow map: rendered once (the set does not move); it covers the solids and the ground near the eyes
  _shadow(set) {
    const S = set.S, box = new THREE.Box3();
    // the solids near the eyes (a sea or a far plane would spread the map thin)
    for (const s of S.solids) { const z = s.box.getSize(new THREE.Vector3()); if (s.shadow && Math.max(z.x, z.y, z.z) < 150) box.union(s.box); }
    for (const e of S.eyes) { box.expandByPoint(new THREE.Vector3(...e.pos)); box.expandByPoint(new THREE.Vector3(...e.look)); }
    if (box.isEmpty()) return;
    box.expandByScalar(6);
    const c = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2;
    const cam = new THREE.OrthographicCamera(-rad, rad, rad, -rad, .1, rad * 4);
    cam.position.copy(c).addScaledVector(S.sunDir, rad * 2); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const res = this.look.shadowRes, rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: true });
    rt.depthTexture = new THREE.DepthTexture(res, res); rt.depthTexture.type = THREE.UnsignedIntType;
    set.casters.traverse(o => { if (o.isMesh) o.material.colorWrite = false; });
    this.renderer.setRenderTarget(rt); this.renderer.setClearColor(0xffffff, 1); this.renderer.clear(); this.renderer.render(set.casters, cam);
    this.renderer.setRenderTarget(null);
    set.shared.uShadow.value = rt.depthTexture;
    set.shared.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    set.shared.uShadowOn.value = 1;
    set.shadowRT = rt;
  }

  shotAt(t) { t = clamp(t, 0, this.DURATION - 1e-4); return this.shots.find(s => t >= s.start && t < s.start + s.dur) || this.shots[this.shots.length - 1]; }
  viewAt(t) {
    const shot = this.shotAt(t), u = clamp((t - shot.start) / shot.dur);
    const k = Array.isArray(shot.cam) ? keyed(shot.cam, u, ease[shot.ease || 'dolly']) : shot.cam;
    return { shot, u, pos: k.pos, look: k.look, fov: k.fov ?? 50, roll: k.roll ?? 0 };
  }

  seek(t) {
    const v = this.viewAt(t), set = this.sets[v.shot.scene], R = this.renderer;
    const cam = this.cam || (this.cam = new THREE.PerspectiveCamera(50, this.W / this.H, .1, 3000));
    cam.fov = v.fov; cam.near = .1; cam.far = 3000; cam.position.set(...v.pos); cam.up.set(0, 1, 0); cam.lookAt(...v.look);
    if (v.roll) cam.rotateZ(v.roll * Math.PI / 180);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    set.shared.uTime.value = t;   // film time: the wind does not restart at a cut
    // sky
    set.skyMat.uniforms.uInvProj.value.copy(cam.projectionMatrixInverse); set.skyMat.uniforms.uInvView.value.copy(cam.matrixWorld);
    R.setRenderTarget(this.rtSky); R.setClearColor(0x000000, 1); R.clear();
    R.render(set.sky, this.flat);
    // cumulus, on its own depth range
    if (set.puffMat) {
      const cc = this.cloudCam || (this.cloudCam = new THREE.PerspectiveCamera());
      cc.copy(cam); cc.near = 20; cc.far = 40000; cc.updateProjectionMatrix(); cc.updateMatrixWorld();
      const d = set.S.windDef.drift; set.puffMat.uniforms.uDrift.value.set(d[0] * t, d[1] * t, d[2] * t);
      set.puffMat.uniforms.uSunV.value.copy(set.S.sunDir).transformDirection(cc.matrixWorldInverse);
      set.puffMat.uniforms.uInvView.value.copy(cc.matrixWorld); set.puffMat.uniforms.uProj.value.copy(cc.projectionMatrix);
      R.clearDepth(); R.render(set.clouds, cc);
    }
    R.setRenderTarget(this.rtColor); R.clear(); R.render(this.blitScene, this.flat);
    R.clearDepth(); R.render(set.scene, cam);
    if (this.look.ink > 0) { R.setRenderTarget(this.rtInfo); R.setClearColor(0x8080ff, 0); R.clear(); R.render(set.info, cam); }
    this.post.uniforms.uNear.value = cam.near; this.post.uniforms.uFar.value = cam.far;
    R.setRenderTarget(null); R.render(this.postScene, this.flat);
    this.t = t;
  }

  _live(t0 = 0, paused = false) {
    const c = this.canvas;
    const fit = () => { const k = Math.min(innerWidth / this.W, innerHeight / this.H); c.style.cssText = `display:block;margin:${Math.max(0, (innerHeight - this.H * k) / 2)}px auto 0;width:${this.W * k}px;height:${this.H * k}px;cursor:pointer`; };
    fit(); addEventListener('resize', fit);
    let t = t0, last = performance.now(), run = !paused;
    const toggle = () => { run = !run; last = performance.now(); };
    c.addEventListener('click', toggle);
    addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); toggle(); } if (e.code === 'ArrowRight') t += 2; if (e.code === 'ArrowLeft') t -= 2; });
    const loop = now => { if (run) t += (now - last) / 1000; last = now; t = ((t % this.DURATION) + this.DURATION) % this.DURATION; this.seek(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  _contract() {
    window.film = this;
    window.seek = t => this.seek(t);
    window.DURATION = this.DURATION; window.FPS = this.FPS; window.SIZE = { W: this.W, H: this.H };
    window.filmInfo = () => ({
      duration: this.DURATION, fps: this.FPS, size: [this.W, this.H], ss: this.ss,
      shots: this.shots.map(s => ({ i: s.i, scene: s.scene, start: s.start, dur: s.dur, cam: s.cam })),
      scenes: Object.fromEntries(Object.entries(this.sets).map(([id, s]) => [id, { name: s.def.name, ...s.counts, sun: s.S.sunDir.toArray(), wind: s.S.windDef }])),
    });
    window.viewAt = t => { const v = this.viewAt(t); return { scene: v.shot.scene, pos: v.pos, look: v.look, fov: v.fov }; };
  }
}
