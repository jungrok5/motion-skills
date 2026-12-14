// live2d-novel · novel.js: the visual-novel runtime. A story (story.js) is a cast, backgrounds and a
// script of steps; build(path) walks the script once (taking the choices in `path`) and lays every step,
// camera move, light change and acting cue on one timeline. A frame is then a pure function of time:
// live mode holds the story clock at a line until the reader clicks (the characters keep breathing on the
// world clock); render mode runs the clock straight through and picks the choices from story.path.
//
// Steps (one key each): see references/SCRIPT.md
//   { bg, variant?, mix?, fade? }  { show, at, expr?, look?, enter? }  { hide }  { move, at }
//   { say, text, expr?, act?, look?, to? }  { narrate }  { think }  { act: who, do, amt?, dir? }
//   { expr: who, to }  { look: who, at }  { cam: {zoom,x,y,focus}, dur?, e? }  { night, dur }
//   { light: {...}, dur? }  { fx: {...}, dur? }  { grade: {...}, dur? }  { wait }  { title, sub? }
//   { choice, prompt?, options: [{ id, text }] }  { branch, cases: { id: [steps] } }  { end }

import { keys, clamp, lerp, E, noise } from './principles.js';
import { Actor } from './acting.js';

const CPS = 34;                 // characters a second (English)
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Novel {
  constructor({ stage, story, base = './', ui, mode = 'live' }) {
    this.stage = stage; this.story = story; this.base = base; this.ui = ui; this.mode = mode;
    this.path = { ...(story.path || {}) };
  }

  async load() {
    const S = this.story;
    await Promise.all(Object.entries(S.bgs).map(([k, u]) => this.stage.loadBg(k, this.base + u)));
    this.actors = {};
    let seed = 3;
    for (const [k, c] of Object.entries(S.cast)) {
      const rig = await this.stage.loadCast(k, this.base + c.rig);
      this.actors[k] = new Actor(rig, { seed: c.seed ?? seed++ * 17, wind: 0 });
    }
    this._ui();
    this.build();
  }

  // ------------------------------------------------------------------ timeline
  build() {
    const S = this.story, path = this.path;
    const steps = [], cues = Object.fromEntries(Object.keys(S.cast).map(k => [k, []]));
    const K = { cam: [{ t: 0, zoom: 1, x: 0, y: 0, fx: 960, fy: 430 }], mix: [{ t: 0, mix: 0 }], fade: [{ t: 0, fade: 1 }],
      light: [], fx: [], grade: [], wind: [{ t: 0, wind: 0 }] };
    const place = Object.fromEntries(Object.keys(S.cast).map(k => [k, [{ t: 0, x: 0.5, alpha: 0, dy: 0 }]]));
    let t = 0, bg = null, variant = null, speaker = null;
    const on = new Set(), pos = {};
    const def = S.defaults || {};
    const push = (arr, k) => { arr.push(k); };
    const camAt = () => K.cam[K.cam.length - 1];

    const walk = list => {
      for (const st of list) {
        if (st.branch) { const c = st.cases[path[st.branch]] || st.cases.default || []; walk(c); continue; }
        if (st.bg !== undefined) {
          const fadeDur = st.fade ?? (bg ? 1.6 : 1.4);
          if (bg && st.fade !== 0) { push(K.fade, { t, fade: 0 }); push(K.fade, { t: t + fadeDur / 2, fade: 1, e: 'in' }); }
          const tc = bg ? t + fadeDur / 2 : t;
          steps.push({ kind: 'bg', t0: tc, t1: tc, name: st.bg, variant: st.variant || null });
          push(K.mix, { t: tc, mix: st.mix ?? 0, e: 'hold' });
          if (st.light) push(K.light, { t: tc, e: 'hold', ...st.light });
          if (st.fx) push(K.fx, { t: tc, e: 'hold', ...st.fx });
          if (st.grade) push(K.grade, { t: tc, e: 'hold', ...st.grade });
          if (st.wind !== undefined) push(K.wind, { t: tc, wind: st.wind, e: 'hold' });
          push(K.cam, { t: tc, e: 'hold', zoom: st.cam?.zoom ?? 1.0, x: st.cam?.x ?? 0, y: st.cam?.y ?? 0, fx: 960, fy: 430 });
          push(K.fade, { t: tc, fade: 1, e: 'hold' }); push(K.fade, { t: tc + fadeDur / 2 + 0.2, fade: 0, e: 'out' });
          bg = st.bg; variant = st.variant || null; t = tc + fadeDur / 2;
          continue;
        }
        if (st.show) {
          const k = st.show, d = st.dur ?? 0.9, x = st.at ?? 0.5;
          push(place[k], { t, x: x + (st.from ?? 0.03) * (x < 0.5 ? -1 : 1), alpha: 0, dy: 14, e: 'hold' });
          push(place[k], { t: t + d, x, alpha: 1, dy: 0, e: 'out3' });
          if (st.expr) cues[k].push({ t: t - 0.01, expr: st.expr, cut: true });
          if (st.look) cues[k].push({ t, look: st.look });
          on.add(k); pos[k] = x;
          steps.push({ kind: 'show', t0: t, t1: t + (st.wait ?? 0.35), who: k });
          t += st.wait ?? 0.35; continue;
        }
        if (st.hide) {
          const k = st.hide, d = st.dur ?? 0.7;
          push(place[k], { t, x: pos[k], alpha: 1, dy: 0, e: 'hold' }); push(place[k], { t: t + d, x: pos[k] + (pos[k] < 0.5 ? -0.02 : 0.02), alpha: 0, dy: 6, e: 'in' });
          on.delete(k); t += st.wait ?? 0.3; continue;
        }
        if (st.move) {
          const k = st.move, d = st.dur ?? 1.0;
          push(place[k], { t, x: pos[k], alpha: 1, dy: 0, e: 'hold' }); push(place[k], { t: t + d, x: st.at, alpha: 1, dy: 0, e: 'inOut' });
          cues[k].push({ t, act: 'lean', amt: 0.6, dir: Math.sign(st.at - pos[k]) }, { t: t + d * 0.85, act: 'reset' });
          pos[k] = st.at; t += st.wait ?? 0.2; continue;
        }
        const isLine = st.say !== undefined || st.narrate !== undefined || st.think !== undefined;
        if (st.act && !isLine) { cues[st.act].push({ t, act: st.do, amt: st.amt, dir: st.dir, dur: st.dur }); t += st.wait ?? 0; continue; }
        if (st.expr && !isLine) { cues[st.expr].push({ t, expr: st.to }); t += st.wait ?? 0; continue; }
        if (st.look && !isLine) { cues[st.look].push({ t, look: st.at }); t += st.wait ?? 0; continue; }
        if (st.cam) {
          const c = camAt(), d = st.dur ?? 1.6;
          let fx = c.fx, fy = c.fy;
          if (st.cam.focus && pos[st.cam.focus] !== undefined) { fx = pos[st.cam.focus] * 1920; fy = 360; }
          push(K.cam, { t, ...c, e: 'hold' });
          push(K.cam, { t: t + d, zoom: st.cam.zoom ?? c.zoom, x: st.cam.x ?? c.x, y: st.cam.y ?? c.y, fx, fy, e: st.e || 'inOut' });
          t += st.wait ?? 0; continue;
        }
        if (st.night !== undefined) { push(K.mix, { t, mix: K.mix[K.mix.length - 1].mix, e: 'hold' }); push(K.mix, { t: t + (st.dur ?? 6), mix: st.night, e: 'sine' }); t += st.wait ?? 0; continue; }
        // timed changes: a hold key where the change starts (filled with the values then), the target at t + dur
        const ramp = (arr, vals, d) => { if (d) push(arr, { t, e: 'hold' }); push(arr, { t: t + d, e: d ? 'sine' : 'hold', ...vals }); };
        if (st.light) { ramp(K.light, st.light, st.dur ?? 0); t += st.wait ?? 0; continue; }
        if (st.fx) { ramp(K.fx, st.fx, st.dur ?? 0); t += st.wait ?? 0; continue; }
        if (st.grade) { ramp(K.grade, st.grade, st.dur ?? 0); t += st.wait ?? 0; continue; }
        if (st.wait !== undefined && Object.keys(st).length === 1) { t += st.wait; continue; }
        if (st.title) {
          const d = st.dur ?? 4.2;
          steps.push({ kind: 'title', t0: t, t1: t + d, title: st.title, sub: st.sub || '' }); t += d; continue;
        }
        if (isLine) {
          const who = st.say ?? st.who ?? null, text = st.say !== undefined ? st.text : (st.narrate ?? st.think);
          const kind = st.say !== undefined ? 'say' : st.narrate !== undefined ? 'narrate' : 'think';
          const t0 = t + (st.pause ?? 0.25), typed = t0 + [...text].length / CPS, t1 = typed + (st.hold ?? (0.9 + [...text].length * 0.032));
          if (who && cues[who]) {
            if (st.expr) cues[who].push({ t: t0 - 0.12, expr: st.expr });
            if (st.look) cues[who].push({ t: t0 - 0.15, look: st.look });
            if (st.act) cues[who].push({ t: t0 + (st.actAt ?? 0.05), act: st.act, amt: st.amt, dir: st.dir });
            if (kind === 'say') cues[who].push({ t0, t1: typed, speak: text, cps: CPS });
          }
          if (st.to && cues[st.to]) cues[st.to].push({ t: t0 + 0.3, look: pos[who] !== undefined && pos[st.to] !== undefined ? (pos[who] < pos[st.to] ? 'left' : 'right') : 'front' });
          steps.push({ kind, t0, ready: typed, t1, who: kind === 'say' ? who : null, name: kind === 'say' && who ? S.cast[who].name : null, color: who ? S.cast[who].color : null, text, wait: true });
          speaker = who; t = t1; continue;
        }
        if (st.choice) {
          const t0 = t + 0.3, ready = t0 + 0.7, pick = path[st.choice] ?? st.options[0].id, t1 = ready + 2.4;
          steps.push({ kind: 'choice', t0, ready, t1, key: st.choice, prompt: st.prompt || '', options: st.options, pick, wait: true });
          t = t1 + 0.5; continue;
        }
        if (st.end !== undefined) {
          push(K.fade, { t: t + 0.5, fade: 0, e: 'hold' }); push(K.fade, { t: t + 2.6, fade: 1, e: 'inOut' });
          steps.push({ kind: 'end', t0: t + 1.2, t1: t + 6.5, text: st.end }); t += 6.5; continue;
        }
        console.warn('unknown step', st);
      }
    };
    walk(S.script);
    this.steps = steps; this.duration = t;
    // keyed tracks
    const L0 = { rim: [1, 0.78, 0.55], rimDir: [-1, -0.35], rimAmt: 0.35, tint: [1, 1, 1], tintAmt: 0, shadow: [0.8, 0.78, 0.9], ...(def.light || {}) };
    const F0 = { glow: 1, motes: 0, lanterns: 0, stars: 0, moteAmt: 1, ...(def.fx || {}) };
    const G0 = { lift: [0, 0, 0], gain: [1, 1, 1], gamma: 1, sat: 1, vig: 0.35, bloom: 0.35, bloomTh: 0.72, grain: 0.012, ...(def.grade || {}) };
    const fill = (list, base) => { let cur = { ...base }; return [{ t: 0, ...base }, ...list.map((k, i) => [k, i]).sort((a, b) => a[0].t - b[0].t || a[1] - b[1]).map(([k]) => (cur = { ...cur, ...k }, { ...cur }))]; };
    this.tr = {
      cam: keys(K.cam), mix: keys(K.mix), fade: keys(K.fade), wind: keys(K.wind),
      light: keys(fill(K.light, L0)), fx: keys(fill(K.fx, F0)), grade: keys(fill(K.grade, G0)),
      place: Object.fromEntries(Object.entries(place).map(([k, v]) => [k, keys(v)])),
    };
    for (const k in this.actors) this.actors[k].setCues(cues[k]);
    // which bg is up at t
    this.bgAt = T => { let b = null; for (const s of steps) if (s.kind === 'bg' && s.t0 <= T) b = s; return b; };
    // who speaks at t (for the dim)
    this.lineAt = T => { let l = null; for (const s of steps) if (s.t0 - 0.3 <= T && (s.kind === 'say' || s.kind === 'narrate' || s.kind === 'think' || s.kind === 'choice')) l = s; return l; };
    return this;
  }

  // ------------------------------------------------------------------ one frame
  // T: story time, w: world time (render mode: the same)
  frame(T, w = T, Tof = null) {
    const b = this.bgAt(T), line = this.lineAt(T);
    const wind = this.tr.wind(T).wind;
    const actors = [];
    const speakerAt = t => { const l = this.lineAt(t); return l && l.kind === 'say' && t < l.t1 + 0.2 ? l.who : null; };
    const speaking = speakerAt(T);
    // a listener settles back a little (14 % darker), eased over 0.4 s so the switch never pops
    const dimOf = k => { let d = 0; for (let i = 0; i < 9; i++) { const sp = speakerAt(T - i * 0.05); d += sp && sp !== k ? 1 : 0; } return 1 - 0.14 * E.inOut(d / 9); };
    for (const [k, A] of Object.entries(this.actors)) {
      const pl = this.tr.place[k](T); if (pl.alpha <= 0.001) continue;
      A.wind = wind;
      const { P, vis } = A.at(T, w, Tof);
      actors.push({ name: k, P, vis, x: pl.x, y: 70 + pl.dy, h: this.story.cast[k].h || 1180, alpha: pl.alpha, dim: dimOf(k) });
    }
    // draw order stays fixed (cast order): swapping who is in front at each line would pop where they overlap
    const cam = this.tr.cam(T);
    cam.x += 0.06 * noise(w * 0.07, 41); cam.y += 0.05 * noise(w * 0.06, 43);    // a hand-held breath
    const fx = this.tr.fx(T), light = this.tr.light(T), grade = this.tr.grade(T);
    this.stage.render({
      time: w, bg: b ? { name: b.name, variant: b.variant || Object.keys(this.stage.bgs[b.name].V)[0], mix: this.tr.mix(T).mix } : null,
      cam, dof: clamp((cam.zoom - 1) * 2.2) * (fx.dof ?? 1), actors, light, fx, grade,
      fade: this.tr.fade(T).fade,
    });
    this._drawUI(T, w);
  }

  // ------------------------------------------------------------------ UI (DOM, typed by the clock)
  _ui() {
    const u = this.ui; u.innerHTML = `
      <div class="nv-box" hidden><div class="nv-name"><span></span></div><p class="nv-text"></p><i class="nv-next"></i></div>
      <div class="nv-choice" hidden><p class="nv-prompt"></p><div class="nv-opts"></div></div>
      <div class="nv-title" hidden><h1></h1><p></p></div>
      <div class="nv-end" hidden><p></p></div>`;
    this.$ = { box: u.querySelector('.nv-box'), name: u.querySelector('.nv-name'), nameS: u.querySelector('.nv-name span'), text: u.querySelector('.nv-text'),
      next: u.querySelector('.nv-next'), choice: u.querySelector('.nv-choice'), prompt: u.querySelector('.nv-prompt'), opts: u.querySelector('.nv-opts'),
      title: u.querySelector('.nv-title'), end: u.querySelector('.nv-end') };
    this._last = {};
  }
  _set(key, val, fn) { if (this._last[key] !== val) { this._last[key] = val; fn(val); } }

  _drawUI(T, w) {
    const $ = this.$, line = this.lineAt(T);
    // dialogue
    const showBox = line && line.kind !== 'choice' && T >= line.t0 - 0.3 && T < line.t1 + 0.45;
    let boxA = 0;
    if (showBox) {
      const nextLine = this.steps.find(s => s.t0 > line.t0 && (s.kind === 'say' || s.kind === 'narrate' || s.kind === 'think'));
      const gap = nextLine ? nextLine.t0 - line.t1 : 9;
      boxA = clamp((T - line.t0 + 0.3) / 0.3) * (gap < 0.9 ? 1 : clamp((line.t1 + 0.45 - T) / 0.4));
    }
    this._set('boxA', boxA.toFixed(3), v => { $.box.hidden = +v <= 0; $.box.style.opacity = v; $.box.style.transform = `translateY(${(1 - +v) * 14}px)`; });
    if (line && boxA > 0) {
      const n = Math.max(0, Math.min([...line.text].length, Math.floor((T - line.t0) * CPS)));
      this._set('who', line.name || '', v => { $.name.hidden = !v; $.nameS.textContent = v; $.box.style.setProperty('--who', line.color || '#d9c7a1'); });
      this._set('kind', line.kind, v => { $.box.dataset.kind = v; });
      this._set('text', line.t0 + ':' + n, () => {
        // a thought is typed inside its brackets: '(' shows at once, ')' arrives with the last letter
        const chars = [...line.text], th = line.kind === 'think', all = n >= chars.length;
        const shown = esc(chars.slice(0, n).join('')) + (th && all ? ')' : ''), rest = esc(chars.slice(n).join('')) + (th && !all ? ')' : '');
        $.text.innerHTML = (th ? '(' : '') + shown + `<span class="nv-rest">${rest}</span>`;
      });
      const done = T >= line.ready;
      this._set('next', done ? 1 : 0, v => { $.next.style.opacity = v; });
      if (done) $.next.style.transform = `translateY(${Math.sin(w * 5) * 3}px)`;
    }
    // choices
    const ch = this.steps.find(s => s.kind === 'choice' && T >= s.t0 && T < s.t1 + 0.5);
    this._set('ch', ch ? ch.t0 : '', () => {
      $.choice.hidden = !ch; if (!ch) return;
      $.prompt.textContent = ch.prompt;
      $.opts.innerHTML = ch.options.map(o => `<button class="nv-opt" data-id="${esc(o.id)}"><span>${esc(o.text)}</span></button>`).join('');
    });
    if (ch) {
      const a = clamp((T - ch.t0) / 0.45) * clamp((ch.t1 + 0.5 - T) / 0.45);
      $.choice.style.opacity = a.toFixed(3);
      const btns = [...$.opts.children];
      btns.forEach((b, i) => {
        const ai = E.out(clamp((T - ch.t0 - i * 0.12) / 0.4));
        b.style.transform = `translateY(${(1 - ai) * 16}px)`; b.style.opacity = ai.toFixed(3);
        const picked = b.dataset.id === ch.pick;
        const hov = this.mode === 'render' ? clamp((T - ch.ready - 1.0) / 0.35) * (picked ? 1 : 0) : (this.hover === b.dataset.id ? 1 : 0);
        const sel = T >= ch.t1 - 0.6 && picked ? clamp((T - ch.t1 + 0.6) / 0.25) : 0;
        b.classList.toggle('hover', hov > 0.5); b.classList.toggle('picked', sel > 0.5);
        b.classList.toggle('gone', T >= ch.t1 - 0.6 && !picked);
      });
    }
    // title card
    const ti = this.steps.find(s => s.kind === 'title' && T >= s.t0 && T < s.t1);
    this._set('ti', ti ? ti.t0 : '', () => { $.title.hidden = !ti; if (ti) { $.title.querySelector('h1').textContent = ti.title; $.title.querySelector('p').textContent = ti.sub; } });
    if (ti) { const u = (T - ti.t0) / (ti.t1 - ti.t0); $.title.style.opacity = (clamp(u / 0.18) * clamp((1 - u) / 0.18)).toFixed(3); $.title.style.letterSpacing = (0.32 - 0.06 * u).toFixed(3) + 'em'; }
    const en = this.steps.find(s => s.kind === 'end' && T >= s.t0);
    this._set('en', en ? en.t0 : '', () => { $.end.hidden = !en; if (en) $.end.querySelector('p').textContent = en.text; });
    if (en) $.end.style.opacity = (clamp((T - en.t0) / 1.2) * clamp((en.t1 - T) / 0.8)).toFixed(3);
  }

  // ------------------------------------------------------------------ live mode
  play({ auto = false } = {}) {
    this.auto = auto; let T = 0, w0 = null, wPrev = 0, Tprev = 0;
    const chosen = new Set();                         // answered choices stop holding the clock
    const waitStep = () => this.steps.find(s => s.wait && T >= s.t0 && T < s.t1);
    const advance = () => {
      const s = waitStep(); if (!s) return;
      if (T < s.ready) T = s.ready;                  // finish typing
      else if (s.kind !== 'choice') T = s.t1;        // next line
    };
    this.ui.addEventListener('click', e => {
      const b = e.target.closest('.nv-opt');
      if (b) { const s = waitStep(); if (s && s.kind === 'choice' && T >= s.ready - 0.2) { this.path[s.key] = b.dataset.id; chosen.add(s.key); this.build(); const s2 = this.steps.find(x => x.kind === 'choice' && x.key === s.key); T = s2.t1 - 0.6; } return; }
      if (e.target.closest('.nv-ctl')) return;
      advance();
    });
    this.ui.addEventListener('pointerover', e => { const b = e.target.closest('.nv-opt'); this.hover = b ? b.dataset.id : null; });
    addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); advance(); } });
    const loop = now => {
      if (w0 === null) w0 = now;
      const w = (now - w0) / 1000, dt = Math.min(0.1, w - wPrev);
      let Tn = T + dt;
      const s = waitStep();
      if (s && !(s.kind === 'choice' && chosen.has(s.key))) {
        const holdAt = s.kind === 'choice' ? s.ready : this.auto ? s.t1 : s.ready;
        if (T <= holdAt && Tn > holdAt) Tn = holdAt;
        if (T >= holdAt && !(this.auto && s.kind !== 'choice')) Tn = T;
      }
      if (Tn >= this.duration) { Tn = this.duration; }
      const Ta = Tprev, Tb = Tn, wa = wPrev;
      T = Tn;
      this.frame(T, w, s2 => Ta + (Tb - Ta) * clamp((s2 - wa) / Math.max(1e-6, w - wa)));
      wPrev = w; Tprev = T;
      this.T = T;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
