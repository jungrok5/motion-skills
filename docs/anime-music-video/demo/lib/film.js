// anime-music-video · film.js — the runtime. Shots are cut on the song's bar grid (at 160 BPM and 24 fps a beat is 9
// frames, a bar 36); every frame is a pure function of t. Impact frames, picture events for the sound department,
// lyric subtitles, the TV-anime finish (diffusion, bloom, vignette, grain), live playback with the song, the contract.
//
//   const F = new Film({ song: SONG, title: 'Light It' });          // SONG from song.js (bpm, bars, lines …)
//   F.shot('a1 dawn', 2, g => { … }, { cam: [{ b: 0, zoom: 1 }, { b: 8, zoom: 1.06 }], events: [[0, 'whoosh']], impacts: [[6, 'invert', 2]] });
//   F.start();
// In a shot: g.ctx (stage units 1920×1080), g.lt seconds into the shot, g.b beats into the shot, g.f frames, g.u 0..1,
// g.t film seconds, g.twos() the time held on twos (12 drawings a second), g.put / g.at multiplane, g.cam the 2D camera.
import { keys, hash, noise2, clamp, ease, rgba, rng } from './core.js';
import { impactFrame } from './ink.js';

const POST = { diffusion: .18, bloom: .3, bloomR: 16, lift: '#120f16', vignette: .38, grain: .055, split: .12, top: '#8aa2d8', bottom: '#ffc89a', letterbox: 0 };

