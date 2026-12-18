// Car against car: real body outlines that crush over several hundredths of a second, with metal-on-metal friction
'use strict';
const Contact = {
  K: 1.15e6, MU: .38, N: 8,
  outline(c) { // convex outline of the body as it is now, dents included
    if (!c.hull) c.hull = Barrier.hull(c.M).flatMap(([z, x]) => [[z, x], [z, -x]]);
    const P = c.hull.map(p => [p[0], p[1]]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 1e-6) h.pop(); h.push(p); } h.pop(); return h; };
    return half(P).concat(half(P.reverse()));
  },
  world(c, L) { const s = Math.sin(c.h), k = Math.cos(c.h); return L.map(([z, x]) => [c.x + s * z + k * x, c.z + k * z - s * x]); },
  // separating axis test; n points from b to a
  sat(A, B, ca, cb) {
    let best = 1e9, n = null;
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length]; let x = q[1] - p[1], z = p[0] - q[0]; const l = Math.hypot(x, z); if (l < .02) continue; x /= l; z /= l; if ((ca[0] - cb[0]) * x + (ca[1] - cb[1]) * z < 0) { x = -x; z = -z; }
      let lo = 1e9, hi = -1e9; for (const v of A) lo = Math.min(lo, v[0] * x + v[1] * z); for (const v of B) hi = Math.max(hi, v[0] * x + v[1] * z); const o = hi - lo; if (o <= 0) return null; if (o < best) { best = o; n = [x, z, lo, hi]; }
    }
    return n && { o: best, nx: n[0], nz: n[1], lo: n[2], hi: n[3] };
  },
  points(A, B, m) { // the two ends of the touching patch, with how deep each one is
    const inn = (p, P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(c) < 1e-9) continue; if (!s) s = Math.sign(c); else if (Math.sign(c) !== s) return false; } return true; };
    const C = []; for (const p of A) if (inn(p, B)) C.push([p[0], p[1], m.hi - (p[0] * m.nx + p[1] * m.nz)]); for (const p of B) if (inn(p, A)) C.push([p[0], p[1], p[0] * m.nx + p[1] * m.nz - m.lo]);
    if (!C.length) { let a = A[0], b = B[0]; const d = p => p[0] * m.nx + p[1] * m.nz; for (const p of A) if (d(p) < d(a)) a = p; for (const p of B) if (d(p) > d(b)) b = p; return [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, m.o]]; }
    const t = p => p[0] * m.nz - p[1] * m.nx; let l = C[0], h = C[0]; for (const p of C) { if (t(p) < t(l)) l = p; if (t(p) > t(h)) h = p; } return t(h) - t(l) < .06 ? [[l[0], l[1], Math.max(l[2], h[2])]] : [l, h];
  },
  free(c, v, side) { // a rival that has been touched drives on full tyre physics until it has settled
    if (!(c instanceof Rival) || c.out || c.van || c.shop && Math.abs(c.d) > 9.6) return; const hard = clamp((v - 1) / 9, 0, 1);
    if (!c.wild_) { const d = track.wrap(c.h - (c.th ?? c.h)), u = c.u, l = (c.lv || 0) + (c.push || 0); c.u = u * Math.cos(d) + l * Math.sin(d); c.v = l * Math.cos(d) - u * Math.sin(d); c.wild_ = 1; c.wt = 0; c.loose = 0; c.hOff = c.push = 0; c.gear = Math.max(1, c.gear); c.lift_ = 0; }
    c.loose = Math.max(c.loose, .35 + hard * .9); c.lift_ = Math.max(c.lift_ || 0, hard * .7); if (side) c.away = clamp(c.d + side * 1.3, -LAT + .45, LAT - .45);
  },
  rad(c) { if (!c.hull) this.outline(c); if (c.radH !== c.hull) { c.radH = c.hull; c.rad_ = Math.max(...c.hull.map(p => Math.hypot(p[0], p[1]))); } return c.rad_; },
  pre(list) { // when a car turns ghost, remember the cars it is tangled with now: it may pass through those alone
    for (const c of list) { const on = c.ghost > game.t; if (on && !c.gOn) c.gpal = new Set(list.filter(o => o !== c && !o.gone && Math.hypot(o.x - c.x, o.z - c.z) < 6.5)); if (!on) c.gpal = null; c.gOn = on; }
  },
  pair(a, b, dt) { // a lorry does not give way
    if (a.rig || b.rig || a.leap && a !== player || b.leap && b !== player || a.gone || b.gone || a.van && b.van || Math.abs((a.y || 0) - (b.y || 0)) > 1.25) return 0; const K = [a, b].filter(c => c.van || c.shop && Math.abs(c.d) > 9.6 || c.out && c !== player).map(c => [c, c.x, c.z, c.h, c.u]), v = this.pair_(a, b, dt); for (const [c, x, z, h, u] of K) { if (c.van) { c.x = x; c.z = z; c.h = h; c.u = u; c.v = c.r = 0; c.dm.queue.length = 0; } c.wild_ = 0; } return v;
  },
  pair_(a, b, dt) {
    const dx = a.x - b.x, dz = a.z - b.z, M = a.touch || (a.touch = new Map()), rr = this.rad(a) + this.rad(b) + .3; let S = M.get(b); if (dx * dx + dz * dz > Math.max(a.tube || b.tube ? 112 : a.van || b.van ? 95 : 25, rr * rr)) { if (S) M.delete(b); return 0; } // long cars can touch corner to corner from further apart
    const La = this.outline(a), Lb = this.outline(b); let m = this.sat(this.world(a, La), this.world(b, Lb), [a.x, a.z], [b.x, b.z]); if (!m) { if (S && (S.off += dt) > .25) M.delete(b); return 0; }
    for (const [c, o] of [[a, b], [b, a]]) if (c.ghost > game.t && (!c.gpal || c.gpal.has(o))) { c.ghost = Math.max(c.ghost, game.t + .1); return 0; } // just put back on the road: passes only through the cars it was tangled with, everything else it hits
    const ra0 = a instanceof Rival && !a.wild_, rb0 = b instanceof Rival && !b.wild_, sd = q => Math.sign(m.nx * Math.cos(q.th ?? q.h) - m.nz * Math.sin(q.th ?? q.h)); this.free(a, 0, sd(a)); this.free(b, 0, -sd(b));
    if (!S) { S = { v: 0, off: 0, t: 0 }; M.set(b, S); } S.off = 0; S.t += dt;
    // run this frame again in small steps so the crush has a real duration
    const ma = a.sp.m, mb = b.sp.m, Ia = a.sp.Iz, Ib = b.sp.Iz, V = [a, b].map(c => { const s = Math.sin(c.h), k = Math.cos(c.h); return { x: c.u * s + c.v * k, z: c.u * k - c.v * s, r: c.r }; }), [A, B] = V, A0 = { ...A }, B0 = { ...B }, h = dt / this.N, mv = (c, v, q) => { c.x += v.x * q; c.z += v.z * q; c.h += v.r * q; };
    mv(a, A, -dt); mv(b, B, -dt); let hit = 0, px = 0, pz = 0, pw = 0, slide = 0, Fm = 0, hx = m.nx, hz = m.nz;
    for (let k = 0; k < this.N; k++) {
      mv(a, A, h); mv(b, B, h); const Wa = this.world(a, La), Wb = this.world(b, Lb), q = this.sat(Wa, Wb, [a.x, a.z], [b.x, b.z]); if (!q) continue; const C = this.points(Wa, Wb, q), tx = q.nz, tz = -q.nx;
      for (const c of C) {
        const ax = c[0] - a.x, az = c[1] - a.z, bx = c[0] - b.x, bz = c[1] - b.z, rx = A.x + A.r * az - B.x - B.r * bz, rz = A.z - A.r * ax - B.z + B.r * bx, vn = rx * q.nx + rz * q.nz, vt = rx * tx + rz * tz, e = clamp(c[2], 0, .45); if (-vn > hit) { hit = -vn; hx = q.nx; hz = q.nz; }
        const can = az * q.nx - ax * q.nz, cbn = bz * q.nx - bx * q.nz, cat = az * tx - ax * tz, cbt = bz * tx - bx * tz, me = 1 / (1 / ma + 1 / mb + can * can / Ia + cbn * cbn / Ib), mt = 1 / (1 / ma + 1 / mb + cat * cat / Ia + cbt * cbt / Ib);
        // bodywork loads up stiffly and springs back very little: that is what crushed metal does
        let Fn = this.K / C.length * e * (1 + e * 2); Fn = vn < 0 ? Fn - vn * 15000 / C.length : Fn * (S.v > 3 ? .035 : .14) * clamp(1 - vn / 1.6, 0, 1); Fn = clamp(Fn, 0, 9e5); const Jn = Math.min(Fn * h, me * (Math.max(0, -vn) + 1.2)), Jt = clamp(-vt * mt * .6, -this.MU * Jn, this.MU * Jn), jx = q.nx * Jn + tx * Jt, jz = q.nz * Jn + tz * Jt;
        A.x += jx / ma; A.z += jz / ma; A.r += (az * jx - ax * jz) / Ia; B.x -= jx / mb; B.z -= jz / mb; B.r -= (bz * jx - bx * jz) / Ib; const w = Jn + 1e-3; px += c[0] * w; pz += c[1] * w; pw += w; Fm += Jn; if (Math.abs(vt) > Math.abs(slide)) slide = vt;
      }
    }
    const put = (c, v, v0) => { const s = Math.sin(c.h), k = Math.cos(c.h), dX = v.x - v0.x, dZ = v.z - v0.z, du = dX * s + dZ * k, dv = dX * k - dZ * s; c.u = v.x * s + v.z * k; c.v = v.x * k - v.z * s; c.r = clamp(v.r, -4.5, 4.5); c.vr = clamp(c.vr - dv * .22, -1.3, 1.3); c.vp = clamp(c.vp - du * .11, -.8, .8); }; put(a, A, A0); put(b, B, B0); // bodies rock on their springs
    if (!pw) return 0; px /= pw; pz /= pw; const bots = a !== player && b !== player && !a.van && !b.van && !(a instanceof NetCar) && !(b instanceof NetCar), fresh = hit > (bots ? .9 : 1.2) && hit > S.v * .5 + (bots ? .9 : 1.2), v = hit, vd = bots ? v * 1.45 + .8 : v; let out = 0; // rivals racing each other trade real damage, not just paint
   
    this.free(a, v, sd(a)); this.free(b, v, -sd(b));
    if (fresh) { Cops.blame(a, b, v, -(A0.x * hx + A0.z * hz), B0.x * hx + B0.z * hz);
      if (v > 1.6) for (const [c, o] of [[a, b], [b, a]]) if (c instanceof Rival && Math.random() < .25 + .75 * (c.aggr ?? .5)) c.grudge = { o, t: 14 }; // remembers who did it
      out = v; S.v = Math.max(S.v, v); const dm = (c, nx, nz) => { c.dm.queue.push({ x: px, z: pz, nx, nz, v: vd * .78, car: 1, pc: (c === a ? b : a).paint, tube: (c === a ? b : a).tube, cop: (c === a ? b : a).cop }); const s = Math.sin(c.h), k = Math.cos(c.h), ox = px - c.x, oz = pz - c.z; Barrier.crush(c, { nx, nz, a: ox * s + oz * k, b: ox * k - oz * s }, vd * .7); }; dm(a, hx, hz); dm(b, -hx, -hz);
      if (v > 9) { Roll.maybe(a, hx, hz, v * .85); Roll.maybe(b, -hx, -hz, v * .85); }
    } else { S.v = Math.max(hit, S.v - dt * 14); if (Math.abs(slide) > 1.5) for (const [c, g] of [[a, 1], [b, -1]]) c.dm.queue.push({ x: px, z: pz, nx: hx * g, nz: hz * g, v: Math.min(Math.abs(slide) * (bots ? 1.5 : 1), 18), scuff: 1, pc: (c === a ? b : a).paint }); }
    // grinding: a thin stream of sparks and paint dust only where panels are truly sliding under load
    const load = Fm / dt, sl = Math.abs(slide); if (sl > 2 && load > 1500) { S.g = (S.g || 0) + dt * Math.min(sl, 20) * 1.1; S.k = (S.k || 0) + dt * clamp((sl - 5) * 2.2, 0, 30) * clamp(load / 12000, .1, 1); const tx = hz * Math.sign(slide), tz = -hx * Math.sign(slide), R = () => Math.random() - .5, cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2; while (S.k > 1) { S.k--; game.sparks.push({ p: [px + R() * .3, .45 + R() * .3, pz + R() * .3], v: [cx * .8 + tx * sl * .3 * Math.random() + R() * 1.5, Math.random() * 1.2, cz * .8 + tz * sl * .3 * Math.random() + R() * 1.5], a: .3 + Math.random() * .35 }); } while (S.g > 1) { S.g--; if (game.puffs.length < 170) game.puffs.push({ p: [px, .5, pz], v: [cx * .6 + R(), .4 + Math.random() * .4, cz * .6 + R()], r: .08, g: .7, c: [.05, .05, .052], a: .14, l: .55 }); } }
    for (const c of [a, b]) if (sl > 2 && load > 1500) { c.scrape = Math.max(c.scrape || 0, sl); c.hp = [px, pz]; }
    if (a === player || b === player) { if (out > 2.5) Sound.crunch(out); if (sl > 3) game.shake = Math.max(game.shake, Math.min(.16, sl * .008)); }
    return out;
  }
};
