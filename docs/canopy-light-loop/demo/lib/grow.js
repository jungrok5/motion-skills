// canopy-light-loop · grow.js — trees grown in code, and the wood they stand in.
// Pure: no DOM, no three.js, no Math.random. Everything comes from a species (numbers + painters, references/LOOK.md)
// and a seed. A tree is a list of branches (polylines with radii) and a list of leaf cards; the wood is one stretch of
// lane, `L` metres long, laid out so that it repeats seamlessly along z (the eye walks one stretch a loop).
//
//   rng(seed)                        a seeded generator (mulberry32)
//   growTree(species, opts)          → { branches, cards, height, crown }
//   layWood(cfg)                     → { trees: [{ x, z, tier, species, tree }], L, X }   (one stretch)
//   buildWood(cfg, speciesOf)        → the stretch grown: { trees, maxH, stats, segments, cardPoints }
//   packTrees({ trees, seed })       → typed arrays for the bark tubes and leaf cards of those trees

export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0 || 1;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.gauss = () => (f() + f() + f() - 1.5) * 1.15;
  return f;
}
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
// rotate v about unit axis k by angle a (Rodrigues)
function rot(v, k, a) { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)]; }
const perp = d => norm(Math.abs(d[1]) < .9 ? cross(d, [0, 1, 0]) : cross(d, [1, 0, 0]));

// Species defaults — every number here is a starting point a brief overrides (references/LOOK.md "Growing a species").
export const SPECIES_DEFAULTS = {
  form: 'decurrent',        // 'decurrent' (a trunk to a fork, limbs rising: beech, birch, oak, maple, pine crowns) | 'excurrent' (one leader, whorls: spruce, fir)
  bole: .55,                // tall trees: bare trunk up to this fraction of the height
  radius: .022,             // trunk radius at the foot, per metre of height
  flare: .35,               // the foot flares out by this much over its first metre
  lean: 4,                  // degrees the trunk leans (random direction)
  wiggle: .05,              // how much a trunk / limb wanders (radians per metre)
  limbs: [6, 8],            // limbs from the fork (decurrent) or branches per whorl (excurrent)
  rise: 55,                 // degrees above horizontal the limbs leave at
  arch: .35,                // limbs arch outward (0 = straight)
  spread: .42,              // limb length as a fraction of the tree's height
  fork: 1,                  // each limb forks this many times
  orders: 3,                // orders of side shoots below a limb
  shoots: 5,                // side shoots per branch (alternate left and right)
  flat: .55,                // side shoots lie flatter than their parent (0 = same angle, 1 = horizontal)
  shootLen: .5,             // side shoot length / what is left of the parent
  droop: 0,                 // shoots bend down at their ends (birch .6, weeping 1)
  bare: .4,                 // the inner part of every limb is bare: leaves only beyond this fraction
  whorl: .55,               // excurrent: metres between whorls
  card: .45,                // leaf card size in metres (a spray of leaves on a twig)
  density: 1,               // leaf cards per metre of leafy shoot
  holes: .35,               // a smooth noise breaks the leaves into clumps: fraction dropped
  plates: .6,               // cards lie flat (1) or at any angle (0)
  shy: .8,                  // crown shyness: leaves within this many metres of the half-way line to a tall neighbour are dropped
  minR: .009,               // branches thinner than this are drawn as twigs on the cards, not as bark
};

