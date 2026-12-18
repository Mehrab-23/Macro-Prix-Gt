// Pop-up headlights: square lamps under painted lids, hinged at the back. They rise at night, in tunnels, or by hand with L.
'use strict';
const Pods = {
  S: { 2: { X: .625, W: .152, Z0: 1.74, Z1: 2.02, H: .155, A: .50 }  },
  init() { for (const i in this.S) this.fit(+i, this.S[i]); },
  fit(mi, o) { const M = MODELS[mi], cg = shellCage(M), pt = []; M.pods = mi; for (let i = 0; i <= 150; i++) for (let j = 0; j <= 120; j++) { const p = bsurf(cg, i / 150, j / 120, true); if (p[0] > .3 && p[0] < .95 && p[1] > .42 && p[2] > 1.5) pt.push(p); }
    const top = (x, z) => Math.max(...pt.map(p => [(p[0] - x) ** 2 + (p[2] - z) ** 2, p[1]]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1])), { X, W, Z0, Z1 } = o; o.c = [[top(X - W, Z0), top(X + W, Z0)], [top(X - W, Z1), top(X + W, Z1)]]; const f = Math.min(o.c[1][0], o.c[1][1]); o.c[1] = [f, f]; o.hy = Math.min(...o.c[0]) - .012; o.fy = f + (Z1 - Z0) * Math.sin(o.A) - o.H * .5 - .016; },
  build(g) { const { X, W, Z0, Z1, H, c } = g, k = Math.tan(g.A), y = (u, v) => lerp(lerp(c[0][0], c[0][1], u), c[1][0], v) - .016 + .010 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), m = MB();
    for (const s of [1, -1]) { const P = (u, v, d = 0) => [s * lerp(X - W, X + W, u), y(u, v) - d, lerp(Z0, Z1, v) - d * k * v], f = s < 0; m.grid(10, 10, (a, b) => P(b, a), MAT.PAINT, !f); for (const u of [0, 1]) m.grid(1, 8, (a, b) => P(u, b, a * H), MAT.PAINT, (u === 0) === f); m.grid(1, 10, (a, b) => P(b, 1, a * H), MAT.BLACK, !f);
      const fr = (o, e, t) => { const q = [[o, o], [1 - o, o], [1 - o, 1 - o], [o, 1 - o]].map(([a, b]) => { const p = P(a, 1, b * H); return [p[0], p[1], p[2] + e]; }); return q; }, q = fr(.07, .005), i = m.d.length / 7; q.forEach((p, n) => m.v(p, [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]][n], 25)); m.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
      const b = P(.5, 1, H); m.box([b[0], b[1] + .006, b[2] + .010], [W * .98, .006, .014], MAT.BLACK); const t = P(.5, 1, 0); m.box([t[0], t[1] - .002, t[2] + .004], [W, .005, .010], MAT.PAINT); }
    g.mesh = mesh([3, 3, 1], m.d, m.ix); },
  want(c) { if (c.off || c.out) return c.out ? c.lid : 0; return c.lidM ?? (game.state === 'garage' || !Sky.day || inTun(c.s) ? 1 : 0); },
  tick(c) { if (!c.M.pods) return; const w = this.want(c), t = game.t; if (c.lid === undefined || t < c.lidT) c.lid = game.state === 'garage' ? 0 : w; else { const d = Math.min(t - c.lidT, .1) * 1.6; c.lid += clamp(w - c.lid, -d, d); } c.lidT = t; },
  on(c) { return c.M.pods ? (c.lid > .7 ? 1 : 0) : 1; },
  draw(c) { const g = this.S[c.M.pods]; if (!g.mesh) this.build(g); const k = c.lid || 0, a = g.A * k * k * (3 - 2 * k), h = [0, g.hy, g.Z0]; U.f('uHeadOn', c.off ? 0 : clamp((k - .55) * 3, 0, 1)); U.m4('uM', M4.mul(c.mx.body, M4.mul(M4.trs(h, 0, -a), M4.trs([0, -h[1], -h[2]], 0)))); U.f('uScale', 1); U.v2('uGZ', 0, 0); draw(g.mesh); U.f('uHeadOn', c.off ? 0 : 1); U.m4('uM', c.mx.body); }, // back to the body: the engine bay and cabin drawn next must not tilt with the lamp lids
  toggle() { const c = player; if (!c || !c.M.pods || c.out) return; c.lidM = this.want(c) ? 0 : 1; if (game.state === 'garage') Shop.redraw(); }
};
Pods.init();
