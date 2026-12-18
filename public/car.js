// Original car bodies, modelled as B-spline surfaces. Local space: +z forward, +x left, y up, metres.
'use strict';
const MAT = { SHELL: 0, CANOPY: 1, CARBON: 2, BLACK: 3, METAL: 4, HEAD: 5, TAIL: 6, TYRE: 7, RIM: 8, DISC: 9, CALIPER: 10, PLATE: 11, PAINT: 12, LAMPGLASS: 13, GRILLE: 14 };

// shell row: z, half width, underside y, shoulder y, centre y, tuck, bow (plan curvature)
const MODELS = [
  {
    name: 'Kestrel R', kind: 'Mid-engine supercar', note: 'Light tail, sharp turn-in',
    axF: 1.36, axR: -1.30, trF: .835, trR: .815, rF: .34, rR: .355, arch: .055,
    door: [.74, -.42, -.62], intake: 1, headY: .60, tailY: .70,
    shell: [
      [2.26, .74, .30, .36, .36, 0, .46], [2.27, .84, .15, .43, .45, 0, .46], [2.22, .905, .12, .53, .54, 0, .45], [2.06, .95, .12, .61, .60, .0, .40],
      [1.84, .98, .12, .70, .655, .0, .28], [1.60, .995, .12, .775, .70, .0, .12], [1.36, 1.0, .12, .805, .745, .0, .03], [1.08, .985, .12, .785, .79, .02, 0],
      [.76, .96, .12, .745, .82, .06, 0], [.40, .945, .12, .735, .84, .085, 0], [.0, .945, .12, .75, .85, .09, 0], [-.36, .96, .12, .785, .86, .075, 0],
      [-.70, .985, .12, .835, .875, .04, 0], [-1.0, 1.0, .12, .875, .885, .01, 0], [-1.30, 1.005, .13, .895, .89, 0, 0], [-1.60, .995, .15, .89, .885, 0, -.02],
      [-1.86, .975, .18, .87, .878, 0, -.08], [-2.06, .95, .22, .855, .872, 0, -.14], [-2.17, .93, .27, .845, .868, 0, -.18], [-2.19, .92, .30, .80, .84, 0, -.19], [-2.17, .90, .40, .66, .68, 0, -.19]
    ],
    // canopy row: z, base half width, base y, roof half width, top y
    canopy: [[1.22, .60, .68, .50, .70], [1.02, .70, .70, .56, .80], [.72, .77, .70, .60, .955], [.38, .80, .70, .60, 1.085], [.04, .805, .70, .585, 1.155], [-.30, .80, .72, .565, 1.17], [-.66, .785, .75, .54, 1.135], [-1.04, .75, .78, .50, 1.06], [-1.42, .69, .80, .45, .975], [-1.78, .60, .80, .40, .905], [-2.0, .50, .80, .34, .85]],
    glass: { ws: [1.02, .30], side: [.62, -.62], rear: [-.86, -1.9], slats: 1 }, wing: 0
  },
  {
    name: 'Meridian GT', kind: 'Front-engine grand tourer', note: 'Long bonnet, stable at speed',
    axF: 1.46, axR: -1.30, trF: .825, trR: .815, rF: .35, rR: .36, arch: .055,
    door: [.52, -.62, -.50], intake: 0, headY: .66, tailY: .78,
    shell: [
      [2.30, .70, .32, .40, .40, 0, .34], [2.32, .81, .16, .50, .54, 0, .34], [2.28, .885, .12, .63, .67, 0, .34], [2.14, .93, .12, .705, .735, 0, .30],
      [1.92, .965, .12, .76, .775, 0, .20], [1.68, .985, .12, .81, .81, 0, .09], [1.44, .99, .12, .835, .84, 0, .02], [1.16, .975, .12, .835, .87, .02, 0],
      [.84, .95, .12, .825, .895, .05, 0], [.48, .935, .12, .825, .90, .07, 0], [.08, .93, .12, .835, .90, .075, 0], [-.32, .94, .12, .855, .90, .06, 0],
      [-.70, .965, .12, .88, .90, .035, 0], [-1.0, .985, .12, .905, .91, .01, 0], [-1.30, .995, .13, .92, .925, 0, 0], [-1.60, .985, .15, .915, .94, 0, -.03],
      [-1.88, .96, .18, .90, .955, 0, -.10], [-2.12, .93, .22, .885, .965, 0, -.17], [-2.24, .905, .27, .87, .955, 0, -.21], [-2.27, .89, .31, .81, .88, 0, -.22], [-2.25, .87, .42, .68, .70, 0, -.22]
    ],
    canopy: [[.96, .62, .78, .50, .80], [.78, .70, .78, .55, .90], [.50, .76, .78, .59, 1.06], [.18, .785, .78, .60, 1.20], [-.14, .79, .78, .585, 1.275], [-.48, .785, .79, .565, 1.285], [-.84, .765, .81, .535, 1.245], [-1.20, .725, .83, .495, 1.16], [-1.56, .665, .85, .45, 1.06], [-1.88, .59, .85, .40, .97], [-2.06, .50, .85, .34, .90]],
    glass: { ws: [.80, .08], side: [.42, -1.08], rear: [-.98, -1.78], slats: 0 }, wing: 0
  },
  {
    name: 'Corsair RS', kind: 'Track special', note: 'Big wing, most downforce',
    axF: 1.36, axR: -1.30, trF: .85, trR: .835, rF: .34, rR: .355, arch: .055,
    door: [.74, -.40, -.50], intake: 1, headY: .60, tailY: .72,
    shell: [
      [2.28, .80, .28, .34, .34, 0, .34], [2.30, .89, .13, .40, .43, 0, .34], [2.25, .94, .10, .51, .52, 0, .34], [2.08, .975, .10, .61, .585, 0, .30],
      [1.84, 1.0, .10, .715, .635, 0, .18], [1.60, 1.015, .10, .80, .68, 0, .07], [1.36, 1.02, .10, .83, .73, 0, .02], [1.08, 1.0, .10, .80, .785, .03, 0],
      [.76, .965, .10, .745, .82, .08, 0], [.40, .945, .10, .725, .84, .11, 0], [.0, .945, .10, .74, .85, .115, 0], [-.36, .965, .10, .785, .86, .09, 0],
      [-.70, 1.0, .10, .85, .875, .04, 0], [-1.0, 1.02, .10, .90, .885, .01, 0], [-1.30, 1.025, .11, .92, .89, 0, 0], [-1.60, 1.015, .13, .915, .885, 0, -.01],
      [-1.86, .995, .17, .89, .875, 0, -.05], [-2.06, .975, .23, .865, .865, 0, -.09], [-2.17, .955, .29, .85, .86, 0, -.11], [-2.19, .945, .33, .80, .83, 0, -.12], [-2.17, .93, .42, .68, .69, 0, -.12]
    ],
    canopy: [[1.20, .58, .68, .48, .70], [1.00, .68, .70, .54, .81], [.70, .75, .70, .585, .97], [.36, .78, .70, .58, 1.10], [.02, .785, .70, .565, 1.165], [-.32, .78, .72, .545, 1.175], [-.68, .76, .75, .515, 1.13], [-1.06, .72, .78, .47, 1.05], [-1.44, .65, .80, .42, .965], [-1.80, .55, .80, .36, .895], [-2.0, .46, .80, .30, .85]],
    glass: { ws: [1.0, .28], side: [.60, -.60], rear: [-.84, -1.9], slats: 1 }, wing: 1
  }
];