// ---- one tree -------------------------------------------------------------------------------------------------
// opts: { height, tier: 'tall'|'middle'|'sapling', seed, clear(p) → true where nothing may grow (the flight's corridor) }
export function growTree(spIn, opts) {
  const sp = { ...SPECIES_DEFAULTS, ...spIn }, R = rng(opts.seed ?? 1), H = opts.height, tier = opts.tier || 'tall';
  const clear = opts.clear || null, budget = opts.budget ?? 18000;
  const branches = [], cards = [];
  const r0 = sp.radius * H * (tier === 'sapling' ? .8 : 1);
  const leanAx = [Math.cos(R() * TAU), 0, Math.sin(R() * TAU)];
  const trunkDir = norm(rot([0, 1, 0], norm(cross([0, 1, 0], leanAx)), sp.lean * D2R * R.range(.3, 1)));
  const boleH = H * (tier === 'tall' ? sp.bole : tier === 'middle' ? sp.bole * .55 : sp.bole * .3);

  // a branch: from p, along d, length l, radius r; bends with `bend(u)` (a function giving a direction tweak)
  function shoot(p, d, l, r, order, parent, opt = {}) {
    const n = Math.max(3, Math.min(14, Math.ceil(l / (order === 0 ? .7 : .45)))), pts = [p], rad = [r];
    let dir = d, q = p; const side = perp(d);
    const archAx = norm(cross(d, [0, 1, 0]));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      // wander + arch outward (limbs) + droop under their own weight (shoots)
      dir = rot(dir, side, (R() - .5) * sp.wiggle * l / n * 4);
      dir = rot(dir, rot(side, dir, R() * TAU), (R() - .5) * sp.wiggle * l / n * 2);
      if (opt.arch && len(archAx) > .01) dir = rot(dir, archAx, -opt.arch * 1.4 / n);
      if (opt.droop) { const ax = cross(dir, [0, -1, 0]); if (len(ax) > .05) dir = rot(dir, norm(ax), opt.droop * u * u * 3.2 / n); }
      dir = norm(dir);
      const q2 = add(q, mul(dir, l / n));
      if (clear && clear(q2)) break;                         // the flight's corridor stays open: the branch stops short
      q = q2; pts.push(q); rad.push(r * Math.pow(1 - u * .82, 1.1) + (order === 0 && opt.flare ? 0 : 0));
    }
    if (pts.length < 2) return null;
    const b = { pts, rad, order, parent, tier }; branches.push(b); return b;
  }
  const at = (b, u) => { const f = u * (b.pts.length - 1), i = Math.min(b.pts.length - 2, Math.floor(f)), w = f - i; return { p: lerp3(b.pts[i], b.pts[i + 1], w), r: b.rad[i] + (b.rad[i + 1] - b.rad[i]) * w, d: norm(sub(b.pts[i + 1], b.pts[i])) }; };

  // side shoots, recursively; leaves on the leafy part of the smallest ones
  function children(b, order, lenLeft) {
    if (order > sp.orders + (tier === 'sapling' ? -1 : 0)) return;
    const n = Math.max(1, Math.round(sp.shoots * (order === 1 ? 1 : .8) * R.range(.7, 1.3)));
    const L = blen(b);
    for (let k = 0; k < n; k++) {
      const u = (order === 1 ? sp.bare * .7 : .2) + (1 - (order === 1 ? sp.bare * .7 : .2)) * (k + .2 + R() * .6) / n;
      const a = at(b, u);
      const sideSign = k % 2 ? 1 : -1;
      // alternate left and right in the branch's own plane, lying flatter than the parent
      const flatSide = norm(cross(a.d, [0, 1, 0])); const sd = len(flatSide) > .1 ? flatSide : perp(a.d);
      let d = norm(add(mul(a.d, Math.cos(R.range(35, 60) * D2R)), mul(sd, sideSign * Math.sin(R.range(35, 60) * D2R))));
      d = norm([d[0], d[1] * (1 - sp.flat), d[2]]);
      d = rot(d, a.d, (R() - .5) * (1 - sp.plates) * 1.5);
      const l = Math.max(.25, L * (1 - u) * sp.shootLen * R.range(.75, 1.25) + .2);
      const c = shoot(a.p, d, l, Math.max(.003, a.r * .62), order, b, { droop: sp.droop });
      if (c) { c.u0 = u; children(c, order + 1, l); leaves(c, order); }
    }
  }
  const blen = b => { let s = 0; for (let i = 1; i < b.pts.length; i++) s += len(sub(b.pts[i], b.pts[i - 1])); return s; };

  function leaves(b, order) {
    if (order < 1) return;
    const from = order < 2 ? .7 : .15;   // a limb carries leaves only at its end
    // cards cluster round the leafy shoots: spaced about a third of a card apart, scattered within reach of the shoot
    const L = blen(b) * (order < 2 ? .3 : 1), n = Math.max(1, Math.round(L * sp.density / (sp.card * .32) * (tier === 'sapling' ? 1.1 : 1)));
    for (let k = 0; k < n; k++) {
      const u = from + (1 - from) * (k + R()) / n, a = at(b, u);
      const sc = sp.card * .55, p = add(a.p, [R.gauss() * sc, R.gauss() * sc * .6, R.gauss() * sc]);
      if (clear && clear(p)) continue;
      // card normal: mostly up (plates), turned toward the open air
      const nrm = norm([R.gauss() * (1 - sp.plates) + a.d[0] * .3, 1.2, R.gauss() * (1 - sp.plates) + a.d[2] * .3]);
      const tan = norm(cross(nrm, rot([1, 0, 0], [0, 1, 0], R() * TAU)));
      const size = sp.card * R.range(.75, 1.25) * (tier === 'sapling' ? .8 : 1);
      cards.push({ p, n: nrm, t: tan, size, h: p[1] / H, out: 0, rand: R(), variant: Math.floor(R() * 4) });
    }
  }

  if (sp.form === 'excurrent') {
    // one leader to the top; whorls of near-horizontal branches that shorten upward and droop
    const leader = shoot([0, 0, 0], trunkDir, H, r0, 0, null);
    const firstWhorl = tier === 'tall' ? boleH : H * .15;
    for (let y = firstWhorl; y < H * .97; y += sp.whorl * R.range(.8, 1.2)) {
      const u = y / H, a = at(leader, u), m = Math.round(R.range(sp.limbs[0], sp.limbs[1] + .99));
      const reach = sp.spread * H * Math.pow(1 - u, .9) * R.range(.85, 1.15) + .3;
      const rot0 = R() * TAU;
      for (let k = 0; k < m; k++) {
        const az = rot0 + TAU * k / m + (R() - .5) * .5, out = [Math.cos(az), 0, Math.sin(az)];
        const d = norm(add(out, [0, Math.tan((sp.rise * (1 - u * .5)) * D2R) * .5, 0]));
        const c = shoot(a.p, d, reach, Math.max(.004, a.r * .45 * (1 - u) + .006), 1, leader, { droop: sp.droop + .3 });
        if (c) { c.u0 = u; children(c, 2, reach); leaves(c, 2); }
      }
    }
  } else {
    // a trunk to the fork; limbs rise from the fork in a spiral, arch outward, fork once; shoots below them
    const forkH = Math.max(boleH, H * .3);
    const trunk = shoot([0, 0, 0], trunkDir, forkH * 1.02, r0, 0, null, { flare: true });
    const top = trunk.pts[trunk.pts.length - 1];
    const m = Math.round(R.range(sp.limbs[0], sp.limbs[1] + .99) * (tier === 'sapling' ? .6 : 1));
    const golden = 2.39996, az0 = R() * TAU;
    for (let k = 0; k < m; k++) {
      const az = az0 + golden * k + (R() - .5) * .4, out = [Math.cos(az), 0, Math.sin(az)];
      const rise = (sp.rise + (R() - .5) * 18 + (k === 0 ? 20 : 0)) * D2R;
      const d = norm(add(mul(out, Math.cos(rise)), [0, Math.sin(rise), 0]));
      const l = (H - forkH) * (.75 + .35 * R()) / Math.sin(Math.max(.4, rise)) * .9 + sp.spread * H * .25;
      const lim = shoot(add(top, [0, -R() * .4, 0]), d, Math.min(l, H * .75), r0 * R.range(.36, .5), 1, trunk, { arch: sp.arch });
      if (!lim) continue;
      lim.u0 = 1;
      // fork once (or more) near the middle
      const forks = [lim];
      for (let f = 0; f < sp.fork; f++) {
        const a = at(lim, R.range(.45, .6)), fd = rot(a.d, perp(a.d), (R() > .5 ? 1 : -1) * R.range(20, 35) * D2R);
        const c = shoot(a.p, norm(fd), blen(lim) * .5 * R.range(.8, 1.1), a.r * .7, 1, lim, { arch: sp.arch * .6 });
        if (c) { c.u0 = .5; forks.push(c); }
      }
      for (const b of forks) { children(b, 2, blen(b)); leaves(b, 1.5); }
    }
  }
  // the budget: keep the cards nearest the crown's outside if there are too many
  if (cards.length > budget) { cards.sort((a, b) => b.rand - a.rand); cards.length = budget; }
  let top = 0, cx = 0, cz = 0, rr = 0; for (const c of cards) { top = Math.max(top, c.p[1]); cx += c.p[0]; cz += c.p[2]; }
  cx /= cards.length || 1; cz /= cards.length || 1; for (const c of cards) rr = Math.max(rr, Math.hypot(c.p[0] - cx, c.p[2] - cz));
  // how far out each card is in its crown (autumn turns the outside first)
  for (const c of cards) c.out = clamp(Math.hypot(c.p[0] - cx, c.p[2] - cz) / (rr || 1));
  return { branches, cards, height: Math.max(H, top), crown: { x: cx, z: cz, r: rr } };
}

