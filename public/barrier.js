// Concrete street barrier: sloped toe that tyres climb, hard upper face, real friction, lasting marks
'use strict';
const Barrier = {
  TOE: WALL - .05, FACE: WALL + .11, N: 1500, si: 0, sc: 0, last: {},
  hull(M) { if (M.hull) return M.hull; const h = []; for (const i of [1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18]) { const [z, W, , , , , bow] = M.shell[i]; h.push([z - bow * .93, W * .975]); } h.push([M.shell[1][0] - .02, M.shell[1][1] * .45], [M.shell[18][0], M.shell[18][1] * .5]); return M.hull = h; },
  solve(c, dt) {
    const M = c.M, sh = Math.sin(c.h), ch = Math.cos(c.h), m = c.sp.m, I = c.sp.Iz, lift = [0, 0, 0, 0]; c.scrape = 0; c.wallN = 0;
    if (!c.hull) c.hull = this.hull(M).flatMap(([z, x]) => [[z, x], [z, -x]]); const C = [], W = (a, b) => [c.x + sh * a + ch * b, c.z + ch * a - sh * b];
    const lay = Math.abs(c.d) > WALL - 3.1 ? Fix.at(c.s, c.d, 5) : null; if (lay) Fix.hits(c, lay, C, W);
    if (!lay && Math.abs(c.d) > WALL - 3.1) {
      c.hull.forEach(([a, b], i) => { const [px, pz] = W(a, b), q = track.out(px, pz, c.s), bw = Beach.room(q.s, q.d), o = Math.abs(q.d) - this.FACE - Wreck.off(q.s, q.d) - bw; if (o > 0) { const g = Math.sign(q.d); C.push({ i, a, b, o, px, pz, s: q.s, g, nx: -Math.cos(q.h) * g, nz: Math.sin(q.h) * g, hard: 1, mid: c.y > .4 || bw > .5 || Sea.at(q.s, g) ? 1 : 0 }); } });
      if (!(c.y > .4)) for (let i = 0; i < 4; i++) { const f = i < 2, a = f ? M.axF : M.axR, b = (i % 2 ? -1 : 1) * ((f ? M.trF : M.trR) + .135); for (const e of [.24, -.24]) { const [px, pz] = W(a + e, b), q = track.out(px, pz, c.s), o = Math.abs(q.d) - this.TOE - Wreck.off(q.s, q.d) - Beach.room(q.s, q.d) * 1.5; if (o > 0) { const g = Math.sign(q.d); lift[i] = Math.max(lift[i], Math.min(o, .18) * .7); C.push({ i: 40 + i, a: a + e, b, o: Math.min(o, .2), px, pz, s: q.s, g, nx: -Math.cos(q.h) * g, nz: Math.sin(q.h) * g, hard: 0 }); } } }
    }
    Stunt.hits(c, C, W); Solid.hits(c, C, W); const sp = splitAt(c.s) || splitAt(track.mod(c.s + 4)) || splitAt(track.mod(c.s - 4)); if (sp && Math.abs(c.d) < 4.5) { const side = Math.sign(c.d) || 1; c.hull.forEach(([a, b], i) => { const [px, pz] = W(a, b), q = track.near(px, pz, c.s), in0 = q.s - (sp[0] - 1.9), in1 = sp[1] + 1.9 - q.s; if (in0 < 0 || in1 < 0) return; const o = .48 - side * q.d; if (o <= 0 || o > 2.2) return; const e = Math.min(in0, in1), end = e < 1.5 && e < o, f = in0 < in1 ? -1 : 1, C1 = Math.cos(q.h), S1 = Math.sin(q.h);
      C.push({ i: 60 + i, a, b, o: end ? e : Math.min(o, .5), px, pz, s: q.s, g: side, nx: end ? S1 * f : C1 * side, nz: end ? C1 * f : -S1 * side, hard: 1, mid: 1 }); }); }
    for (let i = 0; i < 4; i++) c.lift[i] = lerp(c.lift[i], lift[i], 1 - Math.exp(-dt * (lift[i] > c.lift[i] ? 45 : 14)));
    if (!C.length) return;
    const vlat = Math.abs(c.v); let vx = c.u * sh + c.v * ch, vz = c.u * ch - c.v * sh, r = c.r, pen = null; const at = k => [vx + r * k.rz, vz - r * k.rx];
    for (const k of C) { k.rx = k.px - c.x; k.rz = k.pz - c.z; k.tx = k.nz; k.tz = -k.nx; const cr = (x, z) => k.rz * x - k.rx * z; k.cn = cr(k.nx, k.nz); k.ct = cr(k.tx, k.tz); k.mn = 1 / (1 / m + k.cn * k.cn / I); k.mt = 1 / (1 / m + k.ct * k.ct / I); const v = at(k); k.v0 = v[0] * k.nx + v[1] * k.nz; k.vt0 = v[0] * k.tx + v[1] * k.tz; k.jn = k.jt = 0;
      k.e = k.hard ? clamp(.20 - Math.abs(k.v0) * .014, .03, .20) : 0; if (k.hard && (!pen || k.o > pen.o)) pen = k; }
    if (Sea.test(c, C)) return;
    const apply = (k, jx, jz, ja) => { vx += jx / m; vz += jz / m; r += ja / I; };
    for (let it = 0; it < 8; it++) for (const k of C) {
      let v = at(k), vn = v[0] * k.nx + v[1] * k.nz, j; if (k.hard) { j = (-(vn + (k.v0 < -1 ? k.e * k.v0 : 0))) * k.mn; const n = Math.max(0, k.jn + j); j = n - k.jn; k.jn = n; } else { if (it) continue; j = vn > .5 ? 0 : Math.max(0, (k.o * 6.5e4 * (vn > 0 ? .3 : 1) - vn * 4200) * dt * .5); k.jn = j; }
      apply(k, k.nx * j, k.nz * j, k.cn * j); v = at(k); const vt = v[0] * k.tx + v[1] * k.tz, mu = k.hard ? .40 : .55, lim = mu * k.jn, t = clamp(k.jt - vt * k.mt, -lim, lim), d = t - k.jt; k.jt = t; apply(k, k.tx * d, k.tz * d, k.ct * d);
    }
    c.u = vx * sh + vz * ch; c.v = vx * ch - vz * sh; c.r = clamp(r, -5, 5); if (pen) { c.x += pen.nx * pen.o; c.z += pen.nz * pen.o; }
    // strongest blow first; a second one only if it lands at the other end of the car
    const H = C.filter(k => k.hard).sort((a, b) => a.v0 - b.v0), k = H[0];
    if (k) {
      const vn = -k.v0, vt = Math.abs(k.vt0); c.hp = [k.px, k.pz]; c.scrape = vt; c.wallN = k.jn / dt; if (vn > 1.2) { c.hit = Math.max(c.hit, vn); c.dm.queue.push({ x: k.px, z: k.pz, nx: k.nx, nz: k.nz, v: vn }); const o = H.find(q => Math.abs(q.a - k.a) > 1.8 && -q.v0 > 2.5); if (o && !o.mid) Wreck.wound(o.s, o.g, -o.v0 * .8, .5, c); if (!k.mid) Wreck.wound(k.s, k.g, vn, .45 + Math.random() * .15, c); Bash.hit(c, k, vn); if (o && o.z && o.f !== k.f) Bash.hit(c, o, -o.v0 * .8); if (o) c.dm.queue.push({ x: o.px, z: o.pz, nx: o.nx, nz: o.nz, v: -o.v0 * .8 }); this.crush(c, k, vn); } else if (vt > 2) Bash.scar(c, k, vt),  c.dm.queue.push({ x: k.px, z: k.pz, nx: k.nx, nz: k.nz, v: vt, scuff: 1 });
      if (vlat > 8 && vn > 5) Roll.maybe(c, k.nx, k.nz, Math.min(vlat, vn + 2)); // only a broadside slide can trip it
      c.kick = clamp((c.kick || 0) + (k.a > 0 ? Math.sign(k.b) * vn * .012 : 0), -.22, .22); this.fx(c, k, vn, vt, dt);
    }
    const seen = {}; for (const q of C) { if (seen[q.i]) continue; seen[q.i] = 1; const sp = Math.abs(q.vt0), w = q.hard ? Math.min(1, .25 + q.jn / dt / 30000) : .7; if (!q.mid && !Sea.at(q.s, q.g) && (sp > 1.5 || q.hard && q.v0 < -1.5)) this.mark(c, q, w); }
    const t0 = C.find(q => !q.hard); if (t0 && !k) c.scrape = Math.max(c.scrape, Math.abs(t0.vt0) * .35);
  },
  crush(c, k, v) { if (c.van) return; const d = clamp((v - 1.2) * .0185, 0, .34) * .75, sh = Math.sin(c.h), ch = Math.cos(c.h), lx = k.nx * ch - k.nz * sh, lz = k.nx * sh + k.nz * ch; if (!game.set.dmg) return; for (const p of c.hull) { if (p.length < 4) p.push(p[0], p[1]); const f = Math.exp(-((p[0] - k.a) ** 2 + (p[1] - k.b) ** 2) / .5) * d; p[0] += lz * f; p[1] += lx * f; p[1] = clamp(p[1], -1.02, 1.02); p[0] = clamp(p[0], p[2] - (p[2] > 0 ? .34 : .06), p[2] + (p[2] > 0 ? .06 : .34)); p[1] = clamp(p[1], p[3] - (p[3] > 0 ? .17 : .05), p[3] + (p[3] > 0 ? .05 : .17)); } }, // metal folds only so far: the frame behind it stays solid
  fx(c, k, vn, vt, dt) {
    const L = lampOf(Math.floor(c.s / LS)), lc = L ? L.c : [.7, .7, .65], tx = k.tx * Math.sign(k.vt0), tz = k.tz * Math.sign(k.vt0), R = () => Math.random() - .5, hard = vn > 1.5;
    if (hard) { for (let i = 0; i < Math.min(9, 2 + vn); i++) game.puffs.push({ p: [k.px + R() * .6, .3 + Math.random() * .6, k.pz + R() * .6], v: [k.nx * (1 + Math.random() * vn * .25) + tx * vt * .15 + R() * 2, .6 + Math.random() * 1.6, k.nz * (1 + Math.random() * vn * .25) + tz * vt * .15 + R() * 2], r: .2, g: 1.5, c: lc.map(x => x * .16 + .015), a: clamp(.16 + vn * .035, 0, .6), l: 1.3 }); Damage.spray(c, k.px, k.pz, Math.round(vn * 2.2), [.30, .29, .27], k.nx, k.nz, vn * .6); }
    c.grit = (c.grit || 0) + dt * Math.min(vt, 45) * .55; while (c.grit > 1 && game.puffs.length < 180) { c.grit--; game.puffs.push({ p: [k.px, .35 + Math.random() * .35, k.pz], v: [tx * vt * .25 + k.nx, .5 + Math.random() * .6, tz * vt * .25 + k.nz], r: .10, g: .95, c: lc.map(x => x * .12 + .01), a: .20, l: .7 }); }
    c.spk = (c.spk || 0) + dt * clamp((vt - 7) * 3.2, 0, 110) * clamp(k.jn / dt / 14000, .15, 1); while (c.spk > 1) { c.spk--; const q = .45 + Math.random() * .5; game.sparks.push({ p: [k.px - k.nx * .02, .38 + Math.random() * .22, k.pz - k.nz * .02], v: [tx * vt * q + k.nx * Math.random() * 1.6 + R(), Math.random() * 2.4 - .3, tz * vt * q + k.nz * Math.random() * 1.6 + R()], a: .45 + Math.random() * .5 }); }
    if (c === player) { game.shake = Math.max(game.shake, clamp(vt * .006, 0, .30)); if (hard) { Sound.crunch(vn); this.rumble(Math.min(1, vn / 9), 180); } else if (!(this.rt > game.t)) { this.rt = game.t + .12; this.rumble(.25, 130); } }
  },
  rumble(s, ms) { try { for (const g of navigator.getGamepads()) if (g && g.vibrationActuator) g.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * .7 }).catch(() => {}); } catch (e) {} },
  // ---- scrape marks that stay on the wall ----
  init() { const ix = []; for (let i = 0; i < this.N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); this.m = mesh([3, 4, 2], new Float32Array(this.N * 36), ix); },
  clear() { this.si = this.sc = 0; this.last = {}; },
  mark(c, k, w) {
    const id = (c.name || 'p') + k.i, p = this.last[id], now = game.t, a = k.hard ? clamp(w * .9, .3, .92) : .62; if (p && now - p.t < .14 && p.g === k.g) {
      let ds = k.s - p.s; ds -= Math.round(ds / track.len) * track.len; if (Math.abs(ds) < .22) { p.t = now; return; } if (Math.abs(ds) < 4) {
        const y0 = k.hard ? p.y : .15, y1 = k.hard ? p.y + p.hh : .33, D = y => (y < .34 ? lerp(WALL - .05, WALL + .12, clamp((y - .16) / .18, 0, 1)) : lerp(WALL + .12, WALL + .18, (y - .34) / .58)) - .014 + Wreck.off(k.s, k.g), fl = Wreck.flagged(k.s, k.g) ? .6 : 0, col = k.hard ? c.paint.map(x => x * 1.3 + .05) : [.008, .008, .009], V_ = (s, y, al) => { const q = track.pos(s, k.g * D(y)); return [q[0], y, q[1], ...col, al, s, k.g * (WALL + fl)]; };
        gl.bindBuffer(gl.ARRAY_BUFFER, this.m.vb); gl.bufferSubData(gl.ARRAY_BUFFER, this.si * 144, new Float32Array([...V_(p.s, y0, p.a), ...V_(p.s, y1, p.a), ...V_(k.s, y0, a), ...V_(k.s, y1, a)])); this.si = (this.si + 1) % this.N; this.sc = Math.min(this.N, this.sc + 1);
      } this.last[id] = { ...p, s: k.s, a, t: now }; } else this.last[id] = { s: k.s, a: 0, t: now, g: k.g, y: .40 + (k.i * 7 % 5) * .06, hh: .07 + (k.i % 3) * .05 };
  },
  draw(vp, eye, mode) { if (!this.sc) return; gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -4); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); common(P.wmark, vp, eye, mode); U.tex('uWreck', Wreck.tex, 6); gl.bindVertexArray(this.m.vao); gl.drawElements(gl.TRIANGLES, this.sc * 6, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); }
};
SH.wmark = [`layout(location=0) in vec3 a; layout(location=1) in vec4 c; layout(location=2) in vec2 sd; uniform mat4 uVP; out vec3 P; out vec4 C; out vec2 SD; void main(){P=a;C=c;SD=sd;gl_Position=uVP*vec4(a,1);}`, G_COMMON + `in vec3 P; in vec4 C; in vec2 SD; out vec4 O; uniform int uMode; uniform sampler2D uWreck; void main(){vec2 w=texture(uWreck,vec2(SD.x/TL,.5)).rg;if(abs(SD.y)<${(WALL+.25).toFixed(2)}&&(SD.y>0.?w.g:w.r)>.5)discard;float n=texture(uNoise,vec2(SD.x*.10,P.y*5.)).b*.6+texture(uNoise,vec2(SD.x*.7,P.y*9.)).a*.4;float a=C.a*smoothstep(.22,.62,n+C.a*.22);vec3 E=street(SD.x,SD.y,P.y,vec3(0,.25,-sign(SD.y)*.96))+.04+(uDay>.5?uSkyA*.7*(1.-.9*inT(SD.x))+uSunC*.3*shad(P):vec3(0));O=vec4(fog(C.rgb*E,P)*a,a);}`];
Sound.crunch = function (v) { if (!this.ac || !this.on) return; this.thud(v); const A = this.ac, t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), w = A.createWaveShaper(), g = A.createGain(), cv = new Float32Array(65); for (let i = 0; i < 65; i++) cv[i] = Math.tanh((i / 32 - 1) * 6); w.curve = cv; s.buffer = this.nb; s.playbackRate.value = .5 + Math.random() * .25; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(1500 + v * 60, t); f.frequency.exponentialRampToValueAtTime(320, t + .22); g.gain.setValueAtTime(Math.min(.55, .05 + v * .035), t); for (let i = 1; i < 5; i++) g.gain.linearRampToValueAtTime(Math.min(.5, v * .03) * Math.random() * (1 - i / 5), t + i * .05); g.gain.linearRampToValueAtTime(0, t + .34); s.connect(f); f.connect(w); w.connect(g); g.connect(this.out); s.start(0, Math.random()); s.stop(t + .36); };

Sound.glass = function () { if (!this.ac || !this.on) return; const A = this.ac, t = A.currentTime; for (let i = 0; i < 9; i++) { const o = A.createOscillator(), g = A.createGain(), q = t + Math.random() * .22; o.type = 'triangle'; o.frequency.value = 2600 + Math.random() * 5200; g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(.035 * Math.random() + .01, q + .002); g.gain.exponentialRampToValueAtTime(.0004, q + .05 + Math.random() * .12); o.connect(g); g.connect(this.out); o.start(q); o.stop(q + .2); } };
