// Driver's view: cabin model, live instrument screens, rear-view mirror. Also skid marks.
'use strict';
Object.assign(MAT, { SOFT: 15, SCREEN: 16, MIRROR: 17, AMBIENT: 18, STITCH: 19 });
const Cabin = {
  cache: {}, inside: false,
  side() { return CITY === 'dhaka' || CITY === 'singapore' ? -1 : 1; }, // right-hand drive where traffic keeps left
  eye(M) { let T = 0; for (const r of M.canopy) T = Math.max(T, r[4]); const tall = T > 1.22; return [.355 * this.side(), T - (tall ? .175 : .165), tall ? -.36 : -.27]; },
  drop() { for (const k in this.cache) { const c = this.cache[k]; for (const m of [c.body, c.wheel]) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.eb); } } this.cache = {}; },
  get() {
    const mi = player.mi, k = mi + ':' + this.side(); if (this.cache[k]) return this.cache[k]; this.drop(); const M = player.M, IN = player.int || { dash: 0, flat: 0, size: 0 }, E = this.eye(M), sd = this.side(), m = MB(), S = MAT.SOFT, ez = E[2], ey = E[1], ex = E[0];
    const screen = (c, w, h, tilt, u0, u1, mat, rot = 0) => { const ct = Math.cos(tilt), st = Math.sin(tilt), P = (a, b) => [c[0] + a * Math.cos(rot), c[1] + b * ct, c[2] + b * st + a * Math.sin(rot)], i = m.d.length / 7; // normal slot carries the texture coordinate
      [[1, -1, u0, 1], [-1, -1, u1, 1], [-1, 1, u1, 0], [1, 1, u0, 0]].forEach(([a, b, u, v]) => m.v(P(a * w, b * h), [u, v, 0], mat)); m.ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    // dashboard: one padded section swept across the car, raised over the instruments
    const pf = [[1.30, -.34], [1.05, -.27], [.86, -.232], [.72, -.222], [.61, -.228], [.555, -.262], [.565, -.33], [.62, -.42], [.60, -.56], [.50, -.70]], cage = [];
    for (let i = 0; i <= 14; i++) { const x = lerp(-.80, .80, i / 14), b = Math.exp(-(((x - ex) / .19) ** 4)), e = Math.max(0, Math.abs(x) - .58); cage.push(pf.map(([z, y], j) => [x, ey + y + (j < 6 ? .030 * b : 0) + e * .16 + (j < 7 ? IN.dash * .045 * (Math.cos(x * 3.6) - .35) * (1 - b) : 0), ez + z - e * .55 - (j > 4 ? .03 * Math.exp(-((x / .2) ** 2)) : 0)])); }
    m.grid(44, 40, (u, v) => bsurf(cage, u, v, false), S);
    const strip = (y, z, r, mat, x0 = -.78, x1 = .78) => { for (let i = 0; i < 20; i++) { const X = t => { const x = lerp(x0, x1, t), e = Math.max(0, Math.abs(x) - .58); return [x, ey + y + e * .16, ez + z - e * .55]; }, a = X(i / 20), b = X((i + 1) / 20); m.quad([a[0], a[1] - r, a[2]], [b[0], b[1] - r, b[2]], [b[0], b[1] + r, b[2]], [a[0], a[1] + r, a[2]], mat); } };
    strip(-.300, .548, .0022, MAT.AMBIENT); strip(-.325, .555, .016, MAT.CARBON);
    // instrument display and centre display
    const box = (c, h, mat, rx = 0) => m.box(c, h, mat, p => [p[0], p[1] * Math.cos(rx) - p[2] * Math.sin(rx), p[1] * Math.sin(rx) + p[2] * Math.cos(rx)]);
    box([ex, ey - .176, ez + .606], [.152, .064, .006], MAT.CARBON, .20); screen([ex, ey - .176, ez + .597], .144, .057, .20, 0, .5, MAT.SCREEN);
    box([0, ey - .255, ez + .528], [.128, .068, .006], MAT.CARBON, .30); screen([0, ey - .255, ez + .519], .122, .061, .30, .5, 1, MAT.SCREEN);
    for (const x of [-.56, .56, -.19, .19]) { if (Math.abs(x - ex) < .1) continue; box([x, ey - .272, ez + .566 - (Math.abs(x) > .5 ? .03 : 0)], [.050, .024, .008], MAT.BLACK, .2); for (let i = -1; i <= 1; i++) box([x, ey - .272 + i * .014, ez + .556 - (Math.abs(x) > .5 ? .03 : 0)], [.046, .0016, .007], MAT.METAL, .5); }
    // centre tunnel with selector and start button
    const tun = []; for (let i = 0; i <= 8; i++) { const z = lerp(.60, -.45, i / 8), y = lerp(-.44, -.47, i / 8); tun.push([[-.135, -.80], [-.130, y - .04], [-.105, y], [0, y + .008], [.105, y], [.130, y - .04], [.135, -.80]].map(([x, q]) => [x, ey + q, ez + z])); } m.grid(16, 20, (u, v) => bsurf(tun, u, v, false), S);
    box([0, ey - .440, ez + .30], [.072, .004, .17], MAT.CARBON, -.02); box([0, ey - .418, ez + .24], [.017, .020, .030], MAT.METAL); m.grid(1, 20, (u, v) => { const a = v * 6.2832, r = u * .019; return [r * Math.cos(a), ey - .431 - u * .003, ez + .37 + r * Math.sin(a)]; }, MAT.CALIPER, true); for (const x of [-.045, .045]) for (let i = 0; i < 4; i++) box([x, ey - .433, ez + .17 + i * .032], [.014, .004, .011], MAT.METAL);
    // doors, sills and floor
    for (const s of [1, -1]) { const dr = []; for (let i = 0; i <= 8; i++) { const z = lerp(.75, -1.0, i / 8); dr.push([[.83, -.20], [.790, -.205], [.765, -.235], [.765, -.33], [.715, -.40], [.720, -.45], [.765, -.52], [.765, -.80]].map(([x, y]) => [s * x, ey + y, ez + z])); } m.grid(16, 26, (u, v) => bsurf(dr, u, v, false), S); box([s * .752, ey - .375, ez + .05], [.012, .012, .26], MAT.CARBON); m.quad([s * .757, ey - .298, ez + .55], [s * .757, ey - .298, ez - .6], [s * .757, ey - .294, ez - .6], [s * .757, ey - .294, ez + .55], MAT.AMBIENT); }
    m.quad([-.8, ey - .78, ez + 1], [.8, ey - .78, ez + 1], [.8, ey - .78, ez - 1], [-.8, ey - .78, ez - 1], MAT.BLACK);
    // rear-view mirror
    const ry = ey + .066, rz = ez + .50; box([0, ry, rz + .012], [.119, .035, .008], MAT.BLACK, -.06); screen([0, ry, rz], .113, .0295, -.06, 0, 1, MAT.MIRROR); box([0, ry + .05, rz + .03], [.008, .035, .008], MAT.BLACK, -.5);
    const body = Object.assign(mesh([3, 3, 1], m.d, m.ix), { cpu: new Float32Array(m.d), idx: new Uint32Array(m.ix) });
    // steering wheel, axis +z, centre at origin
    const w = MB(), R = .170 * (1 + .12 * IN.size), fz = IN.flat >= 0 ? lerp(.128, .098, IN.flat) : lerp(.128, .172, -IN.flat), rim = a => { let x = R * Math.sin(a), y = R * Math.cos(a); const f = -fz * R / .170; if (y < f) y = f + (y - f) * .22; return [x, y]; };
    w.grid(72, 14, (u, v) => { const a = u * 6.28318530718, b = v * 6.28318530718, p = rim(a), l = Math.hypot(...p), grip = .0155 + .0035 * Math.exp(-(((Math.abs(Math.abs(track.wrap(a)) - 1.35)) / .35) ** 2)); return [p[0] * (1 + grip * Math.cos(b) / l), p[1] * (1 + grip * Math.cos(b) / l), grip * 1.12 * Math.sin(b)]; }, S);
    w.grid(6, 8, (u, v) => { const a = (u - .5) * .20, b = v * 6.28318530718, p = rim(a), l = Math.hypot(...p), g = .0162; return [p[0] * (1 + g * Math.cos(b) / l), p[1] * (1 + g * Math.cos(b) / l), g * 1.12 * Math.sin(b)]; }, MAT.CALIPER);
    w.ball([0, -.012, -.012], [.066, .052, .028], S, 16); const spoke = (a, h, l) => { const u = [Math.sin(a), Math.cos(a)], n = [u[1], -u[0]]; for (let i = 0; i < 6; i++) { const t0 = lerp(.045, l, i / 6), t1 = lerp(.045, l, (i + 1) / 6), g0 = h * (1 - .35 * Math.sin(i / 6 * 3)), g1 = h * (1 - .35 * Math.sin((i + 1) / 6 * 3)), P = (t, g, z) => [u[0] * t + n[0] * g, u[1] * t + n[1] * g - .008, z]; w.quad(P(t0, -g0, -.012), P(t1, -g1, -.006), P(t1, g1, -.006), P(t0, g0, -.012), MAT.CARBON); w.quad(P(t0, g0, -.012), P(t1, g1, -.006), P(t1, g1 * .8, .012), P(t0, g0 * .8, .012), MAT.CARBON); w.quad(P(t0, -g0, -.012), P(t1, -g1, -.006), P(t1, -g1 * .8, .012), P(t0, -g0 * .8, .012), MAT.CARBON); } };
    spoke(1.62, .021, .160); spoke(-1.62, .021, .160); spoke(Math.PI, .026, .118);
    for (const s of [1, -1]) { for (let i = 0; i < 3; i++) w.ball([s * (.083 + i * .020), .004 - i * .002, -.015], [.0062, .0062, .005], i === 1 ? MAT.CALIPER : MAT.METAL, 6); w.box([s * .105, .035, .034], [.030, .050, .003], MAT.CARBON, p => [p[0] + s * p[1] * .25, p[1], p[2]]); }
    w.grid(2, 18, (u, v) => { const a = v * 6.28318530718, r = u * .017; return [r * Math.sin(a), -.010 + r * Math.cos(a), -.0405]; }, MAT.METAL, true);
    return this.cache[k] = { body, wheel: mesh([3, 3, 1], w.d, w.ix), wc: [ex, ey - .236, ez + .475] };
  },
  init() {
    const c = this.cv = document.createElement('canvas'); c.width = 1024; c.height = 256; this.x = c.getContext('2d'); this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.mir = target(640, 164, { depth: 1 });
    this.skids();
  },
  screens() {
    if ((this.n = (this.n || 0) + 1) % 2) return; const x = this.x, c = player, D = c.dm, red = c.sp.red, t = clamp(c.rpm / red, 0, 1), F = '"Barlow Semi Condensed","Arial Narrow",Arial,sans-serif'; x.fillStyle = '#05060a'; x.fillRect(0, 0, 1024, 256); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 30; i++) { const q = i / 30; x.fillStyle = q < t ? q > .88 ? '#ff2d2d' : q > .72 ? '#ffb030' : '#eef2f6' : '#262b34'; x.fillRect(96 + i * 10.8, 34 - Math.sin(q * Math.PI) * 12, 8, 24); }
    x.fillStyle = '#fff'; x.font = '700 96px ' + F; x.fillText(Math.round(c.speed * 3.6), 186, 122); x.fillStyle = '#aab2bd'; x.font = '500 22px ' + F; x.fillText('km/h', 186, 176); x.fillStyle = t > .9 ? '#ff2d2d' : '#1b2029'; x.fillRect(290, 76, 92, 104); x.fillStyle = '#fff'; x.font = '700 92px ' + F; x.fillText(c.gear === -1 ? 'R' : c.gear, 336, 132);
    const mech = game.set.dmgm, hot = mech && D.temp > 108, pw = mech ? Math.round(Damage.power(c) * 100) : 100; x.font = '600 25px ' + F; x.fillStyle = hot ? '#ff5a4a' : '#cfd6de'; x.fillText(`${Math.round(mech ? D.temp : 92)} °C`, 180, 212); x.fillStyle = pw < 90 ? '#ff5a4a' : '#cfd6de'; x.fillText(pw < 99 ? `Power ${pw}%` : fmt(game.lapT || 0), 318, 212);
    x.save(); x.beginPath(); x.rect(512, 0, 512, 256); x.clip(); x.fillStyle = '#080b10'; x.fillRect(512, 0, 512, 256); const z = .62, h = c.h; x.translate(768, 172); x.rotate(Math.PI + h); x.scale(z, z); x.lineWidth = 20; x.lineJoin = 'round'; for (const [w, col] of [[24, '#2a3442'], [15, '#dfe6ee']]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); let on = 0; const i0 = Math.floor(c.s / track.ds); for (let k = -110; k <= 130; k += 3) { const i = track.ix(i0 + k); x.lineTo(track.X[i] - c.x, track.Z[i] - c.z); } x.stroke(); } for (const r of game.rivals) { x.fillStyle = '#ff9a2e'; x.beginPath(); x.arc(r.x - c.x, r.z - c.z, 11, 0, 7); x.fill(); } x.restore(); x.fillStyle = '#ff2d2d'; x.beginPath(); x.moveTo(768, 156); x.lineTo(781, 188); x.lineTo(768, 180); x.lineTo(755, 188); x.fill(); x.fillStyle = '#05070bcc'; x.fillRect(512, 0, 512, 40); x.fillStyle = '#e6ebf0'; x.font = '600 26px ' + F; x.textAlign = 'center'; x.fillText(`${LOC.place}   Lap ${clamp(game.lapNow || 1, 1, game.laps || 1)}/${game.laps || 1}`, 768, 21);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.cv);
  },
  mirror() { // real view to the rear, flipped in the shader
    const c = player, sh = Math.sin(c.h), ch = Math.cos(c.h), T = c.tum ? Roll.mat(c) : Base(c), z = Rev.clear(-.95, 1.0), e = M4.pt(T, [0, 1.12, z]), m = this.mir, vp = M4.mul(M4.persp(.30, m.w / m.h, .08, Land.on ? 4000 : 1200), M4.look(Land.up(e), Land.up(M4.pt(T, [0, 1.12 - .14, z - 10])), [T[4], T[5], T[6]])); gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.clear(gl.DEPTH_BUFFER_BIT); world(vp, e, 2, c, 160); glows(vp, e, [-ch, 0, sh], [0, 1, 0], false);
  },
  draw(vp, eye) {
    const g = this.get(), I = player.int || {}, ac = I.acc ? hexLin(I.acc) : player.cal; U.f('uInside', 1); U.v3('uInt', I.col ? hexLin(I.col).map(v => v * .55 + .004) : [.019, .018, .020]); U.v3('uAcc', ac); U.v3('uAmb', I.amb ? hexLin(I.amb).map(v => v * .85) : [.55, .05, .04]); U.v3('uEyeP', this.eye(player.M)); U.f('uFill', game.state === 'garage' ? 1.1 : .10); U.tex('uScr', this.tex, 4); U.tex('uMir', this.mir.tex, 5); U.f('uScale', 1); U.m4('uM', player.mx.body); draw(g.body);
    U.f('uInside', 2); const a = clamp(player.steer * 7 + player.kick * 5, -2.6, 2.6); U.m4('uM', M4.mul(M4.mul(player.mx.body, M4.trs(g.wc, 0, -.36)), M4.trs([0, 0, 0], 0, 0, -a))); draw(g.wheel);
  },
  // ---- skid marks: ring buffer of road decals ----
  skids() { const N = this.SN = 2400, ix = []; for (let i = 0; i < N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); this.sk = mesh([4], new Float32Array(N * 16), ix); this.clearSkids(); },
  clearSkids() { this.si = 0; this.sc = 0; if (this.sk) { gl.bindBuffer(gl.ARRAY_BUFFER, this.sk.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.SN * 16), gl.DYNAMIC_DRAW); } this.last = {}; },
  mark(id, x, z, nx, nz, w, a) { const q = [x - nx * w, z - nz * w, x + nx * w, z + nz * w, a], p = this.last[id]; if (p && a > .02) { const d = Math.hypot(x - (p[0] + p[2]) / 2, z - (p[1] + p[3]) / 2); if (d < .28) return; if (d < 5) { gl.bindBuffer(gl.ARRAY_BUFFER, this.sk.vb); gl.bufferSubData(gl.ARRAY_BUFFER, this.si * 64, new Float32Array([p[0], .006, p[1], p[4], p[2], .006, p[3], p[4], q[0], .006, q[1], a, q[2], .006, q[3], a])); this.si = (this.si + 1) % this.SN; this.sc = Math.min(this.SN, this.sc + 1); } } this.last[id] = a > .02 ? q : null; },
  drawSkids(vp, eye) { if (!this.sc) return; gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6); gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); use(P.skid); U.m4('uVP', vp); U.tex('uNoise', tex.noise, 0); gl.bindVertexArray(this.sk.vao); gl.drawElements(gl.TRIANGLES, this.sc * 6, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); }
};
SH.skid = [`layout(location=0) in vec4 a; uniform mat4 uVP; out vec3 P; out float A; void main(){P=a.xyz;A=a.w;gl_Position=uVP*vec4(a.xyz,1);}`, `in vec3 P; in float A; out vec4 O; uniform sampler2D uNoise; void main(){float n=texture(uNoise,P.xz*1.7).b;O=vec4(0,0,0,A*(.55+.45*n));}`];