// ---- the stretch of wood ------------------------------------------------------------------------------------
// cfg.stands: [{ species, tier, count, height: [a, b], near?: [xMin, xMax] }]; cfg.L, cfg.X (half-width), cfg.lane
// (half-width kept free of trunks), cfg.gaps (count of light gaps kept free of tall trunks), cfg.clear(p) (corridor).
export function layWood(cfg) {
  const R = rng((cfg.seed ?? 1) * 7 + 3), L = cfg.L, X = cfg.X ?? 26, lane = cfg.lane ?? 1.8;
  const placed = [];
  const pdist = (a, b) => { const dz = Math.abs(a.z - b.z) % L; return Math.hypot(a.x - b.x, Math.min(dz, L - dz)); };
  const gaps = Array.from({ length: cfg.gaps ?? 2 }, (_, i) => ({ z: L * (i + R.range(.2, .8)) / (cfg.gaps ?? 2), x: R.range(-X * .5, X * .5), r: R.range(3, 5) }));
  for (const st of cfg.stands) {
    const minD = st.tier === 'tall' ? (st.spacing ?? 5.5) : st.tier === 'middle' ? (st.spacing ?? 3.2) : (st.spacing ?? 1.8);
    for (let n = 0, tries = 0; n < st.count && tries < 4000; tries++) {
      const side = R() < .5 ? -1 : 1;
      const [a, b] = st.near || [lane + (st.tier === 'tall' ? 2.6 : st.tier === 'middle' ? 1.4 : .6), X];   // tall trunks stand back from the lane
      const p = { x: side * R.range(a, b), z: R() * L };
      if (Math.abs(p.x) < lane + .4) continue;
      if (st.tier === 'tall' && gaps.some(g => Math.hypot(p.x - g.x, Math.min(Math.abs(p.z - g.z), L - Math.abs(p.z - g.z))) < g.r)) continue;
      if (placed.some(q => pdist(p, q) < (q.tier === 'tall' || st.tier === 'tall' ? Math.max(minD, 3) : Math.min(minD, 1.6)))) continue;
      placed.push({ ...p, tier: st.tier, stand: st, h: R.range(st.height[0], st.height[1]), seed: Math.floor(R() * 1e9) });
      n++;
    }
  }
  // saplings where a gap's beam comes down (if a stand asks for it)
  return { placed, gaps, L, X, lane };
}

