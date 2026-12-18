// Vehicle dynamics: four tyres with combined slip, load transfer, aero, engine and gearbox
'use strict';
const G9 = 9.81;
const SPECS = [
  { m: 1420, Iz: 1950, a: 1.50, b: 1.16, h: .44, tw: 1.65, tq: 520, red: 8600, gears: [3.10, 2.18, 1.67, 1.34, 1.11, .93, .79], fd: 3.9, cd: .42, cl: .45, mu: 1.17, bias: .60, pw: 0 },
  { m: 1610, Iz: 2650, a: 1.41, b: 1.35, h: .47, tw: 1.64, tq: 530, red: 7400, gears: [3.05, 2.10, 1.58, 1.26, 1.04, .86, .70], fd: 3.6, cd: .42, cl: .20, mu: 1.12, bias: .63, pw: 1 },
  { m: 1390, Iz: 1900, a: 1.49, b: 1.17, h: .42, tw: 1.69, tq: 415, red: 9000, gears: [3.20, 2.30, 1.79, 1.45, 1.20, 1.02, .87], fd: 4.1, cd: .50, cl: 1.0, mu: 1.23, bias: .60, pw: 2 }
];
class Car {
  constructor(i, o) { this.dm = Damage.fresh(); this.mi = i; this.M = MODELS[i]; this.sp = SPECS[i]; Object.assign(this, { x: 0, z: 0, h: 0, u: 0, v: 0, r: 0, w: [0, 0, 0, 0], ang: [0, 0, 0, 0], steer: 0, gear: 1, rpm: 1000, shift: 0, thr: 0, brk: 0, roll: 0, pitch: 0, vr: 0, vp: 0, ax: 0, ay: 0, slip: [0, 0, 0, 0], s: 0, d: 0, lap: 0, prog: 0, hit: 0, scrape: 0, lift: [0, 0, 0, 0], kick: 0, rumble: 0, paint: [.5, 0, 0], fin: [.8, .3], cal: [.6, .02, .02], rim: 0 }, o); }
  place(s, d) { this.leap = this.pose = null; const p = track.pos(s, d); this.x = p[0]; this.z = p[1]; this.h = p[2]; this.s = track.mod(s); this.d = d; this.u = this.v = this.r = 0; this.w.fill(0); this.gear = 1; this.ax = this.ay = 0; this.tum = null; this.sync = 0; Stunt.clear(this); this.lift.fill(0); this.kick = 0; return this; }
  get speed() { return Math.hypot(this.u, this.v); }
  torque(rpm) { const t = rpm / this.sp.red; const e = clamp((t - .78) / .22, 0, 1); return this.sp.tq * clamp(.45 + 1.55 * t - 1.0 * t * t * 1.02, 0, 1.05) * (1 - .34 * e * e) * (rpm > this.sp.red ? 0 : 1); }
  // inp: thr, brk, steer (road wheel angle), hand; set: abs, tc, sc, auto
  step(dt, inp, set) {
    if (this.tum) return Roll.step(this, dt); if (this.air) return Stunt.fly(this, dt, inp);
    const D = this.dm, mech = game.set.dmgm, Bn = mech ? D.bent : [0, 0, 0, 0], pwr = mech ? Damage.power(this) * (D.miss > 0 ? 0 : 1) : 1, TP = mech ? D.tyre : [1, 1, 1, 1], topG = mech ? Damage.topGear(this) : this.sp.gears.length, cl_ = mech ? 1 - .35 * D.aero - (D.lost.wing ? .35 : 0) - (D.lost.split ? .12 : 0) : 1, cd_ = mech ? 1 + .35 * D.aero : 1; if (mech && D.steer) inp = Object.assign({}, inp, { steer: inp.steer + D.steer * clamp(this.u / 8, 0, 1) });
    const VM_ = Damage.vmax(this), p = this.sp, N = 10, h = dt / N, r0 = this.M.rF, r1 = this.M.rR, R = [r0, r0, r1, r1], L = p.a + p.b;
    const dr = inp.drift || 0; let thr = inp.thr, brk = inp.brk * (1 - dr * .96);
    if (set.auto) { // automatic gearbox, with reverse on held brake
      if (this.gear >= 1 && this.u < 1 && inp.brk > .3 && inp.thr < .1 && !dr) { if ((this.revT = (this.revT || 0) + dt) > .35) this.gear = -1; } else if (this.gear >= 1) this.revT = 0;
      if (this.gear === -1) { thr = inp.brk; brk = inp.thr; if (inp.thr > .2 && this.u > -1) { this.gear = 1; } }
      else if (this.shift <= 0) {
        const wr = Math.max(this.u, 0) / r1, at = g => wr * p.gears[g - 1] * p.fd * 9.549;
        if (this.gear > topG) this.change(-1); else if (this.gear < topG && this.rpm > Gears.best(this)[this.gear] * .985 && at(this.gear) > p.red * .84) this.change(1);
        else if (this.gear > 1 && at(this.gear - 1) < p.red * (inp.brk > .1 ? .86 : inp.thr > .8 ? .80 : .56)) this.change(-1);
      }
    } else if (this.gear === -1) { thr = inp.thr; }
    this.thr = thr; this.brk = brk; this.steer = inp.steer;
    this.shift = Math.max(0, this.shift - dt);
    const ratio = this.gear === -1 ? -3.2 * p.fd : p.gears[this.gear - 1] * p.fd, cut = this.shift > 0 ? 0 : 1;
    const px = [p.a, p.a, -p.b, -p.b], py = [p.tw / 2, -p.tw / 2, p.tw / 2, -p.tw / 2], cs = Math.cos(inp.steer), ss = Math.sin(inp.steer);
    let ax = this.ax, ay = this.ay;
    for (let k = 0; k < N; k++) {
      const V2 = this.u * this.u, df = p.cl * cl_ * V2, Wt = p.m * G9;
      const trL = p.m * ax * p.h / L / 2, trT = p.m * ay * p.h / p.tw;
      const Fz = [(Wt * p.b / L + df * .42) / 2 - trL - trT * .52, (Wt * p.b / L + df * .42) / 2 - trL + trT * .52, (Wt * p.a / L + df * .58) / 2 + trL - trT * .48, (Wt * p.a / L + df * .58) / 2 + trL + trT * .48].map(f => Math.max(f, 60));
      const wr = (this.w[2] + this.w[3]) / 2, erpm = Math.abs(wr * ratio) * 9.549; this.rpm = Math.max(1000, erpm);
      const launch = Math.max(erpm, 1000 + thr * 3400); let eng = cut * (thr * pwr * this.torque(launch) - (1 - thr) * 55 * clamp((erpm - 1200) / 3000, 0, 1)) * ratio * .92;
      const vl = mech ? Math.min(p.vlim || 999, VM_) : p.vlim; if (vl && this.u > vl - 1.5 && eng > 0) eng *= clamp((vl - this.u) / 1.5, 0, 1); // speed limiter, as on road cars
      if (erpm > p.red) eng = -60 * ratio;
      if (set.clutch && !set.auto && this === player) { // dry clutch between engine and gearbox
        const wg = wr * ratio; if (inp.clutch || this.sync) { const er = this.er || 105, Tc = inp.clutch ? 0 : clamp((er - wg) * 65, -1600, 1600); eng = Tc * ratio * .92; this.er = clamp(er + h * ((er * 9.549 < p.red ? thr * pwr * this.torque(er * 9.549) : 0) - 22 - er * .09 - Tc) / .17, 95, p.red * 1.15 / 9.549); this.rpm = this.er * 9.549; this.sync = inp.clutch || Math.abs(this.er - wg) > 14 ? 1 : 0; } else this.er = Math.max(Math.abs(wg), 105);
      }
      let fx = 0, fy = 0, mz = 0; const ID = this.noSurf ? {} : Tyre.mod(this), TB = brk * (p.bk || 9800);
      for (let i = 0; i < 4; i++) {
        const front = i < 2, vx = this.u - this.r * py[i], vy = this.v + this.r * px[i], c = front ? cs : 1, s = front ? ss : 0;
        const wx = vx * c + vy * s, wy = -vx * s + vy * c, dn = Math.max(Math.abs(wx), 3.2), rw = this.w[i] * R[i];
        let sx = (rw - wx) / dn, sy = -wy / dn;
        let T = 0, B = TB * (front ? p.bias : 1 - p.bias) / 2 * (1 - .45 * Bn[i]);
        if (inp.hand && !front) B += 3800;
        if (set.abs && sx < -.09 && Math.abs(wx) > 3 && !(inp.hand && !front)) B *= clamp(1 + (sx + .09) * (14 + 10 * (p.absq || 0)), .08, 1);
        if (!front) { // limited slip differential
          T = eng / 2; if (set.tc && dr < .15 && Math.sign(T) === Math.sign(ratio) && sx * Math.sign(ratio) > .07) T *= clamp(1 - (sx * Math.sign(ratio) - .07) * 14, .06, 1);
          T += clamp((this.w[5 - i] - this.w[i]) * 260, -900, 900);
        }
        const mu = p.mu * (1 - .30 * Bn[i]) * (.42 + .58 * TP[i]) * (front ? 1 : 1 - .40 * dr) * (1 - .045 * (Fz[i] / 4000 - 1)) * (this.gr || 1), xs = sx / .085, ys = sy / .125, q = Math.hypot(xs, ys) || 1e-6;
        const D = mu * Fz[i], f = D * Math.sin(1.52 * Math.atan(1.35 * q)) / 1; let Fx = f * xs / q; Fx *= (Fx * wx < 0 ? ID.brk : ID.acc) || 1; const Fy = f * ys / q * (ID.cor || 1);
        this.slip[i] = q; if (k === 0) this['s' + i] = sx;
        const I = front ? 1.3 : 1.5 + .05 * ratio * ratio * (cut ? 1 : .2), C = D * 2.05 / .085 / Math.max(1, q) ;
        let nw = this.w[i] + h * (T - Fx * R[i]) / (I + h * C * R[i] * R[i] / dn);
        const bw = h * B / (I + h * C * R[i] * R[i] / dn); nw = Math.abs(nw) <= bw ? 0 : nw - Math.sign(nw) * bw; this.w[i] = nw;
        if (B > 60 && Fx < 0 && p.bg) Fx *= p.bg; const Fr = Fx - (1 - TP[i]) * 780 * Math.tanh(wx), X = Fr * c - Fy * s, Y = Fr * s + Fy * c; fx += X; fy += Y; mz += px[i] * Y - py[i] * X;
      }
      const sp = this.speed; if (this.u > VM_) fx -= p.m * Math.min(3.2, (this.u - VM_) * .5); fx -= p.cd * cd_ * this.u * sp + (this.sf === 5 ? 560 : 160) * Math.tanh(this.u); fy -= p.cd * 1.6 * this.v * sp;
      if (dr > .02 && this.u > 4) { const be = Math.atan2(this.v, this.u), wr = clamp(ay / this.u - (inp.beta - be) * 4.2, -1.9, 1.9); mz += clamp((wr - this.r) * p.Iz * 9, -21000, 21000) * dr; }
      if (set.sc && this.u > 8 && dr < .3) { const want = clamp(this.u * Math.tan(inp.steer) / (L + .0022 * V2), -p.mu * (ID.cor || 1) * (this.gr || 1) * 10.5 / this.u, p.mu * (ID.cor || 1) * (this.gr || 1) * 10.5 / this.u); mz += clamp((want - this.r) * p.Iz * 5, -9000, 9000) * set.sc; mz -= this.v / this.u * 9000 * set.sc * clamp(Math.abs(this.v / this.u) - .06, 0, .4) * -0; }
      const nx = fx / p.m, ny = fy / p.m; ax = lerp(ax, nx, h * 22); ay = lerp(ay, ny, h * 22);
      this.u += h * (nx + this.r * this.v); this.v += h * (ny - this.r * this.u); this.r += h * mz / p.Iz;
      if (sp < 1.2 && thr < .05) { const q = Math.exp(-h * (brk > .05 ? 12 : 3)); this.u *= q; this.v *= q; this.r *= q; }
      const sh = Math.sin(this.h), ch = Math.cos(this.h); this.x += h * (this.u * sh + this.v * ch); this.z += h * (this.u * ch - this.v * sh); this.h += h * this.r;
    }
    if (this.sync && set.clutch && !set.auto && this === player) this.rpm = this.er * 9.549; else if (this.shift > 0) this.rpm = lerp(this.rpm, Math.abs((this.w[2] + this.w[3]) / 2 * ratio) * 9.549, .5);
    if (mech && D.failed) this.rpm = this.u > 3 && this.gear > 0 ? Math.min(this.rpm, 1200) * .6 : 0; else if (this.u < 6 && thr > .1 && !this.sync) this.rpm = Math.max(this.rpm, 1000 + thr * 3400);
    this.ax = ax; this.ay = ay; this.after(dt);
  }
  change(k) { const g = this.gear + k; const mech = game.set.dmgm; if (g > (mech && k > 0 ? Damage.topGear(this) : this.sp.gears.length) || g < -1) return; this.gear = g === 0 ? (k > 0 ? 1 : -1) : g; this.shift = (this.sp.st || .085) + (mech ? this.dm.box * .5 : 0); this.shifted = k; }
  after(dt) { // wheel angle and body attitude
    for (let i = 0; i < 4; i++) this.ang[i] = (this.ang[i] + this.w[i] * dt) % (Math.PI * 2);
    this.kick *= Math.exp(-dt * 7); const q_ = this.lift, tr = clamp(-this.ay * .0030, -.05, .05) + (q_[0] + q_[2] - q_[1] - q_[3]) / 3.3, tp = clamp(-this.ax * .0021, -.032, .026) + (q_[2] + q_[3] - q_[0] - q_[1]) / 5.3; // roll out of the corner, dive and squat
    this.vr += dt * ((tr - this.roll) * 170 - this.vr * 17); this.roll += this.vr * dt; this.vp += dt * ((tp - this.pitch) * 190 - this.vp * 17); this.pitch += this.vp * dt;
    let q = track.near(this.x, this.z, this.ns ?? this.s); if (this.ns == null && track.forks.length && Math.abs(q.d) > 1.2) { const o = track.other(q.s); if (o !== null) { const p = track.near(this.x, this.z, o); if (Math.abs(p.d) < Math.abs(q.d) - .5) q = p; } } this.ns = null;
    let ds = track.pr(q.s) - track.pr(this.s); if (ds > track.len / 2) ds -= track.len; if (ds < -track.len / 2) ds += track.len; this.prog += ds; this.s = q.s; this.d = q.d; this.th = q.h; if (!this.noSurf) Sky.feel(this, dt);
  }
  walls() { // corner points against the barrier
    if (this.tum) { const q = track.out(this.x, this.z, this.s), o = Math.abs(q.d) - (WALL - 1.05) - Fix.room(q.s, q.d); if (o > 0) { const g = Math.sign(q.d), nx = -Math.cos(q.h) * g, nz = Math.sin(q.h) * g, sh = Math.sin(this.h), ch = Math.cos(this.h), vn = (this.u * sh + this.v * ch) * nx + (this.u * ch - this.v * sh) * nz; this.x += nx * o; this.z += nz * o; if (vn < -5 && !this.out && !this.van && game.state === 'race' && Sea.at(q.s, g)) return Sea.go(this, q.s, g, -vn); if (vn < 0) { this.u -= 1.3 * vn * (nx * sh + nz * ch); this.v -= 1.3 * vn * (nx * ch - nz * sh); this.tum.w *= .8; if (vn < -2) { this.hit = Math.max(this.hit, -vn); Wreck.wound(q.s, g, -vn, .7, this); } } } return; }
    if (this.leap) return Leap.walls(this); Barrier.solve(this, 1 / 60);
  }
  impulse(jx, jz, rx, rz, I) { const sh = Math.sin(this.h), ch = Math.cos(this.h), m = this.sp.m; this.u += (jx * sh + jz * ch) / m; this.v += (jx * ch - jz * sh) / m; this.r += (rz * jx - rx * jz) / (I || this.sp.Iz); }
}
// Rivals follow the racing line with a grip-limited speed profile
class Rival extends Car {
  // knocked off line: full tyre physics until the car is under control again
wild(dt) {
    const T = track, c = this, i = T.ix(Math.floor(c.s / T.ds)), la = 6 + c.speed * .4; c.loose -= dt; c.lift_ = Math.max(0, (c.lift_ || 0) - dt); c.wt = (c.wt || 0) + dt;
    const al = Math.cos(c.h - c.th), beta = c.speed > 4 ? Math.atan2(c.v, Math.max(c.u, 1)) : 0, upset = al < .93 || Math.abs(beta) > .16 || Math.abs(c.d) > WALL - .55 && !Beach.on(c), line = T.line[T.ix(Math.floor(T.mod(c.s + la) / T.ds))]; if (upset) c.away = null;
    const sp = splitAt(T.mod(c.s + la)) || splitAt(c.s), keep = d => Stunt.aim(c, sp ? (g => g * Math.max(2.3, d * g))(Math.sign(c.d) || 1) : d); const q = T.pos(c.s + la, keep(upset ? line * .6 : c.loose > 0 && c.away != null ? c.away : lerp(c.d, line, .35))), a = T.wrap(Math.atan2(q[0] - c.x, q[1] - c.z) - c.h), inp = { hand: 0 };
    if (upset) { const e = Math.min(T.vt[i] * .6, 30) - c.u; inp.thr = al > .5 && c.wt > .5 ? clamp(e * .3, 0, .6) : 0; inp.brk = al < .3 || Math.abs(beta) > .5 ? .6 : clamp(-e * .12, 0, .7); inp.steer = clamp(Math.atan(2 * 2.66 * Math.sin(a) / la) + beta * .8, -.5, .5); }
    else { // only nudged: the driver lifts for a moment, corrects, and races on
      const e = T.vt[T.ix(i + Math.round(c.u * .12 / T.ds))] * Math.min(c.skill, .86) * (c.gq || 1) - c.u; inp.thr = c.lift_ > 0 ? 0 : clamp(e * .5, 0, 1); inp.brk = clamp(-e * .35, 0, 1); inp.steer = clamp(Math.atan(2 * 2.66 * Math.sin(a) / la) * 1.1 + beta * .5, -.4, .4);
    }
    if (c.gear < 1) c.gear = 1; if (al < .3 && c.u < 1) inp.brk = 0.25;
    c.step(dt, inp, { auto: 1, abs: 1, tc: 1, sc: 1 }); c.walls(); if (c.tum) { c.stop = 0; c.wt = 1; return; } c.stop = c.speed < 2.5 ? (c.stop || 0) + dt : 0;
    if (!c.air && c.loose <= 0 && al > .985 && Math.abs(c.v) < 1 && Math.abs(c.r - c.u * T.lk[i]) < .12 && c.d < LAT - .05 && c.d > .05 - Beach.lo(c) && c.u > 3 || c.stop > 1.6 || c.wt > 9) { if (c.stop > 1.6) c.ghost = game.t + 2.5; c.lat = clamp(c.d, -Beach.lo(c), LAT); if (splitAt(c.s) || splitAt(T.mod(c.s + 8))) { const g = Math.sign(c.lat) || 1; c.lat = g * Math.max(2.1, g * c.lat); c.bore = g; c.boreT = splitAt(c.s) || splitAt(T.mod(c.s + 8)); } const o = T.wrap(c.h - c.th); c.lv = clamp(c.u * Math.sin(o) + c.v * Math.cos(o), -2.5, 2.5); c.u = Math.max(0, c.u * Math.max(al, 0)); c.hOff = o - Math.atan2(c.lv, Math.max(c.u, 5)) - T.lk[i] * c.u * c.u * .0012; c.loose = 0; c.wild_ = 0; Stunt.stuck(c); c.sd = 0; c.wt = c.stop = 0; c.push = 0; c.away = null; }
  }
  // which side of a split tunnel to take: usually the racing line, sometimes the emptier bore
  boreFor(sp, others) { if (this.bore && this.boreT === sp) return this.bore; let n = 0; for (const o of others) if (o !== this && Math.abs(o.prog - this.prog) < 45 && Math.sign(o.d) === sp.line) n++; this.boreT = sp; return this.bore = Math.random() < .22 + n * .16 ? -sp.line : sp.line; }
  tell(t) { if (game.state !== 'race' || hintT > 0 || (Rival.said || 0) > game.t) return; Rival.said = game.t + 6; hint(this.name + ' ' + t, 1.5); }
  // racecraft: slipstream, pass on the side with room, defend, lean, and settle scores. The player is treated like anyone else.
  plan(dt, others, lim, want) {
    const T = track, me = this, A = me.aggr ?? .5, L = LAT - .45, sp = splitAt(me.s) || splitAt(T.mod(me.s + 40)) || splitAt(T.mod(me.s + 80)) || splitAt(T.mod(me.s + 120)), in_ = splitAt(me.s); let lo = -L, hi = L; if (sp) { const g = me.boreFor(sp, others); if (g > 0) lo = 2.0; else hi = -2.0; } else me.bore = 0;
    me.cool = (me.cool || 0) - dt; me.leanT = (me.leanT || 0) - dt; me.blockT = (me.blockT || 0) - dt; me.tow = 0; if (me.grudge && (me.grudge.t -= dt) < 0) me.grudge = null;
    let ahead = null, ad = 1e9, beside = null, bd = 9, behind = null, cd = 22; for (const o of others) { if (o === me || o.ghost > game.t && (!o.gpal || o.gpal.has(me)) || o.rig) continue; let ds = o.prog - me.prog; ds -= Math.round(ds / T.len) * T.len; if (Math.abs(ds) > 90) continue; const od = T.rel(o, me); if (od === null) continue; const gap = od - me.lat; if (in_ && o.d * me.lat < 0) continue; if (Math.abs(ds) < 4.9) { if (Math.abs(gap) < bd) { bd = Math.abs(gap); beside = o; } } else if (ds > 0 && ds < 14 + me.u * .75 && Math.abs(gap) < 2.7 + (ds < 12 ? .4 : 0)) { if (ds < ad) { ad = ds; ahead = o; } } else if (ds < 0 && -ds < cd && Math.abs(gap) < 5) { cd = -ds; behind = o; } }
    const room = (d, o) => { if (d < lo || d > hi) return -9; let r = Math.min(d - lo, hi - d) * .25 + 1; for (const q of others) { if (q === me || q === o || T.br(q.s) !== T.br(me.s)) continue; let ds = q.prog - me.prog; ds -= Math.round(ds / T.len) * T.len; if (ds > -5 && ds < ad + 14 && Math.abs(q.d - d) < 2.2) r -= 2; } return r - Math.abs(d - want) * .10; }, foe = o => me.grudge && me.grudge.o === o;
    const hot_ = clamp(game.diff / .77, .6, 1.3); // harder races, harder drivers
    if (behind && me.blockT < 0 && behind.u > me.u - 1.5) { const out_ = Math.abs(T.rel(behind, me) - me.lat) > .9; // you pulling out of their tyre tracks is what they react to
      if (Math.random() < dt * (behind === player && !me.cop ? (out_ ? 4 + 6 * A : .8 + 2 * A) * hot_ : 1.6 + 3.4 * A)) { if (behind === player) this.tell('is blocking you'); me.blockT = 4.2; me.blockTo = behind.d; me.blockOn = behind; } }
    me.cover = 0; if (me.blockT > 1.9 && !ahead && !beside) { const b = me.blockOn; if (b && me.blockT > 2.6) { let ds = b.prog - me.prog; ds -= Math.round(ds / T.len) * T.len; if (ds < -5.5) me.blockTo = b.d; } want = lerp(want, clamp(me.blockTo, lo, hi), .65 + .35 * A); me.cover = 1; } // one defensive move: they follow your line while you are behind, and stop once your nose is alongside
    if (ahead) {
      const gap = ahead.d - me.lat; if (me.passing !== ahead || (me.passT = (me.passT || 0) - dt) < 0) { me.passing = ahead; me.passT = 1.6; const l = room(ahead.d - 2.5, ahead), r = room(ahead.d + 2.5, ahead); me.passSide = l > r ? -1 : 1; me.shut = Math.max(l, r) < -1; }
      if (ahead === player && ad < 12 && !me.shut && me.u > player.u + 1) this.tell('is coming past'); if (ad > 6 && Math.abs(gap) < 1.8) { me.tow = 1; lim *= 1.035; } const follow = ad > 8 + me.u * .16 && me.u - ahead.u < 4; if (!me.shut && !follow) want = ahead.d + me.passSide * 2.5; else if (follow) want = lerp(want, ahead.d, .7);
      // you lead: now and then they close right up and tap your rear bumper, then drop back for a few seconds
      const rearOn = ahead === player && !me.cop && !player.out && !player.leap && ad < 16 && Math.abs(gap) < 1.6 && Math.abs(T.lk[T.ix(Math.floor(me.s / T.ds))]) < .014;
      if (me.bumpT > 0) { me.bumpT -= dt; if (rearOn && ad < 4.8) me.bumped = (me.bumped || 0) + dt; if (!rearOn || me.bumped > .22 || me.bumpT <= 0) { me.bumpT = 0; me.bumped = 0; me.cool = 3.5 + Math.random() * 5 * (1.3 - A); } }
      else if (rearOn && me.cool < 0 && Math.random() < dt * (.6 + 1.5 * A) * hot_) { me.bumpT = 2.8; me.bumped = 0; this.tell('is pushing you'); }
      const ram = me.bumpT > 0, R = game.set.hard ? 3.2 : 2.4; if (ram) want = player.d + clamp(me.lat - player.d, -.25, .25);
      if (ram) lim = Math.min(lim * 1.08, ad < 5.5 ? ahead.u + R : Math.sqrt(Math.max(0, ahead.u + R) ** 2 + 12 * (ad - 5.5)));
      else if (Math.abs(gap) < 2.02) { const tap = (A > .72 || foe(ahead)) && ad < 8 && me.cool < 0 && Math.abs(T.lk[T.ix(Math.floor(me.s / T.ds))]) < .012; lim = Math.min(lim, ad < 5.5 ? ahead.u + (tap ? 1.5 : -.6) : Math.sqrt(Math.max(0, ahead.u + (tap ? 1.6 : 0)) ** 2 + 12 * (ad - 5.5))); }
    }
    if (!ahead && me.bumpT > 0) { me.bumpT = 0; me.cool = Math.max(me.cool, 2); }
    if (beside) { const g = Math.sign(beside.d - me.lat) || 1; if (me.leanT > 0 && me.leanOn === beside) want = beside.d; else { want = g > 0 ? Math.min(want, beside.d - 2.15) : Math.max(want, beside.d + 2.15); if (bd < 2.02) want = me.lat - g * .7; if (bd < 3.6 && me.cool < 0 && me.u > 14 && Math.random() < dt * (beside === player ? .45 + 1.25 * A + (foe(beside) ? 2 : 0) : .12 + .6 * A)) { if (beside === player) this.tell(foe(player) ? 'wants revenge' : 'is leaning on you'); me.leanT = .45 + Math.random() * (.35 + .5 * A); me.leanOn = beside; me.cool = 2.6 + Math.random() * 4 * (1.3 - A); } } }
    // each rival has a favourite place in the pack around you; near the end of the race they drive flat out instead
    const gapP = me.prog - player.prog, left = game.laps * T.len - player.prog, hot = game.diff / .77, d = (me.want_ || 0) - gapP, last = left < 1300;
    if (me.wasAhead && gapP < -2 && gapP > -30) { me.fight = 9; me.wasAhead = 0; } else if (gapP > 3) me.wasAhead = 1; me.fight = (me.fight || 0) - dt; // passed by you: they come straight back
    lim *= 1 + (d > 0 ? clamp(d / 90, 0, .17) * hot : clamp(d / 150, last ? -.10 : -.22, 0) * (hot > 1.1 ? .6 : 1) - clamp((-d - 260) / 2200, 0, .22)); if (me.fight > 0) { lim *= 1.05; me.tow = 1; if (gapP < -6 && gapP > -22) this.tell('is fighting back'); } if (d > 12 || last) me.tow = 1;
    const ob = Smash.ahead(me); if (ob && (ob.id * 7 + (me.slot || 0) * 3) % 11 && Math.abs(want - ob.d) < ob.r + 1.6) want = ob.d + (ob.d > 0 ? -1 : 1) * (ob.r + 2.0); // most drivers go round loads on the road
    if ((me.slot || 0) % 4 && !ahead) { const p = Pits.ahead(me, want); if (p) want = p.d + (p.d > want ? -1 : 1) * (p.R + 1.25); } // most see the big holes
    return [lim, clamp(want, lo, hi)];
  }
  // a driver throws the car into some corners and holds it there: nose in, tail out, opposite lock. Returns the angle to the direction of travel.
  slide(dt, others, go, lim) {
    const T = track, c = this, n = T.lk.length, i = T.ix(Math.floor(c.s / T.ds)), at = m => T.lk[T.ix(i + Math.round(m / T.ds))] || 0, k0 = at(0), k1 = at(4 + c.u * .42), k = Math.abs(k1) > Math.abs(k0) ? k1 : k0, near = T.br(c.s) ? 0 : 1; let want = 0;
    const ok = go && near && c.u > 9 && c.u < 52 && !c.air && !(c.y > .05) && !c.pull && !(c.held > 0) && !c.shop && !c.rig && !Stunt.at(c.s, 60, 15) && !splitAt(c.s) && !splitAt(T.mod(c.s + 30)) && !Tube.near(c.s, 30) && Damage.show(c.dm.hp) > .12;
    if (!c.dr) { if (ok && Math.abs(k) > .0075 && Math.abs(k) * c.u * c.u > 3.4) { if (c.drK !== 1) { c.drK = 1; const p = (c.cop ? .55 : .22 + .62 * (c.aggr ?? .5)) + (c.sf >= 2 ? .2 : 0) + Math.max(0, Sky.wet) * .12; if (Math.random() < p) c.dr = { g: Math.sign(k), t: 0, a: .34 + .26 * Math.random() * (.6 + .6 * (c.aggr ?? .5)), o: Math.random() * 6 }; } } else if (Math.abs(k) < .004) c.drK = 0; }
    if (c.dr) { const D = c.dr; D.t += dt; const bend = Math.abs(k0) > .0045 || Math.abs(k1) > .0075; if (!ok || k * D.g < 0 && Math.abs(k) > .004 || !bend && D.t > .5 || D.t > 7) c.dr = null; else { want = D.t < .28 ? -.10 * D.g : D.g * D.a * clamp(.62 + Math.abs(k) * 22, .6, 1.1) + Math.sin(D.t * 4.3 + D.o) * .035;
      let room = WALL - Math.abs(c.lat) - 1.02; for (const o of others) { if (o === c || o.gone || o.rig) continue; let ds = o.prog - c.prog; ds -= Math.round(ds / T.len) * T.len; if (Math.abs(ds) < 6.2) room = Math.min(room, Math.abs(o.d - c.lat) - 2.05); } want = clamp(want, -1, 1) * 1; const m = Math.asin(clamp(room / 2.15, 0, .62)); want = clamp(want, -m, m); } } // room beside walls and other cars sets how far the tail may swing
    c.da = c.da || 0; c.dw = c.dw || 0; c.dw += dt * ((want - c.da) * 30 - c.dw * 7.2); c.da += c.dw * dt; if (!c.dr && Math.abs(c.da) < .004 && Math.abs(c.dw) < .02) c.da = c.dw = 0; return c.da;
  }
  ai(dt, others, go) {
    if (this.out) return Crew.dead(this, dt); if (this.sea) return;
    if (this.wild_) { this.dr = null; this.da = this.dw = 0; return this.wild(dt); }
    if (go && Leap.rival(this, dt)) return; if (go && Fix.drive(this, dt)) return;
    const T = track, i = T.ix(Math.floor(this.s / T.ds)), skill = this.skill;
    let lim = T.vt[T.ix(i + Math.round(this.u * .12 / T.ds))] * skill * (this.gq || 1) * (1 - Math.min(.03, Math.abs(this.da || 0) * .05)); const fk = Routes.choose(this); if (fk && this.route === fk[0]) lim = Math.min(lim, Math.sqrt((T.vt[fk[0].i0] * skill) ** 2 + 2 * 8 * fk[1]));
    let want = T.line[T.ix(i + 4)]; if (fk && fk[1] < 150) want = lerp(want, fk[0].side * (this.route === fk[0] ? 5.2 : -4.2), clamp((150 - fk[1]) / 90, 0, 1));
    if (go && this.u < 1.5 && !this.cop && !(this.held > 0) && !this.pull) { if ((this.wait = (this.wait || 0) + dt) > 1.6) { this.ghost = game.t + 3; this.wait = 0; } } else this.wait = 0; const past = this.ghost > game.t;
    want = clamp(want + (this.bias || 0), -LAT + .45, LAT - .45); if (go && !past) [lim, want] = this.plan(dt, others, lim, want); if (this.dr) want = clamp(want, -8.3, 8.3); want = Stunt.keep(this, Tram.keep(this, Tube.keep(this, want))); if (go) want = Leap.keep(this, Beach.keep(this, want)); [lim, want] = Cops.obey(this, lim, want, dt);
    if (game.set.dmgm) lim *= (1 - .22 * this.dm.engine - .12 * Math.max(...this.dm.bent)) * (.72 + .28 * Math.min(...this.dm.tyre));
    lim = Math.min(lim, Damage.vmax(this)); if (this.sp.vlim) lim = Math.min(lim, this.sp.vlim - .6); if (!go) lim = 0;
    const p = this.sp, pw = p.tq * p.red * .0745 * (game.set.dmgm ? Damage.power(this) : 1), gr = this.gr || 1, amax = Math.min(pw / Math.max(this.u, 4) / p.m, 8.4 * gr) * (.82 + .18 * skill) * (this.tow ? 1.22 : 1), drag = p.cd * this.u * this.u / p.m;
    const a = this.air ? 0 : clamp((lim - this.u) * 4, -(9.4 + .0005 * this.u * this.u) * gr, amax) - drag; const u0 = this.u; this.u = Math.max(0, this.u + a * dt); if (!go && this.u < .2) this.u = 0;
    this.brk = a < -3 ? 1 : 0; this.thr = a > 0 ? 1 : 0;
    const vl = clamp((want - this.lat) * (this.cover ? 2.3 : 1.3), -Beach.side(this) * this.u, Beach.side(this) * this.u); this.lv = lerp(this.lv || 0, vl, 1 - Math.exp(-dt * (this.cover ? 5 : 3.2))); this.lat = clamp(this.lat + this.lv * dt + (this.push || 0) * dt, -Beach.lo(this), LAT); if (splitAt(this.s)) { const g = Math.sign(this.lat) || 1; this.lat = g * Math.max(1.6, g * this.lat); } this.lat = Stunt.hold(this, this.lat, dt); this.push = (this.push || 0) * Math.exp(-dt * 4);
    const k = T.at(this.s).k, s0 = this.s + this.u * dt / Math.max(.6, 1 - k * this.lat), f = this.route, s = T.mod(f && this.s <= f.sa && s0 > f.sa && s0 < f.sa + 9 ? f.S + s0 - f.sa : s0), q = T.pos(s, this.lat); this.ns = s; this.x = q[0]; this.z = q[1];
    const lk = T.lk[i]; const da = this.slide(dt, others, go, lim), A = Math.abs(da); this.h = q[2] + Math.atan2(this.lv, Math.max(this.u, 5)) + lk * this.u * this.u * .0012 * (1 - Math.min(1, A * 4)) + da; if (this.hOff) { this.h += this.hOff; this.hOff *= Math.exp(-dt * 3); if (Math.abs(this.hOff) < .002) this.hOff = 0; } this.steer = clamp(lk * 2.7 + (this.lv - (this.l0 || 0)) * .05, -.4, .4); if (A > .05) { this.steer = lerp(this.steer, clamp(lk * 1.2 - da * .85, -.55, .55), Math.min(1, A * 5)); if (A > .16) { this.brk = 0; this.thr = 1; } } this.l0 = this.lv; this.tv = q[2]; this.slip[0] = this.slip[1] = 0; this.slip[2] = this.slip[3] = A > .13 && this.u > 5 ? 1.35 + A * 7.5 : 0;
    this.ax = lerp(this.ax, (this.u - u0) / dt, .1); this.ay = lerp(this.ay, this.u * this.u * lk, .1); this.r = this.u * lk; this.v = 0;
    const g = p.gears; let G = 0; while (G < g.length - 1 && this.u / this.M.rR * g[G] * p.fd * 9.549 > p.red * .94) G++; this.gear = G + 1; this.rpm = Math.max(1200, this.u / this.M.rR * g[G] * p.fd * 9.549);
    for (let n = 0; n < 4; n++) this.w[n] = this.u / (n < 2 ? this.M.rF : this.M.rR) * (n > 1 ? 1 + Math.min(.5, A * .8) : 1); if (A > .13) this.rpm = Math.min(p.red * .98, this.rpm * (1 + A * .35));
    this.after(dt);
  }
}
// car-to-car contact lives in contact.js
