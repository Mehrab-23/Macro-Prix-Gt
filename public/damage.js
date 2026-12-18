// Crash damage: permanent mesh deformation, lost parts, broken lights and glass, mechanical faults
'use strict';
const PARTS = { split: 'Front splitter lost', mirL: 'Left mirror lost', mirR: 'Right mirror lost', wing: 'Rear spoiler lost', scoop: 'Roof scoop lost', plate: '', diff: 'Diffuser lost' };
const hash3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), q = t => t * t * (3 - 2 * t), a = q(x - i), b = q(y - j), c = q(z - k), L = (w) => lerp(lerp(hash3(i, j, w), hash3(i + 1, j, w), a), lerp(hash3(i, j + 1, w), hash3(i + 1, j + 1, w), a), b); return lerp(L(k), L(k + 1), c) * 2 - 1; };
const Damage = {
  debris: [], chips: [],
  fresh() { return { hp: 1, zone: [0, 0, 0, 0], engine: 0, steer: 0, aero: 0, bent: [0, 0, 0, 0], lost: {}, light: [1, 1, 1, 1], crack: [0, 0, 0, 0], gone: 0, shat: [0, 0, 0], gz: null, lod: null, queue: [], scuffT: 0, leak: 0, cool: 1, temp: 92, wear: 0, failed: 0, tyre: [1, 1, 1, 1], tleak: [0, 0, 0, 0], box: 0, cam: 1, camT: -9, miss: 0, told: {}, pop: [0, 0, 0], hg: [0, 0, 0], sg: [0, 0, 0], rub: [[0, 0, 0, 0], [0, 0, 0, 0]], lf: [0, 0, 0, 0], soot: 0 }; }, // zones: front, rear, left, right
  clear(c) { if (c.dm && c.dm.lod) for (const l of c.dm.lod) { gl.deleteVertexArray(l.mesh.vao); gl.deleteBuffer(l.buf); } c.dm = this.fresh(); },
  lods(c) {
    const D = c.dm; if (D.lod) return D.lod; D.lod = (c.me || meshes[c.mi]).map(me => {
      const b = me.body, n = b.cpu.length / 7, dv = new Float32Array(n * 7), vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 28, o); });
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, dv, gl.DYNAMIC_DRAW); [[3, 4, 0], [4, 3, 16]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 28, o); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.eb); gl.bindVertexArray(null); if (!b.n0) b.n0 = this.normals(b, null); return { src: b, dv, n, buf, mesh: { vao, n: b.n } };
    }); return D.lod;
  },
  normals(b, dv) {
    const p = b.cpu, ix = b.idx, n = p.length / 7, N = new Float32Array(n * 3), P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = p[i * 7 + k] + (dv ? dv[i * 7 + k] : 0);
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, e = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = P[e] - P[a], uy = P[e + 1] - P[a + 1], uz = P[e + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, e, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } return N;
  },
  // crush the shell against a plane travelling inwards along (dx,dz); v is closing speed in m/s
  dent(c, x, y, z, dx, dz, v, scuff) {
    const flank = Math.abs(dx) > .75, depth = scuff ? 0 : clamp((v - 1.2) * (flank ? .026 : .020), 0, .42), r = scuff ? (flank ? 1.15 : .6) : .34 + v * .036 + (flank ? .22 : 0), ry = scuff ? .42 : .42 + v * .02;
    if (flank) z = z > 0 ? Math.min(z, 1.45) : Math.max(z, -1.4); const win = flank ? (scuff ? 1.2 : .7) : .3; // a flat wall meets the widest bodywork first
    for (const l of this.lods(c)) {
      const p = l.src.cpu, d = l.dv; let s0 = 1e9;
      for (let i = 0; i < l.n; i++) { const q = i * 7; if (p[q + 6] !== MAT.SHELL) continue; const X = p[q] + d[q] - x, Y = p[q + 1] - y, Z = p[q + 2] + d[q + 2] - z, lat = X * dz - Z * dx; if (Math.abs(lat) < win && Math.abs(Y) < .3) s0 = Math.min(s0, X * dx + Z * dz); }
      if (s0 > 1e8) continue;
      for (let i = 0; i < l.n; i++) {
        const q = i * 7, px = p[q], py = p[q + 1], pz = p[q + 2], X = px + d[q] - x, Y = py + d[q + 1] - y, Z = pz + d[q + 2] - z, lat = X * dz - Z * dx, g = lat * lat / (r * r) + Y * Y / (ry * ry); if (g > 6) continue;
        const s = X * dx + Z * dz - s0, f = Math.exp(-g), mat = p[q + 6], near = Math.exp(-Math.max(s, 0) / (scuff ? .045 : flank ? .07 + depth * .6 : .16 + depth * .6));
        if (depth > 0) {
          let k = depth * f * (s < 0 ? 1 : Math.exp(-s / (depth * 2.6 + .05))); if (mat === MAT.CANOPY) k *= .30; else if (Math.abs(pz) < .7 && py > .7) k *= .5; if (mat === MAT.BLACK) k *= .6;
          const done = Math.hypot(d[q], d[q + 2]); k *= Math.max(0, 1 - done / .50);
          const n1 = vnoise(px * 4.2 + 9, py * 5.1, pz * 4.2), n2 = 1 - Math.abs(vnoise(px * 7 + pz * 3 + 3, py * 8, pz * 8 - px * 2)) * 2.6 + .35 * (1 - Math.abs(vnoise(px * 19, py * 17 + 5, pz * 19)) * 2.6); // broad buckling and sharp creases
          const a = k * (1 + .34 * n1) + k * .11 * n2; d[q] += dx * a - dz * k * .20 * n1; d[q + 2] += dz * a + dx * k * .20 * n1; d[q + 1] += k * (.15 * n2 * (py > .55 ? 1 : .35) + .12 * n1);
        }
        d[q + 3] = Math.min(1, d[q + 3] + f * near * (scuff ? .14 + v * .005 : .34 + v * .055));
      } l.dirty = 1;
    }
  },
  lose(c, name, vel) {
    const D = c.dm; if (D.lost[name] || !(c.me || meshes[c.mi])[0].body.parts[name]) return; D.lost[name] = 1;
    this.lods(c).forEach((l, li) => { const P = l.src.parts[name], p = l.src.cpu, ct = P.c; for (let i = P.v0; i < P.v1; i++) for (let k = 0; k < 3; k++) l.dv[i * 7 + k] = ct[k] - p[i * 7 + k]; l.dirty = 1; });
    const P = (c.me || meshes[c.mi])[0].body.parts[name], w = M4.pt(Base(c), P.c), sh = Math.sin(c.h), ch = Math.cos(c.h), R = () => Math.random() - .5;
    this.debris.push({ c: { mi: c.mi, paint: c.paint, fin: c.fin, M: c.M, me: c.me, mine: c.mine, cop: c.cop, roofc: c.roofc }, P, p: w, v: [(c.u * sh + c.v * ch) * .82 + R() * 1.8 + (vel ? vel[0] * .6 : 0), .7 + Math.random() * 1.3, (c.u * ch - c.v * sh) * .82 + R() * 1.8 + (vel ? vel[1] * .6 : 0)], a: [c.h, 0, 0], w: [R() * 4, R() * 5, R() * 5], t: 0, s: c.s }); if (this.debris.length > 14) this.debris.shift();
    if (c === player && PARTS[name]) hint(PARTS[name], 2);
  },
  spray(c, x, z, n, col, nx, nz, v) { const sh = Math.sin(c.h), ch = Math.cos(c.h), vx = c.u * sh + c.v * ch, vz = c.u * ch - c.v * sh, R = () => Math.random() - .5; for (let i = 0; i < n; i++) this.chips.push({ p: [x + R() * .6, .3 + Math.random() * .5, z + R() * .6], v: [vx * (.3 + Math.random() * .6) + nx * v * .25 + R() * 5, Math.random() * 4.5, vz * (.3 + Math.random() * .6) + nz * v * .25 + R() * 5], s: .012 + Math.random() * Math.random() * .075, a: Math.random() * 6, b: Math.random() * 6, w: 6 + Math.random() * 16, col, t: 0, k: c.s }); if (this.chips.length > 260) this.chips.splice(0, this.chips.length - 260); },
  hit(c, e) { // e: world contact point, push direction on the car, closing speed
    const D = c.dm, sh = Math.sin(c.h), ch = Math.cos(c.h), qx = e.x - c.x, qz = e.z - c.z, lx = clamp(qx * ch - qz * sh, -.95, .95), lz = clamp(qx * sh + qz * ch, -2.1, 2.2); let dx = e.nx * ch - e.nz * sh, dz = e.nx * sh + e.nz * ch; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    if (e.pc || e.scuff) { const r = D.rub[lx > 0 ? 0 : 1], k = Math.abs(dx) > .5 ? (e.scuff ? .05 : .3) : 0, q = e.pc || [.30, .29, .27]; if (k) { for (let i = 0; i < 3; i++) r[i] = lerp(r[i], q[i] * 1.25 + .02, r[3] ? k : 1); r[3] = Math.min(1, r[3] + k); } } if (e.scuff) { this.dent(c, lx, .48, lz, dx, dz, e.v, true); const i = lx > 0 ? 2 : 3; D.zone[i] = Math.min(1, D.zone[i] + .006); return; }
    const hard = game.set.hard, v = hard ? e.v : e.v * .72, sev = clamp((v - 1.2) / 17, 0, 1); // standard damage: a knock counts for 72% of its speed
    if (c.van) return; if (v > 2.2) { const q = clamp((v - 2.2) / 24, 0, .5); if (!(D.hT > game.t)) { D.hT = game.t + 1.4; D.hS = 0; } const ls = Math.max(0, Math.min((c === player ? (v > 14 ? .18 : .12) : v > 8 ? .36 : .17) + (e.tube ? .2 : 0) - D.hS, (q * .62 + q * q * 1.1) * (e.car ? .62 : .85) * (e.tube ? 1.15 : c === player ? .42 : 1.75) * (e.cop ? .45 : 1))); D.hS += ls; D.hp = Math.max(0, D.hp - ls); if (D.hp <= this.DEAD && game.state === 'race') { Crew.wreck(c); return; } if (this.show(D.hp) < .5) this.tell(c, 'h5', 'Car badly damaged: at 0% you are out'); }
    if (sev <= 0) return; this.dent(c, lx, .46, lz, dx, dz, v, false);
    const F = Math.max(0, -dz), B = Math.max(0, dz), L = Math.max(0, -dx), R = Math.max(0, dx), add = (i, k) => D.zone[i] = Math.min(1, D.zone[i] + k * sev * 1.25); add(0, F); add(1, B); add(2, L); add(3, R);
    // running gear
    const eng = (c.M.front ? F : B * .9 + F * .45); D.engine = Math.min(1, D.engine + eng * sev * sev * 1.5 + eng * sev * .25);
    const wi = (lz > 0 ? 0 : 2) + (lx > 0 ? 0 : 1), wz = lz > 0 ? c.M.axF : c.M.axR, prox = Math.exp(-(((lz - wz) / 1.0) ** 2)) * (.35 + .65 * Math.abs(lx)); D.bent[wi] = Math.min(1, D.bent[wi] + prox * sev * sev * 1.8);
    if (lz > 0) D.steer = clamp(D.steer + (lx > 0 ? 1 : -1) * prox * sev * sev * .05, -.035, .035); D.aero = Math.min(1, D.aero + F * sev * .5 + B * sev * .3);
    // radiator and cooling, tyres, gearbox
    if (F > .3 && sev > .30) D.leak = Math.min(1, D.leak + F * (sev - .22) * .95); else if (L + R > .8 && sev > .45) D.leak = Math.min(1, D.leak + (sev - .4) * .5);
    if (v > 6 && prox > .35 && Math.random() < prox * sev * 1.7) D.tleak[wi] = Math.max(D.tleak[wi], .05 + Math.random() * .25 + (v > 13 ? 1.5 : 0));
    if (B > .4) D.box = Math.min(1, D.box + B * sev * sev * 1.1 + (sev > .3 ? .12 : 0));
    // the reversing camera sits in the tail: it glitches, then goes dark
    if (B > .3 && v > 3.2 && D.cam > 0) { D.cam -= clamp((v - 2.2) / 7.5, .12, 1); if (D.cam < .15) { D.cam = 0; D.camT = game.t; this.tell(c, 'cam', 'Reversing camera lost'); } }
    if (!hard) this.cap(D);
    // lamps: a knock leaves them flickering, a harder one puts them out
    if (v > 2.4 && Math.abs(dz) > .3) { const a = dz < 0 ? 0 : 2; if (lx > -.3) D.lf[a] = 1; if (lx < .3) D.lf[a + 1] = 1; }
    if (dz < -.35 && v > 4.5 && lz > 0) { if (lx > -.35 - v * .02) D.light[0] = 0; if (lx < .35 + v * .02) D.light[1] = 0; } if (dz > .35 && v > 4.5 && lz < 0) { if (lx > -.35 - v * .02) D.light[2] = 0; if (lx < .35 + v * .02) D.light[3] = 0; }
    Guts.blow(c, sev, F, B, L, R, lx, lz, v);
    const nv = [e.nx * v * .25, e.nz * v * .25]; if (F > .3 && v > 5.5 && Math.random() < sev * 2.2) this.lose(c, 'split', nv); if (B > .3 && v > 8) { this.lose(c, 'plate', nv); if (Math.random() < .6) this.lose(c, 'diff', nv); } if (B > .3 && v > 7 || v > 17) this.lose(c, 'wing', nv); if (L > .5 && v > 3.6 && lz > -.6) this.lose(c, 'mirL', nv); if (R > .5 && v > 3.6 && lz > -.6) this.lose(c, 'mirR', nv);
    const n = Math.round(e.car ? 2 + v * 1.5 : 6 + v * 3); this.spray(c, e.x, e.z, n, [.015, .015, .016], e.nx, e.nz, v); this.spray(c, e.x, e.z, n >> 1, c.paint.map(q => q * .7), e.nx, e.nz, v); if (v > 4.5) this.spray(c, e.x, e.z, n, [.45, .5, .52], e.nx, e.nz, v);
    for (let i = 0; i < (e.car ? Math.min(7, v * .7) : Math.min(40, v * 3)); i++) game.sparks.push({ p: [e.x, .25 + Math.random() * .5, e.z], v: [(c.u * sh) * .5 + e.nx * 2 + (Math.random() - .5) * 9, Math.random() * 5, (c.u * ch) * .5 + e.nz * 2 + (Math.random() - .5) * 9], a: .6 + Math.random() * .5 });
    if (D.engine > .35) this.tell(c, 'eng', 'Engine damaged');
  },
  // what the damage does over time; values feed the engine, gearbox and tyres in sim.js
  // standard damage is felt but never ends a race: every fault stops at a level you can still drive with
  cap(D) { D.engine = Math.min(D.engine, .34); D.box = Math.min(D.box, .29); D.leak = 0; D.aero = Math.min(D.aero, .4); D.steer = clamp(D.steer, -.008, .008); for (let i = 0; i < 4; i++) { D.bent[i] = Math.min(D.bent[i], .28); D.tyre[i] = Math.max(D.tyre[i], .68); if (D.tyre[i] <= .68) D.tleak[i] = 0; } },
  DEAD: .16, show(h) { return Math.max(0, (h - .16) / .84); }, // below this a car is a wreck; the driver sees it as 0%
  vmax(c) { const h = game.set.dmgm ? c.dm.hp : 1; return h > .985 ? 999 : 24 + 52 * Math.pow(h, 1.35); }, // a wrecked car cannot hold speed: about 85 km/h at the very worst
  patch(c) { const D = c.dm, was = D.engine > .05 || D.box > .05 || Math.max(...D.bent) > .05 || Math.min(...D.tyre) < .95; D.engine = D.box = D.leak = D.wear = D.steer = D.miss = 0; D.cool = 1; D.temp = Math.min(D.temp, 95); D.bent.fill(0); D.tyre.fill(1); D.tleak.fill(0); D.told = {}; return was; },
  tell(c, k, t) { if (c === player && !c.dm.told[k]) { c.dm.told[k] = 1; hint(t, 2.5); } },
  mech(c, dt) {
    const D = c.dm; if (!(D.leak || D.engine || D.box || D.tleak.some(x => x))) return;
    if (!game.set.hard) this.cap(D);
    D.cool = Math.max(0, D.cool - D.leak * dt / 70); const load = c.thr * (.35 + .65 * clamp(c.rpm / c.sp.red, 0, 1)), want = D.failed ? 60 : 92 + 85 * Math.pow(1 - D.cool, 1.4) * (.30 + .70 * load) + D.engine * 14 - Math.min(c.speed, 60) * .12 * D.cool;
    D.temp += (want - D.temp) * (1 - Math.exp(-dt * (want > D.temp ? .10 : .07)));
    if (D.leak > .05) this.tell(c, 'leak', 'Radiator leaking'); if (D.temp > 112) this.tell(c, 'hot', 'Engine overheating: ease off'); if (D.box > .3) this.tell(c, 'box', 'Gearbox damaged');
    if (D.temp > 132) D.wear += dt * (D.temp - 127) / 420 * (.3 + load); if (D.wear >= 1 && !D.failed && c === player) { D.failed = 1; D.failT = 0; hint('Engine failed', 4); Sound.thud(8); }
    D.miss = Math.max(0, D.miss - dt); if (!D.miss && D.engine > .3 && Math.random() < dt * D.engine * 2.4 * c.thr) D.miss = .04 + Math.random() * .13;
    for (let i = 0; i < 4; i++) if (D.tleak[i] && D.tyre[i] > 0) { D.tyre[i] = Math.max(0, D.tyre[i] - D.tleak[i] * dt); if (D.tyre[i] < .8) this.tell(c, 't' + i, ['Front left', 'Front right', 'Rear left', 'Rear right'][i] + (game.set.hard ? ' tyre punctured' : ' tyre losing pressure')); }
  },
  power(c) { const D = c.dm; return D.failed ? 0 : (.52 + .48 * D.hp) * (1 - .55 * D.engine) * (1 - .6 * clamp((D.temp - 112) / 26, 0, 1)) * (1 - .12 * D.box); },
  topGear(c) { return c.sp.gears.length - Math.floor(c.dm.box * 3.4); },
  step(dt) {
    if (game.set.dmg && game.set.dmgm && game.state === 'race') for (const c of cars) this.mech(c, dt);
    for (const c of cars) { const D = c.dm; if (!game.set.dmg || c.van) { D.queue.length = 0; continue; } D.scuffT -= dt; for (const e of D.queue) { if (e.scuff) { if (D.scuffT > 0) continue; D.scuffT = .18; } this.hit(c, e); } D.queue.length = 0; Guts.tick(c, dt);
      const hot = game.set.dmgm ? clamp((D.temp - 108) / 25, 0, 1) : 0; if (D.engine > .3 || hot > 0 || D.failed || D.hp < .32) { D.sm = (D.sm || 0) + dt * (4 + Math.max(D.engine, hot, D.failed, .5 - D.hp) * 20); while (D.sm > 1 && game.puffs.length < 190) { D.sm--; const f = [Math.sin(c.h), Math.cos(c.h)], z = c.M.front || D.zone[0] > D.zone[1] || hot > D.engine ? 1.7 : -1.5, o = (Math.random() - .5) * .7, dark = D.failed || D.engine > .7 && hot < .5, L = lampOf(Math.floor(c.s / LS)), lc = L ? L.c : [.7, .7, .65], k = dark ? .035 : .17; game.puffs.push({ p: [c.x + f[0] * z + f[1] * o, .85, c.z + f[1] * z - f[0] * o], v: [f[0] * c.u * .55, 1.5 + Math.random(), f[1] * c.u * .55], r: .16, g: 1.3, c: lc.map(x => x * k + .01), a: .25 + D.engine * .3, l: 1.5 }); } } }
    for (const d of this.debris) { d.t += dt; d.v[1] -= 9.8 * dt; d.p = V.add(d.p, V.mul(d.v, dt)); d.a = d.a.map((a, i) => a + d.w[i] * dt); const lw = d.low || .05; if (d.p[1] < lw) { d.p[1] = lw; if (d.v[1] < 0) d.v[1] *= -.32; const k = Math.exp(-dt * 2.6); d.v[0] *= k; d.v[2] *= k; d.w = d.w.map(w => w * Math.exp(-dt * 5)); const n = Math.round(d.a[1] / Math.PI) * Math.PI; d.a[1] += (n - d.a[1]) * Math.min(1, dt * 7); const sf = d.side ? Math.PI / 2 : 0, m = Math.round((d.a[2] - sf) / Math.PI) * Math.PI + sf; d.a[2] += (m - d.a[2]) * Math.min(1, dt * 7); } this.keepIn(d, d.s); }
    for (const q of this.chips) { q.t += dt; if (q.rest) continue; q.v[1] -= 9.8 * dt; q.p = V.add(q.p, V.mul(q.v, dt)); q.a += q.w * dt; q.b += q.w * .7 * dt; if (q.p[1] < .012) { q.p[1] = .012; q.v[1] *= -.35; const k = Math.exp(-dt * 5); q.v[0] *= k; q.v[2] *= k; q.w *= Math.exp(-dt * 6); if (Math.hypot(q.v[0], q.v[2]) < .25) { q.rest = 1; q.a = Math.PI / 2; } } }
    this.chips = this.chips.filter(q => q.t < 40);
  },
  keepIn(d, s) { const q = track.out(d.p[0], d.p[2], s); d.s = q.s; const o = Math.abs(q.d) - (WALL - .2) - Fix.room(q.s, q.d); if (o > 0 && d.p[1] < 1) { const g = Math.sign(q.d), nx = -Math.cos(q.h) * g, nz = Math.sin(q.h) * g; d.p[0] += nx * o; d.p[2] += nz * o; const vn = d.v[0] * nx + d.v[2] * nz; if (vn < 0) { d.v[0] -= 1.4 * vn * nx; d.v[2] -= 1.4 * vn * nz; } } },
  flush(dtSkip) { // recompute normals and upload, at most one car per frame
    for (const c of cars) if (c.dm.lod && c.dm.lod.some(l => l.dirty)) { for (const l of c.dm.lod) { const N = this.normals(l.src, l.dv), N0 = l.src.n0, d = l.dv; for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) d[i * 7 + 4 + k] = N[i * 3 + k] - N0[i * 3 + k]; gl.bindBuffer(gl.ARRAY_BUFFER, l.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); l.dirty = 0; } break; }
    const d = [], ix = []; let n = 0; for (const q of this.chips) { if (Cabin.inside && Math.hypot(q.p[0] - view.eye[0], q.p[1] - view.eye[1], q.p[2] - view.eye[2]) < 1.7) continue; const s = q.s, ca = Math.cos(q.a), sa = Math.sin(q.a), cb = Math.cos(q.b), sb = Math.sin(q.b), u = [cb * s, 0, sb * s], w = [-sb * sa * s * .7, ca * s * .7, cb * sa * s * .7], m = V.norm(V.cross(u, w)); for (const [a, b] of [[-1, -1], [1, -.6], [.3, 1]]) d.push(q.p[0] + u[0] * a + w[0] * b, q.p[1] + u[1] * a + w[1] * b, q.p[2] + u[2] * a + w[2] * b, ...m, ...q.col, 0, q.k, 1); ix.push(n, n + 1, n + 2); n += 3; }
    if (!this.cm) this.cm = mesh([3, 3, 4, 2], [], []); gl.bindBuffer(gl.ARRAY_BUFFER, this.cm.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); gl.bindVertexArray(this.cm.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.cm.eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.DYNAMIC_DRAW); gl.bindVertexArray(null); this.cm.n = ix.length;
  }
};