// The whole stretch, grown. Every tree is grown in its own frame, then moved to its place; leaf cards that
// fall within `shy` of the half-way line to a tall neighbour are dropped (a channel of light between every crown).
export function buildWood(cfg, speciesOf) {
  const wood = layWood(cfg), { L } = wood, trees = [];
  const t0 = Date.now();
  for (const pl of wood.placed) {
    const sp = { ...SPECIES_DEFAULTS, ...speciesOf(pl.stand.species) };
    const clear = cfg.clear ? p => cfg.clear([p[0] + pl.x, p[1], p[2] + pl.z]) : null;
    const tree = growTree(sp, { height: pl.h, tier: pl.tier, seed: pl.seed, clear, budget: pl.stand.budget ?? (pl.tier === 'tall' ? 16000 : pl.tier === 'middle' ? 8000 : 4000) });
    trees.push({ ...pl, sp, tree });
  }
  // crown shyness against the 4 nearest tall neighbours (periodic in z)
  const tall = trees.filter(t => t.tier !== 'sapling');
  const wrapDz = dz => dz - L * Math.round(dz / L);
  for (const t of tall) {
    const nb = tall.filter(o => o !== t).map(o => { const dz = wrapDz(o.z + o.tree.crown.z - (t.z + t.tree.crown.z)); return { o, dx: o.x + o.tree.crown.x - (t.x + t.tree.crown.x), dz }; })
      .sort((a, b) => Math.hypot(a.dx, a.dz) - Math.hypot(b.dx, b.dz)).slice(0, 4);
    const R = rng(t.seed + 11);
    t.tree.cards = t.tree.cards.filter(c => {
      for (const { dx, dz } of nb) {
        const d = Math.hypot(dx, dz); if (d < .1) continue;
        // signed distance of the card past the half-way line toward the neighbour
        const s = ((c.p[0] - t.tree.crown.x) * dx + (c.p[2] - t.tree.crown.z) * dz) / d - d / 2;
        if (s > -t.sp.shy * (.6 + .8 * R())) return false;
      }
      return true;
    });
  }
  // holes: a smooth noise in the stretch's own space breaks the leaves into clumps (periodic in z)
  const hn = (x, y, z, s) => {
    const k = TAU / L * Math.max(1, Math.round(L / 3.2));
    return Math.sin(x * 1.3 + s) * Math.cos(y * 1.1 - s * .7) * .5 + Math.sin(z * k + y * .6 + s * 1.3) * .5;
  };
  for (const t of trees) {
    const thr = 1 - 2 * t.sp.holes;
    t.tree.cards = t.tree.cards.filter(c => hn(c.p[0] + t.x, c.p[1], c.p[2] + t.z, t.seed % 97) * 1.0 < thr * .9 + .1);
  }
  const maxH = Math.max(...trees.map(t => t.tree.height), 1);
  let barkTris = 0, cards = 0;
  for (const t of trees) { cards += t.tree.cards.length; for (const b of t.tree.branches) if (b.rad[0] >= t.sp.minR) barkTris += (b.pts.length - 1) * 2 * (b.order === 0 ? 10 : b.order === 1 ? 7 : b.order === 2 ? 5 : 3); }
  return {
    wood, trees, maxH, ms: Date.now() - t0, seed: cfg.seed ?? 1,
    stats: { trees: trees.length, barkTris, cards, tris: barkTris + cards * 2 },
    // segments of bark (for the flight's clearance check): [x0,y0,z0,x1,y1,z1,r]
    segments: trees.flatMap(t => t.tree.branches.flatMap(b => b.pts.slice(1).map((p, i) => [b.pts[i][0] + t.x, b.pts[i][1], b.pts[i][2] + t.z, p[0] + t.x, p[1], p[2] + t.z, b.rad[i]]))),
    cardPoints: trees.flatMap(t => t.tree.cards.map(c => [c.p[0] + t.x, c.p[1], c.p[2] + t.z])),
  };
}

