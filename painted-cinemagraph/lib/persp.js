// painted-cinemagraph · persp.js — the style's camera: a person standing in the snow, eye ~1.45 m, looking a little
// across a small lit place (3/4), with the blocks behind close enough to leave the frame at the top (no sky).
// World in metres: X right, Y up, Z away from the eye. A box stands on the ground at (x, z) with width w (along its
// front), depth d, height h, turned by yaw (deg; + turns its front to face left). Its faces map (u, v) ∈ [0,1]² — u
// left → right as seen from outside, v bottom → top — to the screen, so windows, shelves, signs and doors are placed on a
// face in its own units and come out in perspective.
//
//   const cam = view({ W, H, f, horizon, eye, x })      → { P(X, Y, Z) → [sx, sy], s(Z) px per metre at Z, … }
//   const b = box(cam, { x, z, w, d, h, y0, yaw })      → { front, back, left, right, top, bottom, visible: [faces far → near] }
//   face.at(u, v) → [sx, sy] · face.quad(u0, v0, u1, v1) → 4 screen points · face.w / face.h (metres) · face.depth
export function view({ W = 1920, H = 1080, f = 1400, horizon = .56, eye = 1.45, x = 0 } = {}) {
  const hy = H * horizon;
  const P = (X, Y, Z) => { Z = Math.max(.2, Z); return [W / 2 + f * (X - x) / Z, hy - f * (Y - eye) / Z]; };
  return { W, H, f, hy, eye, x, P, s: Z => f / Math.max(.2, Z), ground: Z => hy + f * eye / Math.max(.2, Z) };
}

export function box(cam, { x = 0, z = 10, w = 4, d = 3, h = 3, y0 = 0, yaw = 0 } = {}) {
  const a = yaw * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const W3 = (lx, lz) => [x + lx * ca - lz * sa, z + lx * sa + lz * ca];         // local (along front, depth) → world XZ
  const mk = (name, A, B, n, y1 = y0, y2 = y0 + h) => {                          // a vertical face from A to B (local XZ)
    const [ax, az] = W3(...A), [bx, bz] = W3(...B), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const nx = n[0] * ca - n[1] * sa, nz = n[0] * sa + n[1] * ca;
    const vis = nx * (cam.x - cx) + nz * (0 - cz) > 0;
    const at = (u, v) => cam.P(ax + (bx - ax) * u, y1 + (y2 - y1) * v, az + (bz - az) * u);
    return { name, vis, n: [nx, nz], at, quad: (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], w: Math.hypot(bx - ax, bz - az), h: y2 - y1, depth: Math.hypot(cx - cam.x, cz), world: (u, v) => [ax + (bx - ax) * u, y1 + (y2 - y1) * v, az + (bz - az) * u] };
  };
  const hw = w / 2, hd = d / 2;
  const front = mk('front', [-hw, -hd], [hw, -hd], [0, -1]), back = mk('back', [hw, hd], [-hw, hd], [0, 1]);
  const left = mk('left', [-hw, hd], [-hw, -hd], [-1, 0]), right = mk('right', [hw, -hd], [hw, hd], [1, 0]);
  const flat = (name, y, vis) => { const c = [W3(-hw, -hd), W3(hw, -hd), W3(hw, hd), W3(-hw, hd)];
    const at = (u, v) => { const fx = c[0][0] + (c[1][0] - c[0][0]) * u, fz = c[0][1] + (c[1][1] - c[0][1]) * u, bx = c[3][0] + (c[2][0] - c[3][0]) * u, bz = c[3][1] + (c[2][1] - c[3][1]) * u; return cam.P(fx + (bx - fx) * v, y, fz + (bz - fz) * v); };
    return { name, vis, at, quad: (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], w, h: d, depth: Math.hypot(x - cam.x, z) }; };
  const top = flat('top', y0 + h, cam.eye > y0 + h), bottom = flat('bottom', y0, cam.eye < y0);
  const all = [front, back, left, right, top, bottom];
  return { front, back, left, right, top, bottom, x, z, w, d, h, y0, yaw, visible: all.filter(f => f.vis).sort((p, q) => q.depth - p.depth) };
}