export class Film {
  constructor(o = {}) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
    this.q = q; this.render = q.has('render'); this.W = 1920; this.H = 1080; this.FPS = o.fps || 24;
    this.song = o.song || null; this.bpm = o.bpm || this.song?.bpm || 160; this.beat = 60 / this.bpm; this.bar = this.beat * (o.beatsPerBar || 4);
    this.off = new Set((q.get('off') || '').split(',').filter(Boolean));
    this.S = +(q.get('scale') || (this.render ? 1 : Math.min(1, Math.max(.5, (innerWidth * devicePixelRatio) / this.W))));
    this.post = { ...POST, ...(o.post || {}) }; this.title = o.title || document.title;
    this.shots = []; this.rules = []; this.dur = 0; this.fadeIn = o.fadeIn ?? .5; this.fadeOut = o.fadeOut ?? 1.2;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
    this.mk = mk;
    this.canvas = mk(this.W * this.S, this.H * this.S); this.ctx = this.canvas.getContext('2d');
    this.buf = mk(this.W * this.S, this.H * this.S); this.bctx = this.buf.getContext('2d');
    this.small = mk(this.W * this.S / 4, this.H * this.S / 4); this.sctx = this.small.getContext('2d');
    const R = rng(o.seed || 1); this.grainTiles = [0, 1, 2, 3].map(() => {
      const c = mk(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256);
      for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (R() + R() + R() - 1.5) * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      x.putImageData(d, 0, 0); return c;
    });
    this.bodies = []; this.plates = new Map();
    document.body.appendChild(this.canvas);
  }
  // beats ↔ seconds
  b2s(b) { return b * this.beat; }
  // a plate: an offscreen canvas painted once by paint(ctx, w, h) in stage units (sets, skies, held drawings)
  plate(w, h, paint, o = {}) {
    const S = this.S, c = this.mk(Math.ceil(w * S), Math.ceil(h * S)), x = c.getContext('2d');
    x.scale(S, S); paint(x, w, h);
    if (o.blur > 0 && !this.off.has('dof')) { const d = this.mk(c.width, c.height), y = d.getContext('2d'); y.filter = `blur(${o.blur * S}px)`; y.drawImage(c, 0, 0); return { c: d, w, h }; }
    return { c, w, h };
  }
  // a shot `bars` long (fractions allowed: .5 = two beats). o.cam: keys {b | t, x, y, zoom, rot}; o.shake: (lt, g) => px;
  // o.tr: transition INTO this shot {type: 'cut' | 'dissolve' | 'white' | 'black' | 'wipe', d (beats)}; o.events: [[beat, kind, opts]];
  // o.impacts: [[beat, 'invert' | 'black' | 'white' | 'red', frames]]; o.light: default light name for figures; o.section
  shot(name, bars, draw, o = {}) {
    const dur = bars * this.bar, b2t = k => ({ ...k, t: k.t ?? (k.b ?? 0) * this.beat });
    this.shots.push({ name, bars, dur, draw, cam: (o.cam || [{ b: 0 }]).map(b2t), shake: o.shake, tr: o.tr ? { ...o.tr, d: (o.tr.d ?? 1) * this.beat } : null,
      events: o.events || [], impacts: (o.impacts || []).map(([b, m, n = 2]) => [b * this.beat, m, n]), light: o.light, section: o.section, start: this.dur });
    this.dur += dur; return this;
  }
  check(name, fn) { this.rules.push({ name, fn }); }
  locate(t) { let i = 0; while (i < this.shots.length - 1 && t >= this.shots[i + 1].start - 1e-9) i++; return i; }
  camAt(sh, lt, g) {
    const c = { x: keys(sh.cam, lt, 'x', 0), y: keys(sh.cam, lt, 'y', 0), zoom: keys(sh.cam, lt, 'zoom', 1), rot: keys(sh.cam, lt, 'rot', 0) };
    const a = sh.shake ? sh.shake(lt, g) : 0;
    if (a) { const f = Math.floor(lt * 24); c.x += (hash(f, 3) - .5) * 2 * a; c.y += (hash(f, 7) - .5) * 2 * a; }
    return c;
  }
  // every picture event of the film, in seconds: [{t, kind, shot, ...opts}] (the sound department reads these)
  events() { const out = []; for (const sh of this.shots) for (const [b, kind, opts] of sh.events) out.push({ t: +(sh.start + b * this.beat).toFixed(4), kind, shot: sh.name, ...(opts || {}) }); return out.sort((a, b) => a.t - b.t); }
  body(F) { this.bodies.push({ name: F.d.name, t: F.t, joints: F.joints, limits: F.check() }); }
  drawShot(ctx, i, lt, t) {
    const sh = this.shots[i], W = this.W, H = this.H, S = this.S, film = this;
    ctx.save(); ctx.setTransform(S, 0, 0, S, 0, 0); ctx.fillStyle = '#0c0b10'; ctx.fillRect(0, 0, W, H);
    const g = {
      ctx, t, lt, b: lt / this.beat, f: Math.round(lt * this.FPS), u: lt / sh.dur, dur: sh.dur, beats: sh.dur / this.beat, W, H, film, off: this.off, light: sh.light, shot: sh,
      bar: Math.floor((sh.start + lt) / this.bar + 1e-6), beatAbs: (sh.start + lt) / this.beat,
      twos: (v = lt, fps = 12) => Math.floor(v * fps + 1e-6) / fps,
      threes: (v = lt) => Math.floor(v * 8 + 1e-6) / 8,
      // a beat pulse: 1 on the beat, decaying over `d` beats (for light and camera hits)
      pulse: (every = 1, d = .5) => { const x = (lt / this.beat) % every; return x < d ? 1 - x / d : 0; },
      s: b => b * film.beat,
    };
    const cam = this.camAt(sh, lt, g); g.cam = cam;
    const tf = z => { const sc = Math.pow(cam.zoom, z); ctx.translate(W / 2, H / 2); if (cam.rot) ctx.rotate(cam.rot * Math.min(1, z)); ctx.scale(sc, sc); ctx.translate(-W / 2 - cam.x * z, -H / 2 - cam.y * z); };
    g.at = (z, fn) => { ctx.save(); tf(z); fn(ctx); ctx.restore(); };
    g.put = (p, x, y, z = 1, o = {}) => { ctx.save(); tf(z); ctx.globalAlpha = o.a ?? 1; if (o.op) ctx.globalCompositeOperation = o.op; ctx.drawImage(p.c, x, y, o.w || p.w, o.h || p.h); ctx.restore(); };
    g.screen = fn => { ctx.save(); fn(ctx); ctx.restore(); };
    sh.draw(g, lt);
    ctx.restore();
    return g;
  }
  frame(t) {
    t = clamp(t, 0, this.dur - 1e-4); this.bodies = [];
    const ctx = this.ctx, i = this.locate(t), sh = this.shots[i], lt = t - sh.start, W = this.W, H = this.H, S = this.S, cw = W * S, ch = H * S;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    this.drawShot(ctx, i, lt, t);
    const tr = sh.tr, nx = this.shots[i + 1];
    if (tr && i > 0 && tr.type === 'dissolve' && lt < tr.d) {
      const p = this.shots[i - 1]; const keep = this.bodies; this.bctx.setTransform(1, 0, 0, 1, 0, 0); this.drawShot(this.bctx, i - 1, p.dur + lt, t); this.bodies = keep;
      ctx.globalAlpha = 1 - ease.sine(lt / tr.d); ctx.drawImage(this.buf, 0, 0); ctx.globalAlpha = 1;
    }
    if (tr && i > 0 && tr.type === 'wipe' && lt < tr.d) {    // a hard diagonal wipe, the old shot sliding out
      const p = this.shots[i - 1], keep = this.bodies; this.bctx.setTransform(1, 0, 0, 1, 0, 0); this.drawShot(this.bctx, i - 1, p.dur + lt, t); this.bodies = keep;
      const k = ease.io(lt / tr.d); ctx.save(); ctx.beginPath(); const x = cw * (1.25 - 1.5 * k); ctx.moveTo(x, 0); ctx.lineTo(cw * 2, 0); ctx.lineTo(cw * 2, ch); ctx.lineTo(x - cw * .25, ch); ctx.closePath(); ctx.clip(); ctx.drawImage(this.buf, 0, 0); ctx.restore();
    }
    const flash = (tr2, k) => { const col = tr2.type === 'white' ? (tr2.col || '#fff8ee') : '#060508'; ctx.fillStyle = rgba(col, ease.sine(k)); ctx.fillRect(0, 0, cw, ch); };
    if (tr && i > 0 && (tr.type === 'white' || tr.type === 'black') && lt < tr.d / 2) flash(tr, 1 - lt / (tr.d / 2));
    if (nx && nx.tr && (nx.tr.type === 'white' || nx.tr.type === 'black') && sh.dur - lt < nx.tr.d / 2) flash(nx.tr, 1 - (sh.dur - lt) / (nx.tr.d / 2));
    this.grade(t);
    // impact frames: held for whole frames (they are drawings, not fades)
    if (!this.off.has('impact')) for (const [bt, mode, n] of sh.impacts) { const f0 = Math.round(bt * this.FPS), f = Math.floor(lt * this.FPS + 1e-6); if (f >= f0 && f < f0 + n) impactFrame(ctx, cw, ch, mode); }
    if (i === 0 && this.fadeIn && lt < this.fadeIn) flash({ type: 'black' }, 1 - lt / this.fadeIn);
    if (!nx && this.fadeOut && sh.dur - lt < this.fadeOut) flash({ type: 'black' }, 1 - (sh.dur - lt) / this.fadeOut);
  }
  grade(t) {
    const P = this.post, ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height, off = this.off;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const s = this.sctx, sw = this.small.width, sh = this.small.height;
    if (P.diffusion && !off.has('diffusion')) {   // pro-mist: light areas lift over their neighbours
      s.globalCompositeOperation = 'copy'; s.filter = `blur(${10 * this.S / 4 + 1}px)`; s.drawImage(this.canvas, 0, 0, sw, sh); s.filter = 'none';
      ctx.globalCompositeOperation = 'lighten'; ctx.globalAlpha = P.diffusion; ctx.drawImage(this.small, 0, 0, cw, ch); ctx.globalAlpha = 1;
    }
    if (P.bloom && !off.has('bloom')) {
      s.globalCompositeOperation = 'copy'; s.filter = `brightness(1.1) contrast(2.4) blur(${P.bloomR * this.S / 4}px)`; s.drawImage(this.canvas, 0, 0, sw, sh); s.filter = 'none';
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = P.bloom; ctx.drawImage(this.small, 0, 0, cw, ch); ctx.globalAlpha = 1;
    }
    if (!off.has('grade')) {
      if (P.split) { const g = ctx.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, rgba(P.top, P.split)); g.addColorStop(1, rgba(P.bottom, P.split)); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch); }
      if (P.lift) { ctx.globalCompositeOperation = 'lighten'; ctx.fillStyle = P.lift; ctx.fillRect(0, 0, cw, ch); }
    }
    if (P.vignette && !off.has('vignette')) {
      const g = ctx.createRadialGradient(cw / 2, ch / 2, ch * .38, cw / 2, ch / 2, Math.hypot(cw, ch) * .6);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(16,10,22,${P.vignette})`);
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    }
    if (P.grain && !off.has('grain')) {
      const f = Math.round(t * this.FPS), tile = this.grainTiles[f % 4], ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = P.grain;
      for (let y = -oy; y < ch; y += 256) for (let x = -ox; x < cw; x += 256) ctx.drawImage(tile, x, y);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    if (P.letterbox) { const b = P.letterbox * this.S; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, b); ctx.fillRect(0, ch - b, cw, b); }
  }
  // lyric lines with times (seconds) from the song: [{a, b, ja, en}]
  lyrics() {
    const s = this.song; if (!s?.lines) return [];
    const e8 = this.beat / 2;
    return s.lines.filter(l => l.notes?.length).map((l, i, A) => {
      const a = l.notes[0].t * e8 - .05, end = Math.max(...l.notes.map(n => n.t + n.d)) * e8 + .25, nx = A[i + 1];
      return { a, b: Math.min(nx ? Math.min(end, nx.notes[0].t * e8 - .06) : end, this.dur || end), ja: l.ja, en: l.en };   // the last line ends with the film
    });
  }
  srt() {
    const ts = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${x.toFixed(3).padStart(6, '0').replace('.', ',')}`; };
    return this.lyrics().map((l, i) => `${i + 1}\n${ts(Math.max(0, l.a))} --> ${ts(l.b)}\n${l.en}\n`).join('\n');
  }
  // render the song (Float32 stereo) through song.render(events, sr, onProgress); see mix.js
  async renderSong(sr = 48000, onProgress) { if (!this.song?.render) return null; return this.song.render({ events: this.events(), sr, dur: this.dur, onProgress }); }

  start() {
    const W = this.W, H = this.H;
    window.DURATION = +this.dur.toFixed(4); window.FPS = this.FPS; window.SIZE = { W, H }; window.film = this;
    window.seek = t => this.frame(t);
    window.runChecks = t => this.rules.filter(r => { try { return !r.fn(t); } catch { return true; } }).map(r => r.name);
    window.shotAt = t => { const i = this.locate(t); return { i, name: this.shots[i].name, lt: t - this.shots[i].start }; };
    window.bodiesAt = t => { this.frame(t); return this.bodies; };
    window.EVENTS = this.events(); window.SRT = this.srt(); window.LYRICS = this.lyrics();
    const st = document.createElement('style');
    st.textContent = `html,body{margin:0;height:100%;background:#0a090d;overflow:hidden}canvas{display:block;width:100vw;height:100vh;object-fit:contain}
      .amv-ui{position:fixed;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:8px 12px;font:12px/1.2 system-ui,sans-serif;color:#f6efe4;background:linear-gradient(transparent,rgba(0,0,0,.6));opacity:0;transition:opacity .3s}
      body:hover .amv-ui,.amv-ui.on{opacity:1}.amv-ui button{all:unset;cursor:pointer;padding:4px 8px;border:1px solid rgba(255,255,255,.35);border-radius:4px}
      .amv-bar{flex:1;height:14px;cursor:pointer;position:relative}.amv-bar i{position:absolute;left:0;top:6px;height:2px;background:#ffd38a}.amv-bar:before{content:"";position:absolute;left:0;right:0;top:6px;height:2px;background:rgba(255,255,255,.25)}
      .amv-sub{position:fixed;left:0;right:0;bottom:7vh;text-align:center;font:600 clamp(14px,2.4vw,30px)/1.35 system-ui,sans-serif;color:#fff;text-shadow:0 0 6px #000,0 2px 2px #000;pointer-events:none}
      .amv-sub small{display:block;font-weight:400;font-size:.62em;opacity:.85}`;
    document.head.appendChild(st);
    if (this.q.has('t')) this.frame(+this.q.get('t'));
    else if (this.render) this.frame(0);
    else this.live();
    window.__ready = true;
  }
  live() {
    let t0 = performance.now(), base = 0, paused = false, ac = null, src = null, buffer = null, loading = false, subs = true;
    const ui = document.createElement('div'); ui.className = 'amv-ui';
    ui.innerHTML = `<button data-k="play">❚❚</button>${this.song ? '<button data-k="snd">♪ sing</button>' : ''}<button data-k="sub">字</button><div class="amv-bar"><i></i></div><span class="tm"></span>`;
    document.body.appendChild(ui);
    const sub = document.createElement('div'); sub.className = 'amv-sub'; document.body.appendChild(sub);
    const L = this.lyrics();
    const bar = ui.querySelector('.amv-bar'), fill = bar.querySelector('i'), tm = ui.querySelector('.tm'), pb = ui.querySelector('[data-k=play]'), sb = ui.querySelector('[data-k=snd]');
    ui.querySelector('[data-k=sub]').onclick = e => { e.stopPropagation(); subs = !subs; };
    const now = () => paused ? base : (ac && src ? (ac.currentTime - this._acStart) : base + (performance.now() - t0) / 1000) % this.dur;
    const stopAudio = () => { if (src) { try { src.stop(); } catch { } src = null; } };
    const playAudio = at => { if (!buffer || paused) return; stopAudio(); src = ac.createBufferSource(); src.buffer = buffer; src.connect(ac.destination); src.start(0, at % this.dur); this._acStart = ac.currentTime - at % this.dur; };
    const go = t => { base = (t % this.dur + this.dur) % this.dur; t0 = performance.now(); if (src) playAudio(base); };
    const toggle = () => { if (paused) { paused = false; go(base); if (buffer) playAudio(base); } else { base = now(); paused = true; stopAudio(); } pb.textContent = paused ? '▶' : '❚❚'; };
    pb.onclick = e => { e.stopPropagation(); toggle(); };
    if (sb) sb.onclick = async e => {
      e.stopPropagation();
      if (src) { base = now(); stopAudio(); t0 = performance.now(); sb.textContent = '♪ sing'; return; }
      if (loading) return; loading = true; ac = ac || new AudioContext();
      if (!buffer) {
        const sr = Math.min(ac.sampleRate, 44100);
        const out = await this.renderSong(sr, k => { sb.textContent = `♪ ${Math.round(k * 100)}%`; });
        buffer = ac.createBuffer(2, out[0].length, sr); buffer.copyToChannel(out[0], 0); buffer.copyToChannel(out[1], 1);
      }
      loading = false; sb.textContent = '♪ on'; const at = now(); paused = false; pb.textContent = '❚❚'; playAudio(at);
    };
    const scrub = e => { const r = bar.getBoundingClientRect(); go(clamp((e.clientX - r.left) / r.width) * this.dur); if (paused) this.frame(base); };
    bar.onpointerdown = e => { e.stopPropagation(); bar.setPointerCapture(e.pointerId); scrub(e); bar.onpointermove = scrub; };
    bar.onpointerup = () => { bar.onpointermove = null; };
    this.canvas.onclick = toggle;
    addEventListener('keydown', e => {
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { const t = now() + (e.code === 'ArrowRight' ? 1 : -1); paused ? (base = (t + this.dur) % this.dur, this.frame(base)) : go(t); }
    });
    const loop = () => {
      const t = now(); if (!paused) this.frame(t);
      fill.style.width = (t / this.dur * 100) + '%'; tm.textContent = `${t.toFixed(1)} / ${this.dur.toFixed(0)} s · ${this.shots[this.locate(t)].name}`;
      const l = subs ? L.find(l => t >= l.a && t < l.b) : null; const html = l ? `${l.ja}<small>${l.en}</small>` : '';
      if (sub._h !== html) { sub.innerHTML = html; sub._h = html; }
      requestAnimationFrame(loop);
    };
    loop();
  }
}