// ---- drifting: accelerate + brake + steer ----
const Drift = {
  on: 0, lv: 0, dir: 0, pts: 0, best: 0, total: 0, tEnd: 0,
  reset() { Object.assign(this, { on: 0, lv: 0, dir: 0, pts: 0, total: 0, tEnd: 0 }); },
  input(t, b, s, dt) {
    const c = player, be = c.u > 4 ? Math.atan2(c.v, c.u) : 0, both = t > .3 && b > .3 && !c.tum; if (both && s && c.u > 8) { this.on = 1; this.dir = Math.sign(s); } else if (!both || c.u < 5) this.on = 0;
    this.lv = clamp(this.lv + (this.on ? dt * 6 : -dt * 2.2), 0, 1); this.want = this.on ? -this.dir * (s ? .50 + .10 * Math.abs(s) : .26) : 0; this.beta = be; return this.lv;
  },
  score(dt) {
    const c = player, a = Math.abs(c.u > 4 ? Math.atan2(c.v, c.u) : 0), live = a > .20 && !c.tum && c.speed > 8 && !game.wrong; if (c.hit > 1.5 && this.pts) { hint('Drift lost', 1.2); this.pts = 0; this.tEnd = 0; }
    if (live) { this.pts += dt * a * c.speed * 14; this.tEnd = .9; } else if (this.tEnd > 0 && (this.tEnd -= dt) <= 0 && this.pts) { if (this.pts > 60) { this.total += this.pts; hint(`Drift +${Math.round(this.pts)}`, 1.4); const k = 'drift-' + CITY; if (this.pts > store.get(k, 0)) store.set(k, Math.round(this.pts)); } this.pts = 0; }
    const e = $('drift'), s = this.pts > 25 ? `<b>${Math.round(this.pts)}</b> ${Math.round(a * 57.3)}°` : ''; if (s !== this.h) { e.innerHTML = this.h = s; }
  },
  marks() { for (const c of cars) { const dr = c !== player && !c.wild_; if (dr && !(Math.abs(c.da || 0) > .13) || c.tum || c.y > .1 || dr && Math.hypot(c.x - player.x, c.z - player.z) > 130) continue; const sh = Math.sin(c.h), ch = Math.cos(c.h), tr = dr ? c.tv : Math.atan2(c.u * sh + c.v * ch, c.u * ch - c.v * sh), nx = Math.cos(tr), nz = -Math.sin(tr); for (let i = 0; i < 4; i++) { const f = i < 2, l = i % 2 ? -1 : 1, M = c.M, z = f ? M.axF : M.axR, x = l * (f ? M.trF : M.trR), sl = c.slip[i], a = c.speed > 3 ? clamp((sl - 1.35) * .5, 0, .62) : 0; Cabin.mark((c.name || 'p') + i, c.x + sh * z + ch * x, c.z + ch * z - sh * x, nx, nz, f ? .115 : .145, a); } } }
};
