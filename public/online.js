// Racing friends: everyone in a room sends where their own car is, and draws the others from what they send.
'use strict';
// two ways to reach the others: the live room of a shared Claude page, or the game's own small server
const Link = {
  async open(code, hear) { return window.claude && claude.use ? this.room(code, hear) : this.sock(code, hear); },
  async room(code, hear) {
    const r = await Promise.race([claude.use('room'), new Promise(q => setTimeout(() => q(null), 15000))]); if (!r) throw new Error('off'); const N = await r.join('nm-' + code.toLowerCase()); let dead = 0; const lost = () => { if (!dead) hear(null); };
    N.onPeers(c => { let me = ''; const L = []; for (const p of c.peers) { if (p.kind !== 'viewer') continue; if (p.sameTab) me = p.peer; L.push([p.peer, p.presence || {}]); } if (me) this.me = me; hear(L); }, lost);
    return { me: () => this.me, set: p => N.presence(p).catch(() => {}), leave: () => { dead = 1; N.leave().catch(() => {}); } };
  },
  url() { const s = window.NM_SERVER || ''; return s ? s.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws' : /^http/.test(location.protocol) ? location.origin.replace(/^http/, 'ws') + '/ws' : ''; },
  sock(code, hear) {
    return new Promise((ok, no) => {
      const u = this.url(); if (!u) return no(new Error('off')); const M = new Map(), mine = {}; let me = '', ws, dead = 0, tries = 0, dirty = 0, up = 0, due = 0; const tell = () => { if (!due) { due = 1; queueMicrotask(() => { due = 0; if (me) hear([...M]); }); } };
      const L = { me: () => me, set: p => { for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; M.set(me, { ...mine }); dirty = Object.assign(dirty || {}, p); tell(); }, leave: () => { dead = 1; clearInterval(tm); try { ws.close(); } catch (e) {} } };
      const tm = setInterval(() => { if (dirty && up && ws.bufferedAmount < 20000) { ws.send(JSON.stringify(dirty)); dirty = 0; } }, 33);
      const dial = () => { ws = new WebSocket(u + '?room=' + encodeURIComponent(code.toLowerCase()) + (me ? '&id=' + me : '')); const late = setTimeout(() => { try { ws.close(); } catch (e) {} }, 12000);
        ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } if (d.full) { dead = 1; clearInterval(tm); return no(new Error('full')); } if (d.you) { clearTimeout(late); M.clear(); const first = !me; me = d.you; up = 1; tries = 0; for (const [k, v] of d.all || []) M.set(k, v); M.set(me, { ...mine }); if (!first) dirty = { ...mine }; if (first) ok(L); } else if (d.id) { if (d.bye) M.delete(d.id); else { const o = { ...(M.get(d.id) || {}) }; for (const k in d.p) if (d.p[k] === null) delete o[k]; else o[k] = d.p[k]; M.set(d.id, o); } } tell(); };
        ws.onclose = () => { clearTimeout(late); up = 0; if (dead) return; if (++tries > (me ? 8 : 2)) { dead = 1; clearInterval(tm); return me ? hear(null) : no(new Error('off')); } setTimeout(dial, me ? 700 * tries : 400); }; ws.onerror = () => {}; }; dial();
    });
  }
};
const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
class NetCar extends Car { // drawn from another player's messages, guessed forward to now
  constructor(id, p) { const c = p.car || {}, mi = ORDER.includes(c.m) ? c.m : 0, hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? hexLin(v) : null, u = {}; for (const k of ['engine', 'box', 'brake', 'tyre']) u[k] = Math.round(num(c.u && c.u[k], 0, MAXL)); const base = paintOf(Math.round(num(c.p, 0, PAINTS.length - 1))), l = c.l || {};
    super(mi, { ...base, sp: tune(mi, u), net: id }); this.name = Net.name(p); const P = hex(l.paint); if (P) this.paint = P; if (FIN[l.fin]) this.fin = FIN[l.fin]; this.roofc = hex(l.roof); this.rimc = hex(l.rimc); this.glow = hex(l.glow); if (hex(l.cal)) this.cal = hex(l.cal); this.rim = MODELS[mi].front ? 1 : 0; this.aggr = 0; this.skill = 1; this.e = [0, 0, 0]; }
  ai() {}
  check(q, T) { // fair play: each phone checks the others for impossible driving; three strikes and the car no longer counts
    const VMAX = 125, L = this.chk, f = q[13] | 0; this.strikes = Math.max(0, (this.strikes || 0) - (L ? (T - L.T) / 20 : 0)); this.chk = { T, x: q[1], z: q[2], p: q[11] };
    if (!L || T <= L.T || f & 12) return; const dt = Math.min(T - L.T, 5), far = Math.hypot(q[1] - L.x, q[2] - L.z), ahead = q[11] - L.p;
    let bad = Math.abs(q[4]) > VMAX * 1.1 ? 1 : 0; if (far > VMAX * dt + 30 && ahead > 30) bad = 1.5; // a teleport forward along the track, or a speed no car has
    if (bad) this.strike(bad); }
  strike(n) { if (this.cheat) return; this.strikes = (this.strikes || 0) + n; if (this.strikes >= 3) { this.cheat = 1; this.name = Net.name({ n: this.name }).slice(0, 14) + ' (not counted)'; this.fin_ = 0; if (game.state === 'race') hint(this.name.replace(' (not counted)', '') + ' was caught cheating and is not counted', 3); } }
  take(a, now) { if (!Array.isArray(a) || a.length < 18 || this.k0 === a[0]) return; this.k0 = a[0]; const T = num(a[0], 0, 1e9), q = a.map(v => num(v, -1e7, 1e7)); this.check(q, T);
    // smooth play: keep the last second of updates and draw the car a little in the past, between two real updates
    const B = this.buf || (this.buf = []); if (B.length && T <= B[B.length - 1].T) { if (B.some(s => s.T === T)) return; } B.push({ T, q }); B.sort((x, y) => x.T - y.T); while (B.length > 40 || B.length > 2 && B[B.length - 1].T - B[0].T > 1.5) B.shift();
    const W = this.ow || (this.ow = []); W.push([now, now - T]); while (W.length && now - W[0][0] > 3) W.shift(); let m = 1e9; for (const w of W) m = Math.min(m, w[1]); const late = W.map(w => w[1] - m).sort((x, y) => x - y), J = late[Math.floor(late.length * .95)] || 0;
    this.oT = m; this.dT = clamp(J + .035, .06, .35); if (this.oS === undefined) { this.oS = m; this.dS = this.dT; }
    this.q = B[B.length - 1].q; this.T = B[B.length - 1].T; this.rx = now; }
  vel(q) { const h = q[3], u = q[4], v = q[5]; return [u * Math.sin(h) + v * Math.cos(h), u * Math.cos(h) - v * Math.sin(h)]; }
  sample(now, dt) { // where the car was a moment ago: between two updates (smooth curve), or a short guess ahead if updates are late
    this.oS += clamp(this.oT - this.oS, -dt * .05, dt * .05); this.dS += clamp(this.dT - this.dS, -dt * .08, dt * .08); const B = this.buf, rt = now - this.oS - this.dS; let i = B.length - 1; while (i > 0 && B[i - 1].T > rt) i--;
    const N = B[B.length - 1]; if (rt >= N.T || B.length < 2) { const q = N.q, t = clamp(rt - N.T, 0, .35), h = q[3], r = clamp(q[6], -2, 2), m = h + r * t / 2, u = q[4], v = q[5]; const qi = q.slice(); qi[1] = q[1] + (u * Math.sin(m) + v * Math.cos(m)) * t; qi[2] = q[2] + (u * Math.cos(m) - v * Math.sin(m)) * t; qi[3] = h + r * t; qi[11] = q[11] + u * t; return qi; }
    const A = B[Math.max(0, i - 1)], C = B[i]; if (rt <= A.T) return A.q.slice(); const span = Math.max(.001, C.T - A.T), s = clamp((rt - A.T) / span, 0, 1), s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2, va = this.vel(A.q), vc = this.vel(C.q);
    const qi = A.q.map((v, k) => v + (C.q[k] - v) * s); if (Math.hypot(C.q[1] - A.q[1], C.q[2] - A.q[2]) < 60) { qi[1] = h00 * A.q[1] + h10 * va[0] * span + h01 * C.q[1] + h11 * vc[0] * span; qi[2] = h00 * A.q[2] + h10 * va[1] * span + h01 * C.q[2] + h11 * vc[1] * span; } else if (s >= .5) { qi[1] = C.q[1]; qi[2] = C.q[2]; }
    qi[3] = A.q[3] + track.wrap(C.q[3] - A.q[3]) * s; qi[13] = C.q[13]; return qi; }
  go(dt, now) {
    if (!this.q || !this.buf) return; const qi = this.qi = this.sample(now, dt), q = qi, f = this.q[13] | 0, lead = Math.min((this.dS || 0) + .05, .35), w = this.vel(qi), r = clamp(qi[6], -2, 2); // drawn ahead by the smoothing delay, along its own smooth speed
    if (!(f & 4) && Math.abs(qi[4]) < 130) { qi[1] += w[0] * lead; qi[2] += w[1] * lead; qi[3] += r * lead; qi[11] += qi[4] * lead; } this.X = qi[1]; this.Z = qi[2]; this.Hd = qi[3];
    const fast = !(f & 4) && now - this.rx < 1.5; this.x = this.X; this.z = this.Z; this.h = this.Hd; this.u = fast ? q[4] : 0; this.v = fast ? q[5] : 0; this.r = fast ? q[6] : 0; const far = this.s === undefined || Math.abs(track.near(this.x, this.z, this.s).d) > 30, n = track.near(this.x, this.z, far ? undefined : this.s); this.s = n.s; this.d = this.lat = n.d; this.th = n.h;
    this.prog = this.cheat ? -1e6 : q[11]; this.steer = clamp(q[10], -.7, .7); this.brk = f & 1 ? 1 : 0; this.gear = f & 2 ? -1 : Math.max(1, Math.min(this.sp.gears.length, 1 + Math.floor(Math.abs(q[4]) / 12))); this.thr = clamp(q[17], 0, 1); this.rpm = 1500 + (Math.abs(q[4]) % 12) / 12 * this.sp.red * .55 + this.thr * this.sp.red * .3;
    for (let i = 0; i < 4; i++) { this.w[i] = q[4] / (i < 2 ? this.M.rF : this.M.rR); this.ang[i] = (this.ang[i] + this.w[i] * dt) % 6.28318; } if (f & 32 || now - this.rx > 3) this.ghost = game.t + .25;
    if (f & 4 && !this.out) { this.out = game.time + .001; this.goneAt = game.t + 8; } if (!(f & 4) && this.out && !this.left) { this.out = 0; this.gone = 0; } this.gone = this.left || f & 8 || this.out && game.t > this.goneAt ? 1 : 0; this.pin();
  }
  pin() { // whatever the local world did to this car, its owner decides
    if (!this.q) return; const q = this.qi || this.q, f = this.q[13] | 0, D = this.dm; this.x = this.X; this.z = this.Z; this.h = this.Hd; this.y = Math.max(0, q[7]); this.roll = clamp(q[8], -.6, .6); this.pitch = clamp(q[9], -.6, .6); this.gp = 0; this.vy = 0; this.air = 0; this.leap = null; this.tum = f & 64 ? { y: clamp(q[15], 0, 20), a: q[14], w: 0, t: 0, rest: 0, hit: 0, turn: 0, dir: 1, net: 1, vy: 0 } : null;
    this.pose = f & 128 ? M4.trs([this.x, q[16], this.z], this.h, this.pitch, this.roll) : null; this.sea = 0; this.rig = null; D.hp = clamp(q[12], .07, 1); D.failed = 0; D.failT = 0; D.leak = 0; if (!this.out) this.off = 0; this.wild_ = 0;
  }
}
const Net = {
  r: null, live: 0, ps: new Map(), cars: [], code: '', k: 0, hold: 0, sent: 0, slot: 0,
  now: () => performance.now() / 1000,
  name(p) { return String((p && p.n) || 'Player').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14) || 'Player'; },
  init() {
    const D = $('on'); $('onl').onclick = () => { Phone.ask(); this.draw(); D.showModal(); if (!this.r) $('omk').focus(); }; $('ox').onclick = () => D.close(); $('onn').value = store.get('nick', ''); const keep = () => { store.set('nick', $('onn').value.trim().slice(0, 14)); };
    $('onn').onchange = keep; $('omk').onclick = () => { keep(); Phone.ask(); let c = ''; const r = new Uint32Array(5); crypto.getRandomValues(r); for (const v of r) c += 'ABCDEFGHJKMNPQRSTUVWXYZ'[v % 23]; this.enter(c, 1); }; $('ojn').onclick = () => { keep(); Phone.ask(); const c = $('occ').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 5) return this.say('The room code has 5 letters.'); this.enter(c, 0); }; $('occ').onkeydown = e => { if (e.key === 'Enter') $('ojn').click(); e.stopPropagation(); }; $('onn').onkeydown = e => e.stopPropagation();
    $('olv').onclick = () => { this.leave(); this.draw(); }; $('ogo').onclick = () => this.start(); for (const id of ['oci', 'ola', 'oti', 'owx', 'owr']) $(id).onchange = () => { if (this.host()) this.set({ cf: this.read() }); }; $('oci').innerHTML = OPEN_CITIES.map(k => `<option value="${k}">${LOCS[k].name}</option>`).join('');
    $('ocp').onclick = () => { try { navigator.clipboard.writeText(this.code).then(() => { $('ocp').textContent = 'Copied'; setTimeout(() => $('ocp').textContent = 'Copy code', 1400); }).catch(() => {}); } catch (e) {} }; addEventListener('pagehide', () => this.leave());
    setInterval(() => this.tick(), 120);
  },
  say(t) { $('omsg').textContent = t; },
  read() { return { c: $('oci').value, l: +$('ola').value, d: +$('oti').value, w: +$('owx').value, s: Sky.season, r: +$('owr').value }; },
  conf(c) { return c && OPEN_CITIES.includes(c.c) ? { c: c.c, l: Math.round(num(c.l, 1, 9, 1)), d: Math.round(num(c.d, 0, 2, 1)), w: Math.round(num(c.w, 0, 2, 0)), s: Math.round(num(c.s, 0, 3, 1)), r: c.r === 0 ? 0 : 1 } : null; }, // r: the host's rule for wrecks, 1 back on the road, 0 out of the race
  me() { return this.r ? this.r.me() : ''; }, mine() { return this.ps.get(this.me()) || {}; }, set(p) { if (this.r) this.r.set(p); },
  // the one who made the room leads it; if they go, the next one does
  lead() { let a = '', b = ''; for (const [k, p] of this.ps) { if (p.h && (!a || k < a)) a = k; if (!b || k < b) b = k; } return a || b; }, host() { return this.r && this.lead() === this.me(); },
  car() { if (!G.owns(game.mi)) { game.mi = 0; newPlayer(); showCar(); } const l = G.look(game.mi), o = {}; for (const k of ['paint', 'fin', 'roof', 'rimc', 'cal', 'glow']) if (l[k]) o[k] = l[k]; const u = G.up(game.mi); return { m: game.mi, p: paintIx(game.mi), u: { engine: u.engine | 0, box: u.box | 0, brake: u.brake | 0, tyre: u.tyre | 0 }, l: o }; },
  async enter(code, mk) {
    if (this.busy) return; this.busy = 1; this.say(mk ? 'Making the room…' : 'Joining…'); $('omk').disabled = $('ojn').disabled = true;
    try { this.ps = new Map(); const r = await Link.open(code, L => this.hear(L)); this.r = r; this.code = code; this.k = 0; this.ready = ''; $('oci').value = CITY; $('ola').value = [...$('ola').options].some(o => o.value === $('laps').value) ? $('laps').value : '1'; $('oti').value = Sky.day; $('owx').value = Sky.wx; this.set({ n: this.name({ n: $('onn').value }), car: this.car(), ...(mk ? { h: 1, cf: this.read() } : {}) }); this.say(''); this.t0 = this.now(); }
    catch (e) { this.r = null; const m = String(e && e.message); this.say(m === 'full' ? 'That room is full.' : window.claude ? 'Could not connect. Sign in to Claude, check that the game is shared with you, and try again.' : 'Could not reach the game server. Check the internet and try again.'); }
    this.busy = 0; $('omk').disabled = $('ojn').disabled = false; this.draw();
  },
  leave() { if (this.r) { try { this.r.leave(); } catch (e) {} } this.r = null; this.ps = new Map(); this.live = 0; this.cars = []; this.hold = 0; $('tags').replaceChildren(); },
  hear(L) { if (!L) { if (this.r) { const l = this.live; this.leave(); this.live = 0; if (l) hint('Lost the connection to the room', 4); this.say('Lost the connection to the room.'); this.draw(); } return; } this.ps = new Map(L); const t = this.now(); for (const c of this.cars) { const p = this.ps.get(c.net); if (!p) { if (!c.left && this.live) { c.left = 1; c.out = c.fin_ ? 0 : game.time + .001; c.gone = 1; if (game.state === 'race') hint(c.name + ' left the race', 2.4); } continue; } if (p.rk !== this.k) continue; c.take(p.s, t); if (typeof p.fin === 'number' && p.fin > 0 && !c.fin_ && !c.cheat) { const need = game.laps * track.len, fast = need / 95, near = c.chk && c.chk.p > need - 450; if (p.fin < fast || !near) c.strike(3); else c.fin_ = p.fin; } } if (!this.dq) { this.dq = 1; setTimeout(() => { this.dq = 0; this.draw(); }, 200); } },
  list() { return [...this.ps].sort((a, b) => (a[0] === this.lead() ? -1 : b[0] === this.lead() ? 1 : a[0] < b[0] ? -1 : 1)).slice(0, 8); },
  key: c => [c.c, c.d, c.w, c.s].join(),
  async tick() { // lobby: take over the leader's settings, then wait for the start
    if (!this.r || this.doing || !game.ready) return; const L = this.ps.get(this.lead()), me = this.mine(); if (!L) return; let c = this.conf(L.cf); if (this.host() && !c) { this.set({ cf: this.read(), h: 1 }); return; } if (!c) return; if (this.host() && !me.h) this.set({ h: 1 });
    if (!this.live && game.state === 'menu' && !game.busy) {
      if (this.ready !== this.key(c)) { this.doing = 1; try { if (c.c !== CITY) await switchCity(c.c); if (Sky.season !== c.s || Sky.wx !== c.w || Sky.day !== c.d) { Sky.season = c.s; Sky.wx = c.w; Sky.day = c.d; Sky.apply(); } } finally { this.doing = 0; } if (CITY === c.c) { this.ready = this.key(c); this.set({ ci: this.ready }); } return; }
      const cr = this.car(), j = JSON.stringify(cr); if (j !== this.cj) { this.cj = j; this.set({ car: cr }); } const g = L.go;
      if (g && typeof g.k === 'number' && g.k !== this.k && !g.f && Array.isArray(g.g) && g.g.includes(this.me()) && this.ready === this.key(c)) this.begin(g, c);
    }
    if (this.live && this.hold) { const g = L.go; if (this.host()) { const W = g.g.filter(k => this.ps.has(k)), ok = W.every(k => this.ps.get(k).rk === this.k); if ((ok || this.now() - this.t1 > 15) && !g.f) this.set({ go: { ...g, f: 1 } }); } if (g && g.k === this.k && g.f || this.now() - this.t1 > 22) { this.hold = 0; game.tc = 0; game.goAt = 5; hint(''); } }
    if (this.live && game.state === 'done') this.board();
  },
  start() { if (!this.host()) return; const L = this.list(), c = this.conf(this.mine().cf); if (!c || L.some(([, p]) => p.ci !== this.key(c))) return; this.set({ go: { k: Date.now() % 1e9, g: L.map(q => q[0]), f: 0 } }); },
  begin(g, c) { this.rule = c.r;
    this.k = g.k; this.live = 1; this.hold = 1; this.t1 = this.now(); this.slot = g.g.indexOf(this.me()); if (this.r) this.set({ s: null, fin: null, rk: this.k }); $('on').close(); $('dh').close(); if ($('cl').open) $('cl').close(); $('laps').value = [...$('laps').options].some(o => +o.value === c.l) ? c.l : 1; this.cars = [];
    g.g.slice(0, 8).forEach((id, i) => { if (id === this.me()) return; const p = this.ps.get(id); if (!p) return; const r = new NetCar(id, p); r.slot = i; r.ty = 0; this.cars.push(r); }); startRace(); game.laps = c.l; hint('Waiting for the others', 60); $('tags').replaceChildren(...this.cars.map(r => { const b = document.createElement('b'); b.textContent = r.name; r.tag = b; b.hidden = true; return b; }));
  },
  step(dt) { // before the physics: put the others where they are, and say where this car is
    if (!this.live || Win.z) return; const t = this.now(); for (const c of this.cars) if (!c.left) c.go(dt, t); if (t - this.sent > 1 / 16) { this.sent = t; this.send(t); }
  },
  pin() { if (this.live && !Win.z) for (const c of this.cars) c.pin(); },
  send(t) {
    const c = player, R = (v, k = 100) => Math.round((v || 0) * k) / k, m = c.tum, f = (c.brk > .05 ? 1 : 0) | (c.gear === -1 ? 2 : 0) | (c.out ? 4 : 0) | (c.sea || c.rig || c.gone ? 8 : 0) | (c.ghost > game.t ? 32 : 0) | (m ? 64 : 0) | (c.pose && !c.sea ? 128 : 0), pit = c.pose ? Math.asin(clamp(-c.pose[9], -1, 1)) : c.pitch + (c.gp || 0);
    this.set({ s: [R(t, 1000), R(c.x), R(c.z), R(c.h, 1000), R(c.u), R(c.v), R(c.r, 1000), R(c.y), R(c.roll, 1000), R(pit, 1000), R(c.steer, 1000), R(c.prog, 10), R(c.dm.hp, 1000), f, m ? R(m.tip ? m.A * (m.dir || 1) : m.a, 1000) : 0, m ? R(m.y) : 0, c.pose ? R(c.pose[13]) : 0, R(c.thr)], ...(c.fin_ && !c.out && this.mine().fin !== R(c.fin_, 1000) ? { fin: R(c.fin_, 1000) } : {}) });
  },
  board() { // the result list fills in as the others come home
    const T = document.querySelector('#res table'); if (!T) return; const rk = c => c.cheat ? 2e9 : c.left || c.out ? 1e9 - (c.out || 0) : c.fin_ || 1e7 - c.prog, all = [player, ...this.cars].sort((a, b) => rk(a) - rk(b)), k = all.map(c => [c.name, c.fin_ | 0, c.out | 0, c.left, c.cheat | 0].join()).join(); if (k === this.bk && T.dataset.n) return; this.bk = k; T.dataset.n = 1; T.replaceChildren(); const g = all[0].fin_ || 0;
    all.forEach((c, i) => { const r = T.insertRow(); if (c === player) r.className = 'me'; r.insertCell().textContent = `${i + 1}  ${c === player ? 'You' : c.name}`; r.insertCell().textContent = c.M.name; r.insertCell().textContent = c.cheat ? 'Not counted' : c.left ? 'Left' : c.out ? 'Out' : c.fin_ ? (i ? `+${Math.max(c.fin_ - g, .01).toFixed(2)}` : fmt(c.fin_)) : 'Still racing'; }); if (!player.out) { const i = all.indexOf(player); $('dt').textContent = i ? `Finished ${i + 1}${['th', 'st', 'nd', 'rd'][i + 1] || 'th'}` : 'You won'; }
  },
  back() { this.live = 0; this.cars = []; this.hold = 0; $('tags').replaceChildren(); toMenu(); if (this.r) { this.set({ s: null }); this.draw(); $('on').showModal(); } },
  hud() { // names over the other cars
    if (!this.live || !lastVP) return; const w = innerWidth, h = innerHeight; for (const c of this.cars) { if (!c.tag) continue; const d = Math.hypot(c.x - view.eye[0], c.z - view.eye[2]); let on = !c.gone && c.q && d > 5 && d < 260 && !Fly.on && !Fix.asking; if (on) { const y = (c.pose ? c.pose[13] : Land.h(c.x, c.z) + (c.y || 0)) + 1.75, V = lastVP, W = V[3] * c.x + V[7] * y + V[11] * c.z + V[15]; if (W < 1) on = false; else { const X = (V[0] * c.x + V[4] * y + V[8] * c.z + V[12]) / W, Y = (V[1] * c.x + V[5] * y + V[9] * c.z + V[13]) / W; if (Math.abs(X) > 1.1 || Math.abs(Y) > 1) on = false; else c.tag.style.transform = `translate(${((X * .5 + .5) * w).toFixed(1)}px,${((.5 - Y * .5) * h).toFixed(1)}px) translate(-50%,-130%) scale(${clamp(28 / d, .62, 1).toFixed(2)})`; } } if (c.tag.hidden === !!on) c.tag.hidden = !on; }
  },
  draw() {
    const inn = !!this.r; $('o1').hidden = inn; $('o2').hidden = $('olv').hidden = !inn; if (!inn) return; const H = this.host(), L = this.list(), c = this.conf((this.ps.get(this.lead()) || {}).cf), wait = c ? L.filter(([, p]) => p.ci !== this.key(c)) : L; $('ocode').textContent = this.code; $('opl').replaceChildren(...L.map(([k, p]) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = this.name(p) + (k === this.me() ? ' (you)' : ''); const m = p.car && ORDER.includes(p.car.m) ? MODELS[p.car.m].name : ''; s.textContent = [m, k === this.lead() ? 'Host' : '', c && p.ci !== this.key(c) ? 'Loading' : 'Ready'].filter(Boolean).join(', '); li.append(b, s); return li; }));
    for (const id of ['oci', 'ola', 'oti', 'owx', 'owr']) $(id).disabled = !H; if (c && !H) { $('oci').value = c.c; $('ola').value = c.l; $('oti').value = c.d; $('owx').value = c.w; $('owr').value = c.r; } $('ogo').hidden = !H; $('ogo').disabled = !!wait.length || !c; $('ogo').textContent = L.length > 1 ? 'Start race' : 'Start alone'; $('ost').textContent = wait.length && c ? 'Loading the map…' : H ? (L.length > 1 ? `${L.length} players are ready.` : 'Give the code to your friends. Up to 8 can race.') : 'Waiting for the host to start.';
  }
};