function MB() { // mesh builder: position, normal, material
  const d = [], ix = []; let n = 0;
  return {
    d, ix,
    v(p, m, mat) { d.push(p[0], p[1], p[2], m[0], m[1], m[2], mat); return n++; },
    quad(a, b, c, e, mat) { const m = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); const i = this.v(a, m, mat); this.v(b, m, mat); this.v(c, m, mat); this.v(e, m, mat); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); },
    grid(nu, nv, f, mat, flip) { // smooth grid
      const P = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(f(i / nu, j / nv));
      const W = nv + 1, base = n, at = (i, j) => P[i * W + j];
      const loop = Math.hypot(...V.sub(at(nu >> 1, 0), at(nu >> 1, nv))) < 1e-5, loopU = Math.hypot(...V.sub(at(0, nv >> 1), at(nu, nv >> 1))) < 1e-5;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const i0 = i ? i - 1 : loopU ? nu - 1 : 0, i1 = i < nu ? i + 1 : loopU ? 1 : nu, j0 = j ? j - 1 : loop ? nv - 1 : 0, j1 = j < nv ? j + 1 : loop ? 1 : nv;
        let m = V.norm(V.cross(V.sub(at(i1, j), at(i0, j)), V.sub(at(i, j1), at(i, j0)))); if (flip) m = V.mul(m, -1);
        this.v(at(i, j), m, typeof mat === 'function' ? mat(at(i, j)) : mat);
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * W + j, b = a + W; flip ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); }
      return { P, W, nu, nv };
    },
    box(c, h, mat, rot) { // centre, half sizes, optional point transform
      const q = (x, y, z) => { let p = [x * h[0], y * h[1], z * h[2]]; if (rot) p = rot(p); return V.add(p, c); };
      const s = (a, b, e, g) => this.quad(q(...a), q(...b), q(...e), q(...g), mat);
      s([1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]); s([-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]);
      s([-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]); s([-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]);
      s([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); s([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
    },
    ball(c, r, mat, k = 10) { this.grid(k, k * 2, (u, v) => { const a = u * Math.PI, b = v * 2 * Math.PI; return [c[0] + r[0] * Math.sin(a) * Math.cos(b), c[1] + r[1] * Math.cos(a), c[2] + r[2] * Math.sin(a) * Math.sin(b)]; }, mat, true); },
    tube(c, r, l, mat, k = 20) { this.grid(1, k, (u, v) => { const b = v * 2 * Math.PI; return [c[0] + r * Math.cos(b), c[1] + r * Math.sin(b), c[2] + (u - .5) * l]; }, mat, true); }
  };
}
// uniform cubic B-spline over a control cage
const bs = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
function bsurf(cage, u, v, closed) {
  const R = cage.length, K = cage[0].length; // u in 0..1 over -1..R, v likewise
  const x = u * (R + 1) - 1, i = Math.min(Math.floor(x), R - 1), bu = bs(x - i);
  let y, j; if (closed) { y = v * K; j = Math.floor(y); } else { y = v * (K + 1) - 1; j = Math.min(Math.floor(y), K - 1); }
  const bv = bs(y - j), p = [0, 0, 0];
  for (let a = 0; a < 4; a++) { const row = cage[clamp(i - 1 + a, 0, R - 1)]; for (let b = 0; b < 4; b++) { const jj = j - 1 + b, q = row[closed ? ((jj % K) + K) % K : clamp(jj, 0, K - 1)], w = bu[a] * bv[b]; p[0] += q[0] * w; p[1] += q[1] * w; p[2] += q[2] * w; } }
  return p;
}
function shellCage(M) {
  return M.shell.map(([z, W, B, S, C, t, bow]) => {
    const h = S - B, half = [
      [.0, B], [.45 * W, B], [.80 * W, B], [.955 * W, B + .012], [W * .99 - t * .25, B + Math.min(.07, h * .2)], [W - t * .9, B + h * .30], [W - t * 1.1, B + h * .55], [W, B + h * .80],
      [W * .985, B + h * .925], [W * .925, S + .004], [W * .80, S - .004 + (C - S) * .12], [W * .60, lerp(S, C, .55)], [W * .32, lerp(S, C, .93)], [0, C]];
    const all = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
    return all.map(([x, y]) => [x, y, z - bow * Math.pow(Math.abs(x) / W, 2.6)]);
  });
}
function canopyCage(M) {
  return M.canopy.map(([z, W, b, R, T], i) => {
    if (i === 0) { b -= .10; T -= .08; } if (i === 1) { b -= .03; T -= .015; }
    const h = T - b, half = [[W + .03, b - .12], [W, b], [lerp(W, R, .30), b + h * .36], [lerp(W, R, .64), b + h * .70], [lerp(W, R, .93), b + h * .93], [R * .80, T], [R * .42, T + .018], [0, T + .024]];
    if (M.sq) { half[2] = [lerp(W, R, .28), b + h * .33]; half[3] = [lerp(W, R, .58), b + h * .72]; half[4] = [R * 1.035, b + h * .985]; half[5] = [R * .93, T + .006]; half[6] = [R * .45, T + .014]; half[7] = [0, T + .016]; }
    const bow = z > .2 ? (M.sq ? .12 : .30) * clamp((z - .2) / .6, 0, 1) : z < -1 ? -.05 : 0;
    return half.concat(half.slice(0, -1).reverse().map(([x, y]) => [-x, y])).map(([x, y]) => [x, y, z - bow * (x / W) ** 2]);
  });
}
function sideX(g) { // lookup: outer x of the shell for a given z,y
  const { P, W, nu, nv } = g, tr = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = P[i * W + j], b = P[(i + 1) * W + j], c = P[i * W + j + 1], d = P[(i + 1) * W + j + 1];
    if (Math.min(a[0], b[0], c[0], d[0]) < .5) continue; tr.push([a, b, c], [b, d, c]);
  }
  const bin = new Map(), K = z => Math.floor(z * 20); for (const t of tr) for (let i = K(Math.min(t[0][2], t[1][2], t[2][2]) - .002); i <= K(Math.max(t[0][2], t[1][2], t[2][2]) + .002); i++) bin.has(i) ? bin.get(i).push(t) : bin.set(i, [t]);
  return (z, y) => {
    let best = null;
    for (const [a, b, c] of bin.get(K(z)) || []) {
      const d = (b[1] - c[1]) * (a[2] - c[2]) + (c[2] - b[2]) * (a[1] - c[1]); if (Math.abs(d) < 1e-12) continue;
      const u = ((b[1] - c[1]) * (z - c[2]) + (c[2] - b[2]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (z - c[2]) + (a[2] - c[2]) * (y - c[1])) / d;
      if (u > -.001 && v > -.001 && u + v < 1.001) { const x = u * a[0] + v * b[0] + (1 - u - v) * c[0]; if (best === null || x > best) best = x; }
    }
    return best;
  };
}
function buildBody(M, hi) {
  const m = MB(), sc = shellCage(M), cc = canopyCage(M), parts = {};
  const part = (name, f) => { const v0 = m.d.length / 7, i0 = m.ix.length; f(); const v1 = m.d.length / 7, c = [0, 0, 0]; for (let i = v0; i < v1; i++) for (let k = 0; k < 3; k++) c[k] += m.d[i * 7 + k] / (v1 - v0); parts[name] = { v0, v1, i0, n: m.ix.length - i0, c }; };
  const g = m.grid(hi ? 150 : 56, hi ? 104 : 52, (u, v) => bsurf(sc, u, v, true), MAT.SHELL, false);
  m.grid(hi ? 64 : 28, hi ? 48 : 24, (u, v) => bsurf(cc, u, v, false), MAT.CANOPY, false);
  const sx = sideX(g);
  // recessed grilles close the nose and tail
  for (const [row, dz] of [[0, -.05], [g.nu, .05]]) {
    const at = j => g.P[row * g.W + j], c = [0, 0, 0]; for (let j = 0; j < g.nv; j++) { const q = at(j); for (let k = 0; k < 3; k++) c[k] += q[k] / g.nv; }
    m.grid(1, g.nv, (u, v) => { const q = at(Math.round(v * g.nv)); return [q[0], q[1], q[2] + u * dz]; }, MAT.CARBON, dz > 0);
    m.grid(6, g.nv, (u, v) => { const q = at(Math.round(v * g.nv)); return [q[0] * (1 - u), lerp(q[1], c[1], u), q[2] + dz]; }, MAT.GRILLE, dz > 0);
  }
  // wheel arches: rolled lip, inner liner
  for (const [zc, r] of [[M.axF, M.rF], [M.axR, M.rR]]) {
    const Ra = r + M.arch, n = hi ? 48 : 20, ring = [];
    for (let i = 0; i <= n; i++) { const a = -.62 + (Math.PI + 1.24) * i / n, y = r + Ra * Math.sin(a), z = zc + Ra * Math.cos(a); ring.push([sx(z, y), y, z, a]); }
    let last = ring[n >> 1][0] || .97; for (let i = n >> 1; i <= n; i++) { if (ring[i][0] === null) ring[i][0] = last; last = ring[i][0]; }
    last = ring[n >> 1][0]; for (let i = n >> 1; i >= 0; i--) { if (ring[i][0] === null) ring[i][0] = last; last = ring[i][0]; }
    for (const s of [1, -1]) {
      const pr = [[.004, .014], [.0075, .004], [.005, -.006], [-.004, -.011], [-.03, -.012], [-.06, -.010]]; // rolled edge profile (x offset, radial offset)
      m.grid(n, pr.length - 1, (u, v) => { const q = ring[Math.round(u * n)], k = pr[Math.round(v * (pr.length - 1))]; return [s * (q[0] + k[0]), q[1] + k[1] * Math.sin(q[3]), q[2] + k[1] * Math.cos(q[3])]; }, MAT.PAINT, s > 0);
      m.grid(n, 1, (u, v) => { const q = ring[Math.round(u * n)]; return [s * lerp(q[0] - .03, M.lin || .52, v), q[1], q[2]]; }, MAT.BLACK, s > 0);
m.grid(1, n, (u, v) => { const q = ring[Math.round(v * n)]; return [s * (M.lin || .52), lerp(q[1], r, u), lerp(q[2], zc, u)]; }, MAT.BLACK);
    }
  }
  const nose = M.shell[1], tail = M.shell[18], zN = nose[0], y0 = M.shell[3][2];
  // splitter follows the nose plan
  const plan = (x, e) => { const W = nose[1] + .07; return zN + e - nose[6] * 1.0 * Math.pow(Math.min(Math.abs(x) / W, 1), 2.6); };
  const N = hi ? 28 : 10, SP = M.split ?? (M.wing ? 2 : 1), sw = SP === 2 ? .075 : .035, xs = M.shell[3][1] * .98;
  if (SP) part('split', () => {
    if (SP === 2) for (const s of [1, -1]) m.box([s * (xs - .01), y0 + .05, plan(xs, sw) - .13], [.005, .05, .12], MAT.CARBON);
  for (const [ya, yb, sgn] of [[y0 + .012, y0 + .012, 1], [y0 - .012, y0 - .012, -1]])
    m.grid(N, 1, (u, v) => { const x = lerp(-xs, xs, u); return [x, v ? yb : ya, v ? plan(x, -.5) : plan(x, sw)]; }, MAT.CARBON, sgn < 0);
  m.grid(N, 1, (u, v) => { const x = lerp(-xs, xs, u); return [x, y0 + (v ? .012 : -.012), plan(x, sw)]; }, MAT.CARBON, false);
  });
  // side skirts
  for (const s of [1, -1]) m.box([s * M.shell[10][1] * .98, y0 + .012, .02], [.045, .014, .86], MAT.CARBON);
  // diffuser
  const zT = tail[0], xw = M.shell[3][1] * .98, DF = M.diff ?? 1, tn = [0, .123, .213][DF], dl = DF === 2 ? .34 : .24, dz = zT + dl - .08, dy = .175 + tn * dl; part('diff', () => {
  m.box([0, dy + .03, dz], [.70, .006, dl], MAT.BLACK, p => [p[0], p[1] - p[2] * tn, p[2]]);
  if (DF) for (let i = -3; i <= 3; i++) m.box([i * .19, dy - (DF === 2 ? .028 : .012), dz], [.006, DF === 2 ? .055 : .035, dl - .01], MAT.CARBON, p => [p[0], p[1] - p[2] * tn * .7, p[2]]);
  });
  // exhausts
  const ex = M.ex ? M.ex : M.intake ? [[.13, .40], [-.13, .40]] : [[.58, .31], [.46, .31], [-.58, .31], [-.46, .31]]; const zE = zT, off = M.intake ? 0 : .11;
  for (const [x, y] of ex) { const zT = zE + off; m.tube([x, y, zT - .0], .052, .16, MAT.METAL); m.grid(1, 20, (u, v) => { const b = v * 2 * Math.PI, r = u ? .044 : .053; return [x + r * Math.cos(b), y + r * Math.sin(b), zT - .08]; }, MAT.METAL, true); m.tube([x, y, zT + .02], .044, .19, MAT.BLACK); m.grid(1, 16, (u, v) => { const b = v * 2 * Math.PI, r = u * .045; return [x + r * Math.cos(b), y + r * Math.sin(b), zT - .03]; }, MAT.BLACK); }
  if (M.vin) vintage(M, hi, m, g, sx);
  // mirrors
  const mx = M.shell[8][1] + .01, mz = M.glass.side[0] + .12, my = M.canopy[2][2] + .16;
  for (const s of [1, -1]) part(s > 0 ? 'mirL' : 'mirR', () => {
    m.ball([s * mx, my + .03, mz], M.vin ? [.082, .052, .075] : [.105, .062, .085], M.vin ? 29 : MAT.PAINT, hi ? 12 : 6);
    m.box([s * (mx - .11), my - .03, mz + .01], [.07, .010, .035], MAT.CARBON, p => [p[0], p[1] + s * p[0] * .45, p[2]]);
{ const i0 = m.d.length / 7, K = 22, z0 = mz - .087; m.v([s * mx, my + .03, z0], [.5, .5, 0], 17); for (let i = 0; i <= K; i++) { const a = i / K * 6.28318, q = Math.cos(a), r = Math.sin(a); m.v([s * mx + q * .088, my + .03 + r * .047, z0 - .004], [.5 - q * .5, .5 - r * .5, 0], 17); } for (let i = 1; i <= K; i++) m.ix.push(i0, i0 + i, i0 + i + 1); }
  });
  // number plate
  part('plate', () => m.box([0, .56 + (M.pz ? .03 : 0), zT - (M.pz || .030)], [.26, .058, M.pz ? .03 : .006], MAT.PLATE));
  const SPO = M.spoiler ?? (M.wing ? 2 : 0), zd = M.shell[16][0] + .03, yd = M.shell[16][4];
  if (SPO === 1) part('wing', () => { const r16 = M.shell[16], r18 = M.shell[18], w = r18[1] * .90, F = [[.30, .0], [.17, .018], [.06, .060], [.0, .088], [-.006, .078], [.03, .030], [.05, -.02]]; m.grid(hi ? 30 : 10, F.length - 1, (u, v) => { const x = lerp(-w, w, u), f = F[Math.round(v * (F.length - 1))], e = Math.pow(Math.abs(x) / w, 4), deck = lerp(r18[4], r18[3], clamp((Math.abs(x) / r18[1] - .3) / .6, 0, 1)); return [x, deck - .004 + f[1] * (1 - .65 * e), r18[0] + .03 + f[0] - r18[6] * Math.pow(Math.abs(x) / r18[1], 2.6)]; }, MAT.PAINT, false); });
  sideParts(M, hi, { grid: (a, b, f, t, l) => m.grid(a, b, f, t + 40, l), box: (c, h, t, r) => m.box(c, h, t + 40, r) }, sx);
  roofParts(M, hi, { grid: (a, b, f, t, l) => m.grid(a, b, f, t + 40, l), box: (c, h, t, r) => m.box(c, h, t + 40, r) }, cc); // +40: outside trim, not drawn from the driver's seat
  if (M.scoop) part('scoop', () => { let t = M.canopy[0]; for (const r of M.canopy) if (r[4] > t[4]) t = r; const y = t[4] + .015, z = t[0] + .02; m.grid(hi ? 18 : 8, hi ? 16 : 8, (u, v) => { const a = v * Math.PI, k = Math.pow(1 - u, .55) * (u < .04 ? .96 : 1), w = .155 * (1 - u * .45); return [w * Math.cos(a), y - .02 + .105 * k * Math.pow(Math.sin(a), .7), z + .16 - u * .72]; }, MAT.CARBON, false); m.grid(1, 14, (u, v) => { const a = v * Math.PI, k = 1 - u; return [.143 * Math.cos(a) * k, y - .015 + .090 * Math.pow(Math.sin(a), .7) * k, z + .150]; }, MAT.BLACK, false); });
  if (SPO === 2) part('wing', () => {
    const foil = [[0, 0], [.02, .022], [.09, .036], [.19, .03], [.30, .0], [.30, -.006], [.18, .006], [.08, .004], [.02, -.008], [0, 0]];
    m.grid(hi ? 24 : 8, foil.length - 1, (u, v) => { const x = lerp(-.88, .88, u), f = foil[Math.round(v * (foil.length - 1))]; const a = .16 - .06 * Math.abs(x); return [x, yd + .33 + f[1] + f[0] * a, zd - f[0]]; }, MAT.CARBON, false);
    for (const s of [1, -1]) { m.box([s * .885, yd + .335, zd - .15], [.007, .085, .19], MAT.CARBON); m.box([s * .42, yd + .155, zd - .07], [.009, .19, .07], MAT.CARBON, p => [p[0], p[1], p[2] - p[1] * .3]); }
  });
  return Object.assign(mesh([3, 3, 1], m.d, m.ix), { cpu: new Float32Array(m.d), idx: new Uint32Array(m.ix), parts });
}
// Bright work of the old coupe: corner bumpers, grille bars, rings round the lamps, filler cap, straps. Material 29 is chrome.
function vintage(M, hi, m, g, sx) {
  const C = 29, { P, W, nu, nv } = g, hit = (x, y, e) => { let b = null; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [P[i * W + j], P[(i + 1) * W + j], P[i * W + j + 1], P[(i + 1) * W + j + 1]]; if (q[0][2] * e < 1.2) continue; for (const [A, B, D] of [[q[0], q[1], q[2]], [q[1], q[3], q[2]]]) { const d = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1]); if (Math.abs(d) < 1e-12) continue; const u = ((B[1] - D[1]) * (x - D[0]) + (D[0] - B[0]) * (y - D[1])) / d, v = ((D[1] - A[1]) * (x - D[0]) + (A[0] - D[0]) * (y - D[1])) / d; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const z = u * A[2] + v * B[2] + (1 - u - v) * D[2]; if (b === null || z * e > b * e) b = z; } } if (b !== null) return b; const r = M.shell[e > 0 ? 1 : 18]; return Math.abs(x) < r[1] ? r[0] - r[6] * Math.pow(Math.abs(x) / r[1], 2.6) : null; };
  const pipe = (pts, r, mat = C, k = 10, ry = r, cap = 0) => { k = hi ? k : 5; const n = pts.length - 1; m.grid(n, k, (u, v) => { const i = Math.round(u * n), T = V.norm(V.sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), U = Math.abs(T[1]) > .9 ? [0, 0, 1] : [0, 1, 0], B = V.norm(V.cross(T, U)), N = V.cross(B, T), a = v * 6.28318, f = cap && (i === 0 || i === n) ? .02 : cap && (i === 1 || i === n - 1) ? .75 : 1; return V.add(pts[i], V.add(V.mul(B, Math.cos(a) * r * f), V.mul(N, Math.sin(a) * ry * f))); }, mat, false); };
  const ring = (x, y, r, e, t, off, ry = r) => { const n = hi ? 40 : 14, q = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * ry, z = hit(X, Y, e); q.push([X, Y, (z ?? e * 2.0) + e * off]); } const k = hi ? 8 : 4; m.grid(n, k, (u, v) => { const i = Math.round(u * n), a = i / n * 6.28318, b = v * 6.28318, p = q[i]; return [p[0] + Math.cos(a) * Math.cos(b) * t, p[1] + Math.sin(a) * Math.cos(b) * t, p[2] + Math.sin(b) * t]; }, C, false); };
  // lamps and mouth
  for (const s of [1, -1]) { ring(s * .665, M.headY, .112, 1, .0065, .002, .104); for (const x of [.47, .655]) ring(s * x, M.tailY, .072, -1, .0075, .008); ring(s * .60, .405, .036, 1, .005, .004); }
  { const n = hi ? 60 : 20, q = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), d = Math.sin(a), X = Math.sign(c) * Math.pow(Math.abs(c), .8) * .445, Y = .425 + Math.sign(d) * Math.pow(Math.abs(d), .8) * .066; q.push([X, Y, (hit(X, Y, 1) ?? 2.1) + .006]); } const k = hi ? 8 : 4; m.grid(n, k, (u, v) => { const i = Math.round(u * n), a = i / n * 6.28318, b = v * 6.28318, p = q[i]; return [p[0] + Math.cos(a) * Math.cos(b) * .010, p[1] + Math.sin(a) * Math.cos(b) * .010, p[2] + Math.sin(b) * .010]; }, C, false); }
  // corner bumpers wrap from the nose and tail on to the flanks
  for (const [e, y, x0, zs] of [[1, .335, .36, .34], [-1, .455, .30, .40]]) { const zE = e > 0 ? M.shell[1][0] : M.shell[18][0], q = []; for (let i = 0; i <= 12; i++) { const x = lerp(x0, M.shell[e > 0 ? 2 : 18][1] * .86, i / 12), z = hit(x, y, e); if (z !== null) q.push([x, y, z + e * .030]); } const L = q[q.length - 1], n = 9; for (let i = 0; i <= n; i++) { const z = lerp(L[2] - e * .10, zE - e * (zs + .16), i / n), x = sx(z, y); if (x !== null) q.push([x + .026, y, z]); } for (let t = 0; t < 4; t++) for (let i = 1; i < q.length - 1; i++) q[i] = V.add(V.mul(q[i], .5), V.mul(V.add(q[i - 1], q[i + 1]), .25)); for (const s of [1, -1]) { pipe(q.map(p => [s * p[0], p[1], p[2]]), .019, C, 12, .030, 1); const o = q[3], B = [s * o[0], y, o[2] + e * .016]; m.ball(B, [.018, .062, .026], C, hi ? 10 : 5); } }
  // filler cap on the left wing, badge bar, wipers sit with the glass
  { const z = .98, x = -.70; let y = 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = P[i * W + j]; if (Math.abs(p[2] - z) < .03 && Math.abs(p[0] - x) < .03) y = Math.max(y, p[1]); } if (y) { m.ball([x, y + .004, z], [.052, .020, .052], C, hi ? 14 : 6); m.box([x, y + .022, z], [.040, .006, .008], C); } }
}
// Doors, vents, trim and lamps along the sides. Paths are given as (z, y) and laid on the body surface, the same on both sides.
function sideParts(M, hi, m, sx) {
  const st = M.lamps || 0, cop = M.bp === -.13, X = (z, y) => { for (let i = 0; i < 6; i++) { const x = sx(z, y - i * .012); if (x !== null) return x; } return .9; }, nor = (z, y) => { const e = .012, a = X(z + e, y) - X(z - e, y), b = X(z, y + e) - X(z, y - e); return V.norm([1, clamp(-b / (2 * e), -1.2, 1.2), clamp(-a / (2 * e), -1.2, 1.2)]); };
  const line = (pts, w, h, mat, n = 12, o = {}) => { n = hi ? n : Math.max(2, n >> 2); const q = []; for (let i = 0; i <= n; i++) { const t = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, z = lerp(pts[k][0], pts[k + 1][0], f), y = lerp(pts[k][1], pts[k + 1][1], f); q.push({ p: [X(z, y), y, z], n: nor(z, y) }); } const pr = [[-1, -.004], [-.85, h * .8], [-.5, h], [.5, h], [.85, h * .8], [1, -.004]]; for (const s of o.one ? [o.one] : [1, -1]) m.grid(n, 5, (u, v) => { const i = Math.round(u * n), a = q[i], T = V.norm(V.sub(q[Math.min(n, i + 1)].p, q[Math.max(0, i - 1)].p)), B = V.norm(V.cross(a.n, T)), c = pr[Math.round(v * 5)], W = lerp(w, o.w2 ?? w, u), k = o.soft ? Math.min(1, Math.min(u, 1 - u) / .25) : 1, e = !o.loop && (i === 0 || i === n) ? -.004 : c[1] > 0 ? c[1] * k * k * (3 - 2 * k) : c[1], p = V.add(a.p, V.add(V.mul(B, c[0] * W), V.mul(a.n, e))); return [p[0] * s, p[1], p[2]]; }, mat, s > 0); };
  const D = M.door, af = M.axF - M.rF - M.arch, ar = M.axR + M.rR + M.arch, S = M.shell.reduce((a, r) => Math.abs(r[0] + .3) < Math.abs(a[0] + .3) ? r : a)[3], zN = M.shell[1][0], zT = M.shell[18][0];
  // side lamps: amber in front, red behind; filler cap; jacking points
  line([[zN - .40, .46], [zN - .52, .465]], .013, .005, 26, 5); line([[zT + .34, .56], [zT + .24, .56]], .013, .005, 26, 5); { const c = [M.axR - .02, M.axR > -1.4 ? .80 : .80], R = .058; line(Array.from({ length: 17 }, (_, i) => [c[0] - .02 + R * Math.cos(i / 16 * 6.28318), c[1] - .012 + R * .62 * Math.sin(i / 16 * 6.28318)]), .0035, .003, MAT.BLACK, 24, { one: -1, loop: 1 }); }
  if (M.vin) { line([[D[1] + .22, S - .085], [D[1] + .06, S - .082]], .010, .016, 29, 8); line([[af - .03, .232], [0, .228], [ar + .03, .232]], .0075, .012, 29, 30); return; }
  if (cop) { for (const z of [-.02, -.90]) { line([[z, S - .085], [z - .17, S - .083]], .013, .016, MAT.METAL, 8); } line([[af - .06, .432], [D[0] - .3, .432], [-.2, .434], [ar + .05, .436]], .018, .012, MAT.BLACK, 26); line([[af - .04, .215], [ar + .04, .215]], .020, .016, MAT.BLACK, 20); return; }
  line([[D[1] + .25, S - .100], [D[1] + .09, S - .096]], .0135, .014, st === 2 ? MAT.METAL : MAT.PAINT, 8, { soft: 1 }); line([[D[1] + .262, S - .100], [D[1] + .078, S - .096]], .022, .0018, MAT.BLACK, 8); // handle in its dish
  line([[af - .02, .200], [0, .188], [ar + .02, .200]], .030, .030, MAT.CARBON, 26); // sill blade
  const gill = (z, n, mat, w = .0075) => { for (let i = 0; i < n; i++) line([[z - i * .052, .46], [z - .045 - i * .052, .64]], w, .014, mat, 7); };
  if (st === 0) { gill(af - .045, 3, MAT.BLACK); line([[D[1] - .035, .33], [D[1] - .16, .74]], .020, .036, MAT.PAINT, 12, { soft: 1 }); for (let i = 0; i < 3; i++) line([[D[1] - .10 - i * .025, .42 + i * .085], [D[1] - .24 - i * .02, .435 + i * .085]], .007, .010, MAT.METAL, 5); line([[.42, .335], [-.12, .36], [-.40, .40]], .014, .018, MAT.PAINT, 18, { soft: 1 }); }
  if (st === 2) { gill(af - .065, 3, MAT.METAL, .006); line([[af - .22, .575], [.2, .59], [D[1] - .02, .63]], .0055, .006, MAT.METAL, 24); line([[af - .04, .250], [ar + .04, .250]], .0055, .006, MAT.METAL, 22); }
  if (st === 3) { for (const [y, l] of [[.30, .20], [.40, .16]]) { const z = zN - .40; for (const s of [1, -1]) m.box([s * (X(z, y) + .040), y, z], [.062, .0045, l / 2], MAT.CARBON, p => [p[0], p[1] - p[2] * .32 + Math.abs(p[0]) * .12 * s * Math.sign(p[0]), p[2]]); } // dive planes
    line([[af - .05, .365], [ar + .12, .395]], .020, .0022, MAT.BLACK, 24); line([[af - .05, .318], [ar + .12, .345]], .007, .0022, MAT.BLACK, 24); for (const z of [.55, 0, -.5]) for (const s of [1, -1]) m.box([s * (X(z, .19) + .030), .215, z], [.004, .040, .075], MAT.CARBON); gill(af - .045, 4, MAT.BLACK); line([[D[1] - .035, .33], [D[1] - .16, .74]], .013, .022, MAT.CARBON, 10, { soft: 1 }); }
  if (st >= 4) { line([[af - .06, .30], [.15, .33], [-.22, .44], [D[1] - .10, .73]], .020, .050, MAT.CARBON, 34, { w2: .042, soft: 1 }); line([[af - .04, .56], [.3, .575], [-.1, .60]], .006, .010, MAT.PAINT, 18, { soft: 1 }); for (let i = 0; i < 4; i++) line([[D[1] - .11 - i * .022, .40 + i * .07], [D[1] - .25 - i * .016, .415 + i * .07]], .005, .010, MAT.METAL, 5); gill(af - .045, 2, MAT.CARBON, .011); }
}
// Roof and glass trim. Everything follows the canopy surface: v runs across it (.5 = middle, .33 = roof edge, .13 = foot of the side glass).
function roofParts(M, hi, m, cc) {
  const G = M.glass, st = M.lamps || 0, hx = G.ws[1], r0 = G.rear[0], r1 = G.rear[1], ev = (u, v) => bsurf(cc, u, v, false), at = (z, v) => { let a = .02, b = .98; for (let i = 0; i < 13; i++) { const c = (a + b) / 2; ev(c, v)[2] > z ? a = c : b = c; } const u = (a + b) / 2, p = ev(u, v), n = V.norm(V.cross(V.sub(ev(u + .004, v), ev(u - .004, v)), V.sub(ev(u, v + .004), ev(u, v - .004)))); return { p, n: n[1] < 0 ? V.mul(n, -1) : n }; };
  const strip = (pts, w, h, mat, n = 18, wb = w, soft = 0) => { n = hi ? n : Math.max(3, n >> 2); const q = []; for (let i = 0; i <= n; i++) { const t = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k; q.push(at(lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f))); } const pr = [[-1, -.006], [-.82, h * .75], [-.45, h], [.45, h], [.82, h * .75], [1, -.006]]; m.grid(n, pr.length - 1, (u, v) => { const i = Math.round(u * n), s = q[i], T = V.norm(V.sub(q[Math.min(n, i + 1)].p, q[Math.max(0, i - 1)].p)), B = V.norm(V.cross(s.n, T)), c = pr[Math.round(v * (pr.length - 1))], W = lerp(w, wb, u), k_ = soft ? Math.min(1, Math.min(u, 1 - u) / .28) : 1, e = i === 0 || i === n ? -.006 : c[1] > 0 ? c[1] * k_ * k_ * (3 - 2 * k_) : c[1]; return V.add(s.p, V.add(V.mul(B, c[0] * W), V.mul(s.n, e))); }, mat, true); };
  const both = f => { f(v => v); f(v => 1 - v); }, fin = (z, L, H, t, mat) => { const a = at(z, .5).p, b = at(z - L, .5).p, k = hi ? 10 : 3; m.grid(k, 4, (u, v) => { const e = Math.pow(Math.sin(Math.min(u * 1.25, 1) * Math.PI / 2), 1.3) * (u > .93 ? (1 - u) / .07 : 1), s = [-1, -.6, 0, .6, 1][Math.round(v * 4)], y = [-.01, .7 * H * e, H * e, .7 * H * e, -.01][Math.round(v * 4)]; return [s * t * (1 - Math.abs(y) / H * .5), lerp(a[1], b[1], u) + y, lerp(a[2], b[2], u) - (u > .5 ? 0 : 0)]; }, mat, true); };
  const rail = M.vin ? 29 : st === 2 ? MAT.METAL : MAT.PAINT;
  both(s => { strip([[G.ws[0] - .10, s(.345)], [hx, s(.335)], [(hx + r0) / 2, s(.325)], [r0, s(.33)], [r1 + .06, s(.345)]], st === 2 ? .010 : .021, st === 2 ? .009 : .012, rail, 44); strip([[G.side[0] - .02, s(.140)], [(G.side[0] + G.side[1]) / 2, s(.133)], [G.side[1] - .10, s(.140)]], .007, .006, st === 2 ? MAT.METAL : MAT.BLACK, 26); });
  strip([[hx + .055, .36], [hx + .075, .5], [hx + .055, .64]], .011, .005, MAT.BLACK, 16); strip([[r0 + .01, .37], [r0 + .02, .5], [r0 + .01, .63]], .010, .005, MAT.BLACK, 14);
  if (!G.slats) strip([[r1 + .03, .38], [r1 + .02, .5], [r1 + .03, .62]], .010, .005, MAT.BLACK, 14);
  strip([[G.ws[0] - .075, .365], [G.ws[0] - .155, .47], [G.ws[0] - .185, .535]], .0075, .013, MAT.BLACK, 12); strip([[G.ws[0] - .050, .50], [G.ws[0] - .145, .60], [G.ws[0] - .185, .645]], .0075, .013, MAT.BLACK, 12); // wipers at rest
  if (st === 0) both(s => strip([[hx + .03, s(.425)], [(hx + r0) / 2, s(.418)], [r0 + .02, s(.425)]], .062, .020, MAT.PAINT, 26, .078, 1)); // twin ribs
  if (st === 2 || M.ex && M.bp === -.13 && !M.vin) fin(r0 + .20, .17, .062, .017, MAT.PAINT);
  if (st === 3) for (let i = -3; i <= 3; i++) { const a = at(r0 + .075 - Math.abs(i) * .010, .5 + i * .045).p; m.box([a[0], a[1] + .016, a[2]], [.004, .020, .045], MAT.CARBON, p => [p[0] + p[2] * i * .06, p[1] * (p[2] > 0 ? .35 : 1), p[2]]); } // air guides on the trailing edge
  if (st >= 4) { strip([[hx + .04, .5], [r0, .5], [r1 + .08, .5]], .040, .020, MAT.PAINT, 34, .058, 1); const k = hi ? 20 : 5, q = []; for (let i = 0; i <= k; i++) q.push(at(lerp(r0 + .10, r1 + .06, i / k), .5).p); m.grid(k, 4, (u, v) => { const p = q[Math.round(u * k)], j = Math.round(v * 4), h = .10 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI / 2), 1.6) * (u > .96 ? .55 : 1), y = [0, .75, 1, .75, 0][j] * h; return [[-1, -.7, 0, .7, 1][j] * .009, p[1] + .012 + y, p[2]]; }, MAT.CARBON, true); } // spine and fin
}
// Wheel: axis along +x (outer face), unit tyre radius .345
function lathe(m, prof, seg, mat) { m.grid(prof.length - 1, seg, (u, v) => { const q = prof[Math.round(u * (prof.length - 1))], a = v * 2 * Math.PI; return [q[0], q[1] * Math.cos(a), q[1] * Math.sin(a)]; }, mat, false); }
function buildWheel(hi, style = 0) {
  const m = MB(), s = hi ? 64 : 24, w = .135;
  lathe(m, [[-w + .03, .255], [-w, .275], [-w - .004, .305], [-w + .012, .332], [-w + .035, .343], [0, .346], [w - .035, .343], [w - .012, .332], [w + .004, .305], [w, .275], [w - .012, .262], [w - .02, .256]].reverse(), s, MAT.TYRE);
  lathe(m, [[w - .014, .262], [w - .004, .260], [w - .002, .254], [w - .010, .248], [w - .03, .244], [w - .06, .238], [-.04, .228], [-w + .01, .24]], s, MAT.RIM);
  // spokes: five split pairs, concave towards the hub
  if (style && style < 3) { const N = style === 1 ? 18 : 5; for (let k = 0; k < N; k++) { const a0 = k / N * 2 * Math.PI, st = hi ? 6 : 3, sec = t => { const r = lerp(.045, .246, t), a = a0 + (style === 1 ? .16 * t : 0), x = w - .060 + (style === 1 ? .048 : .040) * t * t, hw = style === 1 ? lerp(.009, .0065, t) : lerp(.030, .044, t * t), d = style === 1 ? .026 : .040, c = [x, r * Math.cos(a), r * Math.sin(a)], q = o => [c[0], c[1] - Math.sin(a) * o, c[2] + Math.cos(a) * o], P = (o, dx) => { const p = q(o); p[0] += dx; return p; }; return [P(-hw * 1.15, -d), P(-hw, -.007), P(-hw * .7, style === 2 ? -.002 : 0), P(0, style === 2 ? -.014 * (1 - t) : 0), P(hw * .7, style === 2 ? -.002 : 0), P(hw, -.007), P(hw * 1.15, -d)]; }; for (let i = 0; i < st; i++) { const A = sec(i / st), B = sec((i + 1) / st); for (let j = 0; j < 6; j++) m.quad(A[j], A[j + 1], B[j + 1], B[j], MAT.RIM); } } }
  if (style === 3) { const n = hi ? 48 : 18; lathe(m, [[w - .012, .250], [w - .040, .240], [w - .050, .225], [w - .040, .205], [w - .034, .165], [w - .040, .125], [w - .022, .100], [w - .018, .085], [w - .030, .078], [w - .030, .0001]].reverse(), n, MAT.RIM); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28318, c = [w - .0325, .186 * Math.cos(a), .186 * Math.sin(a)], e = hi ? 14 : 7; for (let i = 0; i < e; i++) { const p = q => { const b = q / e * 6.28318; return [c[0], c[1] + Math.cos(b) * .019, c[2] + Math.sin(b) * .019]; }; m.quad(c, p(i + 1), p(i), c, MAT.BLACK); } } lathe(m, [[w - .030, .074], [w - .010, .070], [w - .002, .058], [w + .002, .030], [w + .003, .0001]].reverse(), hi ? 28 : 12, MAT.METAL); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28318; m.ball([w - .020, .092 * Math.cos(a), .092 * Math.sin(a)], [.008, .008, .008], MAT.METAL, 4); } }
  if (style === 4) { // wire wheel: bright rim, crossed spokes, winged centre nut
    const n = hi ? 56 : 20, c = 29; lathe(m, [[w - .002, .252], [w + .006, .246], [w - .002, .238], [w - .022, .234], [w - .040, .222], [w - .062, .216], [-.02, .214], [-.06, .205]], n, c); lathe(m, [[-.03, .216], [-.03, .0001]].reverse(), n, MAT.BLACK);
    const wire = (a, b, r) => { const t = V.norm(V.sub(b, a)), p = V.norm(V.cross(t, [1, 0, 0])), q = V.cross(t, p), k = hi ? 5 : 3; m.grid(1, k, (u, v) => { const g = v * 6.28318, o = V.add(V.mul(p, Math.cos(g) * r), V.mul(q, Math.sin(g) * r)); return V.add(u ? b : a, o); }, c, true); }, P = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)], N = hi ? 24 : 14;
    for (let k = 0; k < N; k++) { const a = k / N * 6.28318, s = k % 2 ? 1 : -1; wire(P(w - .030, .046, a), P(w - .050, .222, a + s * .34), hi ? .0030 : .0042); wire(P(.030, .058, a + .13), P(.052, .218, a + .13 - s * .30), hi ? .0030 : .0042); }
    lathe(m, [[.02, .060], [.034, .060], [.040, .052], [w - .040, .050], [w - .024, .047], [w - .016, .040], [w + .004, .034], [w + .016, .022], [w + .019, .0001]].reverse(), hi ? 28 : 12, c); for (const s of [0, Math.PI]) { const q = [[.034, -.30], [.094, -.16], [.098, .06], [.034, .34]].map(([r, e]) => [r, s + e]); for (const [x, f] of [[w + .016, 0], [w + .004, 1]]) { const v = q.map(([r, e]) => P(x - (r > .05 ? .006 : 0), r, e)); f ? m.quad(v[3], v[2], v[1], v[0], c) : m.quad(v[0], v[1], v[2], v[3], c); } for (let i = 0; i < 3; i++) { const A = P(w + .010, ...q[i]), B = P(w + .010, ...q[i + 1]), d = [.012, 0, 0]; m.quad(A, B, V.sub(B, d), V.sub(A, d), c); } } }
  const N = style ? 0 : 10;
  for (let k = 0; k < N; k++) {
    const pair = Math.floor(k / 2) * 2 * Math.PI / 5, side = k % 2 ? 1 : -1, st = hi ? 7 : 3;
    const sec = t => { // t 0 hub -> 1 rim
      const r = lerp(.045, .246, t), a = pair + side * lerp(.18, .30, t), x = w - .062 + .050 * t * t, hw = lerp(.017, .012, t) + (t > .85 ? (t - .85) * .06 : 0), d = .034;
      const c = [x, r * Math.cos(a), r * Math.sin(a)], tn = [0, -Math.sin(a), Math.cos(a)];
      const P = (o, dx) => [c[0] + dx, c[1] + tn[1] * o, c[2] + tn[2] * o];
      return [P(-hw * 1.15, -d), P(-hw, -.006), P(-hw * .62, 0), P(hw * .62, 0), P(hw, -.006), P(hw * 1.15, -d)];
    };
    for (let i = 0; i < st; i++) { const A = sec(i / st), B = sec((i + 1) / st); for (let j = 0; j < 5; j++) m.quad(A[j], A[j + 1], B[j + 1], B[j], MAT.RIM); }
  }
  lathe(m, [[w - .075, .075], [w - .052, .066], [w - .044, .05], [w - .042, .035], [w - .030, .030], [w - .026, .022], [w - .026, 0.0001]].reverse(), hi ? 32 : 12, MAT.RIM);
  return mesh([3, 3, 1], m.d, m.ix);
}
function buildBrake(hi) {
  const m = MB(), s = hi ? 48 : 16;
  lathe(m, [[.045, .20], [.045, .085], [.06, .08], [.06, .0001]], s, MAT.DISC); lathe(m, [[.02, .20], [.045, .20]], s, MAT.DISC);
  m.grid(hi ? 14 : 5, 5, (u, v) => { const a = lerp(-.55, .55, u) + Math.PI, pr = [[.005, .135], [.066, .130], [.074, .15], [.074, .195], [.064, .212], [.005, .214]][Math.round(v * 5)]; return [pr[0], pr[1] * Math.sin(a), pr[1] * Math.cos(a)]; }, MAT.CALIPER, false);
  return mesh([3, 3, 1], m.d, m.ix);
}