// Typed arrays (bark tubes and leaf cards) for a set of grown trees — one call per species, so each gets its textures.
export function packTrees({ trees, seed = 1 }) {
  const bark = { pos: [], nrm: [], uv: [], sway: [], rad: [], idx: [] }, leaf = { hub: [], off: [], nrm: [], uv: [], card: [], sway: [] };
  let tris = 0;
  trees.forEach((t, ti) => {
    const phase = (ti * 0.618) % 1;
    for (const b of t.tree.branches) {
      if (b.rad[0] < t.sp.minR) continue;
      const sides = b.order === 0 ? 10 : b.order === 1 ? 7 : b.order === 2 ? 5 : 3;
      const base = bark.pos.length / 3; let vlen = 0;
      for (let i = 0; i < b.pts.length; i++) {
        const p = b.pts[i], d = norm(sub(b.pts[Math.min(i + 1, b.pts.length - 1)], b.pts[Math.max(i - 1, 0)]));
        const s1 = perp(d), s2 = cross(d, s1);
        let r = b.rad[i];
        if (b.order === 0) r *= 1 + t.sp.flare * Math.exp(-p[1] / .5);
        if (i > 0) vlen += len(sub(p, b.pts[i - 1]));
        for (let k = 0; k <= sides; k++) {
          const a = TAU * k / sides, n = add(mul(s1, Math.cos(a)), mul(s2, Math.sin(a)));
          const w = add(p, mul(n, r));
          bark.pos.push(w[0] + t.x, w[1], w[2] + t.z); bark.nrm.push(...n);
          bark.uv.push(k / sides * Math.max(1, Math.round(r * TAU / .35)), vlen / .7);
          bark.sway.push(clamp(p[1] / t.tree.height) ** 1.6, phase); bark.rad.push(r);
        }
      }
      for (let i = 0; i < b.pts.length - 1; i++) for (let k = 0; k < sides; k++) {
        const a = base + i * (sides + 1) + k, c = a + sides + 1;
        bark.idx.push(a, c, a + 1, a + 1, c, c + 1); tris += 2;
      }
    }
    for (const c of t.tree.cards) {
      const hub = [c.p[0] + t.x, c.p[1], c.p[2] + t.z], bt = cross(c.n, c.t), s = c.size / 2;
      // a spray of leaves: the card hangs from the twig at its hub (the hub is one edge's middle)
      const corners = [[-1, 0], [1, 0], [-1, 2], [1, 2]];
      // autumn order: early trees turn first, the top and the outside before the inside
      const turn = clamp(.55 * ((t.seed % 1000) / 1000) + .25 * c.h + .2 * c.out + (c.rand - .5) * .25);
      for (const [u, v] of corners) {
        const o = add(mul(c.t, u * s), mul(bt, (v - .35) * s));
        leaf.hub.push(...hub); leaf.off.push(...o); leaf.nrm.push(...c.n); leaf.uv.push((u + 1) / 2, v / 2);
        leaf.card.push(c.rand, turn, c.variant, 0); leaf.sway.push(clamp(c.p[1] / t.tree.height) ** 1.6, phase);
      }
    }
  });
  // rank: cards in a random order so that drawing the first k of them is an even thinning (far copies)
  const nCards = leaf.hub.length / 12, order = Array.from({ length: nCards }, (_, i) => i);
  const R = rng(seed + 99); for (let i = nCards - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const L4 = { hub: new Float32Array(nCards * 12), off: new Float32Array(nCards * 12), nrm: new Float32Array(nCards * 12), uv: new Float32Array(nCards * 8), card: new Float32Array(nCards * 16), sway: new Float32Array(nCards * 8) };
  order.forEach((src, dst) => {
    L4.hub.set(leaf.hub.slice(src * 12, src * 12 + 12), dst * 12); L4.off.set(leaf.off.slice(src * 12, src * 12 + 12), dst * 12);
    L4.nrm.set(leaf.nrm.slice(src * 12, src * 12 + 12), dst * 12); L4.uv.set(leaf.uv.slice(src * 8, src * 8 + 8), dst * 8);
    const cd = leaf.card.slice(src * 16, src * 16 + 16); for (let v = 0; v < 4; v++) cd[v * 4 + 3] = dst / nCards; L4.card.set(cd, dst * 16);
    L4.sway.set(leaf.sway.slice(src * 8, src * 8 + 8), dst * 8);
  });
  const lidx = new Uint32Array(nCards * 6); for (let i = 0; i < nCards; i++) lidx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
  return {
    bark: { pos: new Float32Array(bark.pos), nrm: new Float32Array(bark.nrm), uv: new Float32Array(bark.uv), sway: new Float32Array(bark.sway), rad: new Float32Array(bark.rad), idx: new Uint32Array(bark.idx) },
    leaves: { ...L4, idx: lidx, count: nCards }, tris: tris + nCards * 2,
  };
}
