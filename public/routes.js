// Forks: a second road leaves the lap and joins it again further on. Both share one long coordinate, so
// physics, rivals, barriers, lighting and the map treat a branch exactly like the main road.
'use strict';
const Routes = {
  G: 160,
  add(T, loc) {
    const n = T.n, ds = T.ds, G = this.G, len = T.len, X = T.X, Z = T.Z, H = T.H, K = T.K, F = [], wrap = T.wrap, base = T.near, nearAll = base;
    const ix = i => { if (i >= 0 && i < n) return i; if (i >= n + G / 2) for (const f of F) { if (i < f.i0 - G / 2) break; if (i < f.i0) return ((f.ia - f.i0 + i) % n + n) % n; if (i < f.i1) return i; if (i < f.i1 + G / 2) return (f.ib + i - f.i1) % n; } return (i % n + n) % n; };
    const mod = s => { if (s >= 0 && s < len) return s; if (s >= len + G / 2 * ds) for (const f of F) { if (s < f.S - G / 2 * ds) break; if (s < f.S) return ((f.sa - f.S + s) % len + len) % len; if (s < f.E) return s; if (s < f.E + G / 2 * ds) return (f.sb + s - f.E) % len; } return ((s % len) + len) % len; };
    const at = s => { s = mod(s) / ds; const a = Math.floor(s), i = ix(a), j = ix(a + 1), t = s - a; return { x: lerp(X[i], X[j], t), z: lerp(Z[i], Z[j], t), h: H[i] + wrap(H[j] - H[i]) * t, k: lerp(K[i], K[j], t) }; };
    const pos = (s, d) => { const a = at(s); return [a.x + Math.cos(a.h) * d, a.z - Math.sin(a.h) * d, a.h]; };
    const near = (x, z, hint) => {
      let bi = 0, bd = 1e9; const go = i => { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } };
      if (hint === undefined) for (const [a, b] of T.ir) for (let i = a; i < b; i++) go(i); else { const h = Math.round(mod(hint) / ds); for (let k = -14; k <= 14; k++) go(ix(h + k)); }
      const dx = x - X[bi], dz = z - Z[bi], sh = Math.sin(H[bi]), ch = Math.cos(H[bi]); return { s: mod(bi * ds + dx * sh + dz * ch), d: dx * ch - dz * sh, h: H[bi], i: bi };
    };
    Object.assign(T, { forks: F, ix, mod, at, pos, near, ir: [[0, n]], roads: [[0, len]], nT: n, tl: len, pr: s => { if (s < len) return s; for (const f of F) if (s >= f.S && s < f.E) { const p = f.sa + (s - f.S) / (f.E - f.S) * (f.sb - f.sa + (f.sb < f.sa ? len : 0)); return p >= len ? p - len : p; } return s; }, br: s => { if (s < len) return 0; for (let i = 0; i < F.length; i++) if (s >= F[i].S && s < F[i].E) return i + 1; return 0; } });
    for (const A of loc.alts || []) this.branch(T, loc, A);
    // the matching place on the other road while the two still touch
    T.other = s => { for (const f of F) { if (s < len) { if (s > f.sa - 8 && s < f.sa + 250) return f.S + Math.max(0, s - f.sa); if (s < f.sb + 8 && s > f.sb - 250) return f.E - .05 - Math.max(0, f.sb - s); } else if (s >= f.S && s < f.E) { if (s < f.S + 250) return f.sa + s - f.S; if (s > f.E - 250) return f.sb - (f.E - s); return null; } } return null; };
    // nearest road under a point, for barriers, cameras and loose parts
    T.out = (x, z, hint) => { const q = near(x, z, hint); if (Math.abs(q.d) > WALL - 1.7 && F.length) { const o = T.other(mod(hint)); if (o !== null) { const p = near(x, z, o); if (Math.abs(p.d) < Math.abs(q.d)) return p; } } return q; };
    // is a spot beside the road clear of the other road?
    T.cl = (s, d, r = 0) => { const o = T.other(mod(s)); if (o === null) return true; const p = pos(s, d), q = near(p[0], p[1], o); return Math.abs(q.d) > WALL + r + (mod(s) >= len ? .5 : 0); };
    T.mouth = s => F.length && T.other(mod(s)) !== null && !(T.cl(s, WALL + .2) && T.cl(s, -WALL - .2));
    T.rel = (o, me) => { if (T.br(o.s) === T.br(me.s)) return o.d; const z = T.other(me.s); if (z === null || T.other(o.s) === null) return null; const q = near(o.x, o.z, me.s); return Math.abs(q.d) < WALL ? q.d : null; };
    return T;
  },
  branch(T, loc, A) {
    const { X, Z, H, K, n, ds, forks, wrap } = T, m0 = T.near(...geoXZ(loc, ...A.from)), m1 = T.near(...geoXZ(loc, ...A.to)), ia = Math.round(m0.s / ds) % n, ib = Math.round(m1.s / ds) % n, P = [[X[ia], Z[ia]]];
    const C = A.via.map(v => [...geoXZ(loc, v[0], v[1]), v[2]]), all = [[X[ia], Z[ia]], ...C, [X[ib], Z[ib]]];
    if (A.soft) for (const e of [1, 0]) { // run straight on along the main road first, then turn off in a round bend
      const i = e ? ib : ia, g = e ? -1 : 1, h = H[i], q = e ? all[all.length - 2] : all[1]; let L = 30; const R = 62; for (let k = 0; k < 12; k++) { const x = X[i] + Math.sin(h) * g * L, z = Z[i] + Math.cos(h) * g * L, an = Math.abs(wrap(Math.atan2((q[0] - x) * g, (q[1] - z) * g) - h)); L = lerp(L, 10 + R * Math.tan(Math.min(an, 2.1) / 2), .6); }
      const c = [X[i] + Math.sin(h) * g * L, Z[i] + Math.cos(h) * g * L, R]; e ? all.splice(all.length - 1, 0, c) : all.splice(1, 0, c); }
    for (let i = 1; i < all.length - 1; i++) { // straight streets joined by round corners
      const a = all[i - 1], b = all[i], c = all[i + 1]; let u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]]; const lu = Math.hypot(...u), lw = Math.hypot(...w); u = u.map(x => x / lu); w = w.map(x => x / lw); const th = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1)); if (th > 3.1) { P.push([b[0], b[1]]); continue; }
      const t = b[2] / Math.tan(th / 2), bx = u[0] + w[0], bz = u[1] + w[1], lb = Math.hypot(bx, bz), dc = b[2] / Math.sin(th / 2), o = [b[0] + bx / lb * dc, b[1] + bz / lb * dc], a0 = Math.atan2(b[1] + u[1] * t - o[1], b[0] + u[0] * t - o[0]), da = wrap(Math.atan2(b[1] + w[1] * t - o[1], b[0] + w[0] * t - o[0]) - a0); for (let k = 0; k <= 14; k++) P.push([o[0] + b[2] * Math.cos(a0 + da * k / 14), o[1] + b[2] * Math.sin(a0 + da * k / 14)]);
    }
    P.push([X[ib], Z[ib]]); const res = (p, step) => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const tot = L[L.length - 1], m = Math.round(tot / step), o = []; let j = 0; for (let i = 0; i <= m; i++) { const s = i * tot / m; while (j < p.length - 2 && L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j] || 1); o.push([lerp(p[j][0], p[j + 1][0], t), lerp(p[j][1], p[j + 1][1], t)]); } return o; };
    // leave and join along the main road itself, then smooth
    const on = (i, t) => { const a = T.at((i + t) * ds); return [a.x, a.z]; }; let r = res(P, 1); for (let i = 0; i < 6; i++) { const a = T.at(ia * ds), b = T.at(ib * ds); r[i] = [a.x + Math.sin(a.h) * i, a.z + Math.cos(a.h) * i]; r[r.length - 1 - i] = [b.x - Math.sin(b.h) * i, b.z - Math.cos(b.h) * i]; } for (let it = 0; it < 120; it++) r = r.map((p, i) => i < 5 || i > r.length - 6 ? p : [p[0] * .5 + (r[i - 1][0] + r[i + 1][0]) * .25, p[1] * .5 + (r[i - 1][1] + r[i + 1][1]) * .25]);
    for (let go = 0; go < 400; go++) { let hit = 0; const L = 5, N = r.length, w = new Uint8Array(N); for (let i = 0; i < N; i++) { const g = j => j < 0 ? on(ia, j / ds) : j >= N ? on(ib, (j - N + 1) / ds) : r[j], a = g(i - L), b = g(i + L), p = r[i], u = Math.hypot(p[0] - a[0], p[1] - a[1]), v = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.hypot(b[0] - a[0], b[1] - a[1]); if (2 * Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / (u * v * q + 1e-6) > 1 / 44) { hit = 1; for (let j = -40; j <= 40; j++) if (i + j > 5 && i + j < N - 6) w[i + j] = 1; } } if (!hit) break; for (let it = 0; it < 25; it++) r = r.map((p, i) => w[i] ? [p[0] * .5 + (r[i - 1][0] + r[i + 1][0]) * .25, p[1] * .5 + (r[i - 1][1] + r[i + 1][1]) * .25] : p); }
    r = res(r, ds); const m = r.length - 1, i0 = T.nT + this.G, i1 = i0 + m; for (let i = T.nT; i < i0; i++) { X[i] = X[i % n]; Z[i] = Z[i % n]; H[i] = H[i % n]; K[i] = 0; }
    for (let i = 0; i < m; i++) { X[i0 + i] = r[i][0]; Z[i0 + i] = r[i][1]; } const f = { ia, ib, i0, i1, sa: ia * ds, sb: ib * ds, S: i0 * ds, E: i1 * ds, name: A.name, main: A.main, srf: A.srf || 0, hint: A.hint }; forks.push(f); T.nT = i1; T.tl = i1 * ds; T.ir.push([i0, i1]); T.roads.push([f.S, f.E]);
    for (let i = i0; i < i1; i++) { const a = T.ix(i - 1), b = T.ix(i + 1); H[i] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); } for (let i = i0; i < i1; i++) K[i] = wrap(H[T.ix(i + 1)] - H[T.ix(i - 1)]) / (2 * ds);
    { const far = (from, dir, hint) => { for (let t = 20; t < 240; t += 4) { const q = T.pos(from + dir * t, 0), z = T.near(q[0], q[1], hint + dir * t * .95); if (Math.abs(z.d) > 7) return Math.sign(z.d); } return 1; }; f.side = far(f.S, 1, f.sa); f.end = far(f.E, -1, f.sb); }
    // racing line through the branch, tied to the main line at both ends
    const grow = a => { const o = new Float64Array(i1 + this.G); o.set(a); return o; }; T.line = grow(T.line); T.vt = grow(T.vt); T.lk = grow(T.lk); const st = 3, N = Math.ceil(m / st), e = 30, off = new Float64Array(N + 2 * e + 1), I = q => T.ix(i0 + (q - e) * st), lim = HW - 2.4; for (let q = 0; q < off.length; q++) off[q] = (q - e) * st <= 0 || (q - e) * st >= m ? T.line[I(q)] : 0;
    const px = q => X[I(q)] + Math.cos(H[I(q)]) * off[q], pz = q => Z[I(q)] - Math.sin(H[I(q)]) * off[q]; for (let it = 0; it < 1500; it++) for (let q = e + 1; (q - e) * st < m; q++) { const i = I(q), tx = (4 * (px(q - 1) + px(q + 1)) - px(q - 2) - px(q + 2)) / 6, tz = (4 * (pz(q - 1) + pz(q + 1)) - pz(q - 2) - pz(q + 2)) / 6; off[q] = clamp(lerp(off[q], (tx - X[i]) * Math.cos(H[i]) - (tz - Z[i]) * Math.sin(H[i]), .9), -lim, lim); }
    for (let i = 0; i < m; i++) { const q = i / st + e, a = Math.floor(q); T.line[i0 + i] = lerp(off[a], off[a + 1], q - a); } const lp = i => { i = T.ix(i); return [X[i] + Math.cos(H[i]) * T.line[i], Z[i] - Math.sin(H[i]) * T.line[i]]; };
    for (let i = i0; i < i1; i++) { const a = lp(i - 4), b = lp(i), c = lp(i + 4); T.lk[i] = wrap(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])) / (4 * ds); }
  },
  // rivals decide before each fork; they mix the routes and keep to the correct side on the way in
  choose(c) { const T = track; if (c.van) return null; for (const f of T.forks) { const g = f.sa - c.s; if (g > 0 && g < 230) { if (c.cop) { c.route = Cops.route(c, f, g); return [f, g]; } if (c.rf !== f || c.rp !== Math.round(c.prog / T.len)) { c.rf = f; c.rp = Math.round(c.prog / T.len); const on = game.rivals.filter(r => r !== c && r.route === f).length; c.route = Math.random() < .52 - on * .11 ? f : null; } return [f, g]; } } return null; },
  shown: 0,
  wedged: 0,
  tell() { const T = track, p = player; Beach.hint(p); this.wedged = Math.abs(T.out(p.x, p.z, p.s).d) > WALL - .5 && p.speed < 3 && !Fix.at(p.s, p.d) && !Beach.on(p) || splitAt(p.s) && Math.abs(p.d) < 1.9 && p.speed < 1.5 ? this.wedged + 1 : 0; if (this.wedged > 70) { this.wedged = 0; respot(); } for (const f of T.forks) { const g = f.sa - p.s; if (g > 60 && g < 190 && p.u > 8 && this.shown !== f) { this.shown = f; hint(f.hint, 3); } if (g > 400 && this.shown === f) this.shown = 0; } if (T.br(p.s)) this.shown = 0; },
  // splitter islands: crash barrels and arrow boards between the two roads
  islands(T, k) {
    for (const f of T.forks) for (const [s0, dir, g] of [[f.sa, 1, f.side], [f.sb, -1, f.end]]) { let t = 4; while (t < 240 && T.cl(s0 + dir * t, g * (WALL + .2))) t++; while (t < 240 && !T.cl(s0 + dir * t, g * (WALL + .5), .3)) t += 1; const mid = e => { const q = s0 + dir * (t + e), v = T.pos(q, g * (WALL + .45)), o = T.other(q); if (o === null) return null; const z = T.near(v[0], v[1], o), w = T.pos(z.s, Math.sign(z.d) * (WALL + .45)); return [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2, Math.hypot(v[0] - w[0], v[1] - w[1]) * (Math.abs(z.d) > WALL + .45 ? 1 : -1)]; };
      let e = 0; while (e < 30 && !((mid(e) || [0, 0, 0])[2] > .9)) e += .5; let last = 0; for (let n = 0; n < 5; n++) { const m = mid(e + n * 1.15); if (!m) break; for (const x of m[2] > 2.2 ? [-.5, .5] : [0]) { const h = T.at(s0 + dir * (t + e)).h; Build.cyl(k, [m[0] + Math.cos(h) * x, 0, m[1] - Math.sin(h) * x], .33, .95, [.62, .44, .02], 10, 0, [.02, .02, .02]); } last = e + n * 1.15; }
      while (last < 60 && !((mid(last) || [0, 0, 9])[2] > 3.4)) last += .5; const c = mid(last + .8), b0 = mid(last - 1.5); if (!c || !b0) continue; const yw = Math.atan2(c[0] - b0[0], c[1] - b0[1]), P = (b, x, y) => [c[0] + Math.sin(yw) * b + Math.cos(yw) * x, y, c[1] + Math.cos(yw) * b - Math.sin(yw) * x];
      k.box(P(0, 0, 1.75), [1.15, .85, .06], yw, [.02, .02, .02], 0); if (dir > 0) for (const q of [-1, 1]) for (const h of [.35, -.35]) for (const z of [-1, 1]) k.beam(P(-.1, q * .83, 1.75 + h), P(-.1, q * .43, 1.75 + h + z * .26), .05, [.62, .44, .02], 0); for (const x of [-.9, .9]) k.beam(P(.05, x, 0), P(.05, x, 1.75), .05, [.2, .2, .2], 0); if (dir < 0) for (let i = 0; i < 5; i++) k.box(P(-.1, -.92 + i * .46, 1.75), [.10, .8, .03], yw, [.62, .44, .02], 0); }
  }
};
const Build = {
  cyl(k, c, r, h, col, N = 12, kd = 0, band) { const p = (i, y, q) => [c[0] + Math.cos(i / N * 6.28318) * q, c[1] + y, c[2] + Math.sin(i / N * 6.28318) * q], L = band ? [[0, .3, col], [.3, .5, band], [.5, .8, col], [.8, 1, band]] : [[0, 1, col]]; for (let i = 0; i < N; i++) { const sh = .8 + .25 * Math.cos(i / N * 6.28318 + .7); for (const [a, b, q] of L) k.panel(p(i + 1, a * h, r), p(i, a * h, r), p(i, b * h, r), p(i + 1, b * h, r), 0, kd ? V.mul(q, sh) : q, kd); k.tri(p(i, h, r), p(i + 1, h, r), [c[0], c[1] + h, c[2]], band || col, kd); } }
};
