// Before the race: a drone film. Over the sights of the map, down to the grid, along the cars, and into place behind yours.
'use strict';
const Fly = {
  on: 0, peek: 0, i: 0, t: 0, s: 0, L: [],
  sm: x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)),
  // each shot: seconds, caption, line under it, where the drone starts and ends, and what it looks at. Points are [along the road, across, height]
  shots(all) {
    const T = track, L = [], st = k => Stunt.list.find(z => z.kind === k), add = (d, n, sub, a, b, la, lb, o = {}) => L.push({ d, n, sub, a, b, la, lb, ...o }), br = T.bridges[0], z = Tube.z, city = !Land.on && Grand.list.length && !all;
    if (br && br[1] - br[0] > 500) { const m = br[0] + 330; add(city ? 2.5 : 3.0, 'Harbor bridge', 'Over a kilometre of steel across the water', [m - 70, 74, 15], [m + 60, 46, 33], [m + 90, 0, 9], [m + 260, 0, 8], { roll: -.10 }); }
    if (Land.on) this.coast(add); else if (city) this.city(add); else { let best = null; for (let s = 300; s < T.len - 300; s += 6) { if (inTun(s) || T.br(s) || Math.abs(T.at(s).k) > .004 || T.bridges.some(b => s > b[0] - 150 && s < b[1] + 150)) continue; const p = T.pos(s, 0); if (Metro.near(p[0], p[1]) < 5) { best = s; break; } } if (best !== null) add(2.6, 'The Loop', 'Duck under the elevated railway', [best - 105, -5, 34], [best - 22, 3, 13], [best + 10, 0, 9], [best + 60, 0, 7], { roll: .08 }); }
    const b = st('boxes'); if (b && !city) add(2.6, 'Container run', 'Two gaps between the boxes', [b.s - 34, -9, 19], [b.s + 62, -7.5, 7.5], [b.s + 44, 5, 2], [b.s + 108, 5, 2.4], { roll: -.07 });
    if (z && !city) { add(1.7, 'Monsoon Street subway', 'You share the road with the trains', [z.t0 - 78, 5, 19], [z.t0 - 6, 0, 3.6], [z.t0, 0, 5.5], [z.t0 + 60, 0, 3], { e: x => x * x }); add(2.5, 'Monsoon Street subway', 'You share the road with the trains', [z.m - 52, -5, 2.0], [z.m - 12, -1.5, 2.5], [z.m - 14, 8, 2.2], [z.m + 22, 8, 2.0], { go: () => { Tube.go(1); Tube.run.halt = false; Tube.run.v = 17; Tube.run.q = Tube.mid - 34; }, roll: .03 }); }
    const u = st('bus'); if (u && !city) add(2.6, 'Bus jump', 'Clear all seven', [u.s - 36, -8.5, 6], [u.s + 34, -9, 15], [u.s + 26, 5, 3.4], [u.s + 44, 5.6, 2], { roll: .08 });
    const n = game.rivals.length, tail = player.prog, me = n + 1, th = ['th', 'st', 'nd', 'rd'][me % 10 < 4 && (me < 11 || me > 13) ? me % 10 : 0] || 'th', g = 1; // the grid
    add(2.9, 'Starting grid', n ? `${n + 1} cars, ${game.laps} ${game.laps > 1 ? 'laps' : 'lap'}` : 'Just you and the clock', [96, -6, 46], [11, 0, 2.4], [0, 0, 2], [-26, 0, .8], { grid: 1, roll: .10, e: x => 1 - (1 - x) ** 2.2 });
    if (n > 1) add(Math.min(3.4, 1.5 + n * .2), 'Starting grid', `${n + 1} cars, ${game.laps} ${game.laps > 1 ? 'laps' : 'lap'}`, [3, 0, 1.15], [tail + 13, 0, 1.15], [-9, -1.6, .75], [tail - 3, player.d * .6, .75], { grid: 1, e: x => x * .55 + .45 * x * x * (3 - 2 * x), fov: 1.0 });
    this.pos = n ? me + th : 'You'; $('fyy').hidden = !n; L.push({ d: 3.0, n: player.M.name, sub: n ? `You start ${me}${th} of ${n + 1}` : 'Good luck', me: 1, grid: 1 }); return L;
  },
  city(add) { // the sights of Chicago, one after another
    const T = track, G = k => Grand.list.find(q => q.k === k), e = x => x * .7 + .3 * Land.sm(x), S = (k, d, n, sub, f, o = {}) => { const q = G(k); if (q) add(d, n, sub, ...f(q.s, q.g), { e, ...o }); }, t = T.near(-212, 1718);
    S('lagoon', 2.9, 'The palace museum', 'A copper dome, upside down in the lagoon', (s, g) => [[s - 58, g * 17, 2.8], [s - 24, g * 20, 3.6], [s + 8, g * 84, 9], [s, g * 90, 13]], { roll: .05 });
    S('art', 2.4, 'The art museum', 'Two bronze lions guard the steps', (s, g) => [[s - 19.5, g * 13.5, 2.6], [s - 8, g * 14, 3.2], [s - 12.6, g * 21, 4.2], [s - 11, g * 24, 5.6]], { fov: .8 });
    S('beacon', 2.6, 'The Beacon', 'Two old towers frame the avenue', (s) => [[s - 112, -5, 3], [s - 82, 2, 6], [s, 10, 34], [s - 3, 24, 84]], { fov: 1.2 });
    S('plaza', 2.6, 'Three Rings', 'Mirror steel that holds the whole skyline', (s, g) => [[s - 26, g * 24, 3], [s + 6, g * 27, 3.8], [s, g * 52, 7], [s, g * 52, 8]], { roll: .04 });
    S('water', 2.4, 'The water tower', 'The old stone tower that outlived the fire', (s, g) => [[s - 42, g * 2, 3], [s - 20, g * 9, 5], [s, g * 46, 18], [s, g * 48, 30]], { fov: 1.1 });
    S('twins', 2.5, 'The white palaces', 'Two terracotta towers and the arcade between', (s, g) => [[s - 64, g * -6, 4], [s - 26, g * -4, 6], [s, g * 34, 28], [s - 12, g * 34, 50]], { fov: 1.1 });
    if (G('trade')) add(2.5, 'The trade tower', 'It stands at the end of the street', [18060, -4, 78], [18110, 2, 104], [t.s, t.d, 96], [t.s, t.d, 112], { e });
  },
  coast(add) { // the Italian coast from the air
    const T = track, n = (x, z) => T.near(x, z).s, h = n(60, 0), v = n(2300, 0), w = n(1650, -1200), c = n(1230, 62), b = n(-1000, 98), m = n(500, -1030);
    add(3.2, 'Porto Sereno', 'The harbour, the old town and the railway arches', [h + 160, -190, 34], [h + 20, -120, 22], [h + 10, 120, 16], [h - 30, 150, 18], { roll: .05 });
    { const q = Monu.list[0], a = n(...[q.x, q.z]); add(2.6, 'San Teodoro', 'Five domes in gold and marble', [q.s + 46, 4, 11], [q.s - 8, 6, 19], [q.s, 50, 13], [q.s, 54, 17], { roll: -.05 }); add(2.4, 'Santa Vera', 'The striped cathedral of Borgo Alto', [4985 - 70, 2, 5], [4985 - 14, -4, 15], [4985, -44, 15], [4985, -60, 16], { roll: .05 }); }
    add(2.6, 'Cliff road', 'Climb along the edge, forty metres over the sea', [c - 190, -95, 16], [c - 30, -70, 12], [c + 20, 0, 0], [c + 130, 0, 4], { roll: -.08 });
    add(3.0, 'Stone bridge', 'Trains cross right beside you', [v - 170, -120, 6], [v - 30, -105, -4], [v + 10, 0, -8], [v + 60, 10, -4], { roll: .06, go: () => { const l = Rail.lines[1]; if (l) { l.t[0].x = l.len * .45; } } });
    add(2.6, 'Borgo Alto', 'Share the street with the trams', [w + 60, -2, 13], [w - 50, 0, 4], [w - 60, 2, 3], [w - 130, 3, 3], { go: () => { const t = Tram.list[1]; if (t) { t.s = w - 75; t.dir = 1; t.v = 8; t.w = 0; } } });
    add(2.2, 'White roads', 'Dirt through the olive hills', [m - 70, 20, 14], [m + 60, 9, 7], [m + 80, 0, 0], [m + 170, 0, 1], { roll: -.06 });
    add(2.8, 'Spiaggia Lunga', 'Drive anywhere on the sand, and jump the dunes', [sh_(9010), -88, 12], [sh_(9170), -66, 7], [sh_(9120), -18, 0], [sh_(9300), -24, 2], { roll: .07 });
  },
  tour() { if (game.state !== 'menu' || game.busy || !Sight.list.length) return; startRace(); this.tr = 1; this.start(); },
  start() {
    if (game.state !== 'count' || !this.tr && (!game.set.fly || !OPEN_CITIES.includes(CITY) || matchMedia('(prefers-reduced-motion:reduce)').matches)) return; this.L = this.tr ? Sight.tour() : this.shots(); this.ps = player.s; this.on = 1; $('hud').hidden = true; $('fly').hidden = false; document.documentElement.classList.add('film'); hint(''); $('fyn').textContent = this.pos; $('fy').hidden = true; const c = $('fm'); this.mx = c.getContext('2d'); this.cut(0);
  },
  cut(i) { this.i = i; this.t = 0; const S = this.L[i], p = this.L[i - 1]; prevVP = null; cube.warm = 0; game.puffs = []; if (S.go) S.go(); if (!p || p.n !== S.n || p.sub !== S.sub) { const e = $('ft'); e.classList.remove('on'); $('fn').textContent = S.n; $('fs').textContent = S.sub; void e.offsetWidth; e.classList.add('on'); } if (i && Sound.thud) Sound.thud(1.4); this.dot(S); player.s = S.grid ? this.ps : track.mod(S.a[0]); },
  dot(S) { // where on the map we are
    const x = this.mx, s = S.grid ? 0 : S.b[0], p = mapT(...track.pos(track.mod(s), 0)); x.clearRect(0, 0, 300, 300); x.drawImage(mapBg, 0, 0); x.fillStyle = '#e3262e'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(p[0], p[1], 13, 0, 7); x.fill(); x.stroke(); },
  end() { if (!this.on) return; this.on = 0; player.s = this.ps; $('fly').hidden = true; $('ft').classList.remove('on'); document.documentElement.classList.remove('film'); if (this.tr) { this.tr = 0; delete view.lift; return toMenu(); } if (game.state !== 'count') return; $('hud').hidden = false; Tube.reset(); game.tc = 0; game.snap = 1; game.puffs = []; prevVP = null; cube.warm = 0; Pace.start(); updateCam(1 / 60, 1); },
  clear() { this.tr = 0; if (this.on) { this.on = 0; $('fly').hidden = true; document.documentElement.classList.remove('film'); } },
  step(dt) { const S = this.L[this.i]; this.t += dt; if (!S.grid) player.s = track.mod(lerp(S.a[0], S.b[0], this.ease(S))); if (this.t >= S.d) { if (this.i + 1 < this.L.length) this.cut(this.i + 1); else return this.end(); } effects(dt); updateCam(dt, 0); },
  // a pointer over your car while the grid is in view; its size follows the distance
  tag(m) {
    const e = $('fy'), S = this.L[this.i], c = player, p = Land.up([c.x, 1.42, c.z]), q = [0, 1, 3].map(i => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12]), w = q[2], x = q[0] / w, y = q[1] / w, see = S.grid && w > 1 && Math.abs(x) < .97 && y > -.8; e.hidden = !see; if (!see) return;
    const k = clamp(1.25 - w / 130, .62, 1) * (innerWidth < 560 ? .8 : 1), X = (x * .5 + .5) * innerWidth, Y = Math.max(innerHeight * .105 + 92 * k, (.5 - y * .5) * innerHeight - 6); e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%) scale(${k.toFixed(3)})`;
  },
  ease(S) { const x = clamp(this.t / S.d, 0, 1); return (S.e || (q => q * .6 + .4 * q * q * (3 - 2 * q)))(x); },
  cam() {
    const S = this.L[this.i], T = track, k = this.ease(S), t = this.t, P = (a, b, q) => { const s = lerp(a[0], b[0], q), p = T.pos(T.mod(s), lerp(a[1], b[1], q)); return [p[0], lerp(a[2], b[2], q), p[1]]; }, w = [Math.sin(t * 1.3 + this.i) * .10, Math.sin(t * 1.9) * .07, Math.cos(t * 1.1) * .10]; let e, a, f, r = 0;
    if (S.me) { // round your car from the front, then settle exactly where the driving camera sits
      const c = player, q = this.sm(t / S.d), an = lerp(.42, Math.PI + .02, q), R = lerp(5.4, 5.6, q), h = lerp(.62, 1.5, q); e = [c.x + Math.sin(c.h + an) * R, h, c.z + Math.cos(c.h + an) * R]; a = [c.x, .62, c.z]; f = .78; const z = this.sm((q - .72) / .28);
      if (z > 0 && game.cam < 2) { this.peek = 1; updateCam(1 / 60, 1); this.peek = 0; e = e.map((v, i) => lerp(v, view.eye[i], z)); a = a.map((v, i) => lerp(v, view.at[i], z)); f = lerp(f, view.fov, z); }
    } else { e = P(S.a, S.b, k); a = P(S.la, S.lb, k); const n = S.grid ? .35 : 1; e = V.add(e, V.mul(w, n)); if (S.ab && Land.on) { const l = T.hs(T.mod(lerp(S.a[0], S.b[0], k))); e[1] = Math.max(e[1], (S.ab > 1 ? Land.g(e[0], e[2]) : Math.max(Land.g(e[0], e[2]), Land.h(e[0], e[2]))) + 3 - l); } f = S.fov || .92; r = (S.roll || 0) * Math.sin(clamp(t / S.d, 0, 1) * Math.PI); }
    if (Land.on && !S.grid && !S.me) view.lift = T.hs(T.mod(lerp(S.a[0], S.b[0], k))); else delete view.lift;
    Object.assign(view, { eye: e, at: a, fov: f, roll: r, sx: 0, sy: 0, up: null }); Cabin.inside = false;
  }
};
addEventListener('keydown', e => { if (!Fly.on || game.state !== 'count' || e.repeat || document.querySelector('dialog[open]')) return; if (/^(Enter|NumpadEnter|Space|Escape)$/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (Fly.i || Fly.t > .25) Fly.end(); } }, true);
