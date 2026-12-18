// Phone driving: lean the phone to steer, right half of the screen is gas, left half is brake. No driving buttons.
'use strict';
const Phone = {
  on: 0, has: 0, n1: 0, n2: 0, t1: -9e9, mount: 0, side: 0, a: 0, seen: 0, pts: new Map(), still: 0,
  init() {
    if (!matchMedia('(pointer:coarse)').matches) return; this.on = 1; document.documentElement.classList.add('touch'); game.set.auto = 1; game.set.clutch = 0;
    const p = $('pad'); p.hidden = false;
    p.addEventListener('pointerdown', e => { e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch (x) {} this.pts.set(e.pointerId, { g: e.clientX > innerWidth / 2 }); this.sum(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(n, e => { this.pts.delete(e.pointerId); this.sum(); });
    p.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.clear());
    // two sensors can tell how the phone is held: its full position (needs a gyroscope) or just the pull of gravity (every phone has that)
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform || '') ? -1 : 1;
    addEventListener('deviceorientation', e => { this.n1++; if (e.beta == null || e.gamma == null) return; const R = Math.PI / 180, b = e.beta * R, g = e.gamma * R; this.feel(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g), 1); });
    addEventListener('devicemotion', e => { this.n2++; const q = e.accelerationIncludingGravity; if (!q || q.x == null || q.y == null) return; const k = ios / 9.81; this.feel(q.x * k, q.y * k, (q.z || 0) * k, 2); });
    $('side').onclick = () => this.ask(); setInterval(() => { if ($('dh').open) this.report(); }, 250);
    $('b7').hidden = $('b8').hidden = false; $('b7').onclick = () => { flipView(); $('b7').textContent = 'View: ' + VIEWS[game.cam]; }; $('b8').onclick = () => { $('dp').close(); respot(); };
    $('pqw').hidden = false; $('pq').value = this.pick(); $('pq').onchange = () => { store.set('pq', $('pq').value); store.set('lv4', 0); this.look({ best: 0, auto: 1, fast: 3 }[$('pq').value]); makeRT(); cube.warm = 0; };
    $('tlt').hidden = false; $('tls').value = store.get('tilt', 5); $('tls').oninput = () => store.set('tilt', +$('tls').value);
    for (const id of ['auto', 'clutch', 'chart']) { const b = $('ai-' + id); if (b) b.closest('label').hidden = true; }
    $('keys').innerHTML = [['Steer', 'Hold the phone sideways and turn it like a steering wheel'], ['Gas', 'Hold the right side of the screen'], ['Brake', 'Hold the left side of the screen'], ['Drift', 'Hold both sides and turn the phone'], ['Reverse', 'Keep holding the left side when stopped'], ['Change the view', 'Open the pause menu']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  },
  turn() { const o = screen.orientation; return ((o && typeof o.angle === 'number' ? o.angle : +window.orientation || 0) + 360) % 360; },
  // how far the phone is turned like a wheel, in radians, clockwise positive. x, y, z: which way is up, seen from the phone
  wheel(x, y, z, ang) { const t = ang * Math.PI / 180, sx = x * Math.cos(t) - y * Math.sin(t), sy = x * Math.sin(t) + y * Math.cos(t), h = Math.hypot(sx, sy); return [Math.atan2(-sx, sy), Math.min(1, h / .42)]; },
  feel(x, y, z, src) {
    const now = performance.now(); if (src === 1) this.t1 = now; else if (now - this.t1 < 400) return; const [w, k] = this.wheel(x, y, z, this.turn()), wr = v => Math.atan2(Math.sin(v), Math.cos(v));
    // however the picture is turned, the way the phone is held while standing still counts as straight, to the nearest side
    if (k === 1 && Math.abs(wr(w - this.mount)) > 1.05 && !(game.state === 'race' && player && player.speed > 3)) { this.far = (this.far || now); if (now - this.far > 350) { this.mount = Math.round(w / (Math.PI / 2)) * Math.PI / 2; this.far = 0; } } else this.far = 0;
    const a = clamp(wr(w - this.mount), -1.2, 1.2) * k; if (!this.has) { this.has = 1; this.a = a; document.documentElement.classList.add('tilt'); } this.src = src; this.a += (a - this.a) * (1 - Math.exp(-Math.min(now - this.seen, 400) / (src === 1 ? 26 : 55))); this.seen = now;
  },
  report() { const L = performance.now() - this.seen < 1500, g = $('pck'); let n = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); n = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {} g.textContent = `Phone check: ${L ? `turning works, now ${Math.round(this.a * 57.3)}° (sensor ${this.src})` : `no turning signal (${this.n1}/${this.n2})`}. ${isSecureContext ? 'Safe link' : 'Not an https link'}. ${window.claude ? 'Inside Claude. ' : ''}${$('c').width} × ${$('c').height}${Lite.on ? ' light' : ''}, ${this.fps ? Math.round(this.fps) + ' pictures a second, ' : ''}${n}`; },
  sum() { let g = 0, b = 0; for (const q of this.pts.values()) q.g ? g = 1 : b = 1; touch.g = g; touch.b = b; $('pad').className = (g ? 'g ' : '') + (b ? 'b' : ''); },
  clear() { this.pts.clear(); if (this.on) this.sum(); },
  steer() { // + is left
    if (this.has && performance.now() - this.seen < 1500) { const k = 42 - 2.4 * store_.tilt(), d = this.a * 57.296, m = clamp((Math.abs(d) - 1.6) / k, 0, 1); return -Math.sign(d) * Math.pow(m, 1.25); }
    return 0; // only turning the phone steers; a thumb on the screen is gas or brake and nothing else
  },
  // the browser only lets a page read the tilt, fill the screen and hold it sideways after a tap
  ask() {
    if (!this.on) return; try { const D = window.DeviceOrientationEvent; if (D && D.requestPermission && !this.asked) { this.asked = 1; D.requestPermission().catch(() => {}); const M = window.DeviceMotionEvent; if (M && M.requestPermission) M.requestPermission().catch(() => {}); } } catch (e) {}
    if (window.claude) return; try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {}); else screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
  },
  start() { this.clear(); this.still = 0; const n = store.get('ptip', 0); this.tip = this.on && n < 4 ? 1 : 0; if (this.tip) store.set('ptip', n + 1); },
  // how sharp and how rich the picture is, best first: [detail, sharpness, soft corner shading]. A slow phone steps down, but never to a blurry one
  LV: [[1, 2.5, 1], [1, 2.1, 1], [1, 1.75, 0], [1, 1.5, 0], [0, 1.4, 0]],
  look(n) { const top = { best: 0, auto: 1, fast: 3 }[this.pick()], end = { best: 1, auto: 4, fast: 4 }[this.pick()]; this.lv = clamp(n ?? +store.get('lv4', top), top, end); this.end = end; store.set('lv4', this.lv); const L = this.LV[this.lv], d = Math.max(1, devicePixelRatio || 1); game.q = L[0]; game.scale = Math.min(L[1], d); this.flat = !L[2]; this.fr = this.fc = 0; },
  pick: () => ['best', 'auto', 'fast'].includes(store.get('pq', 'auto')) ? store.get('pq', 'auto') : 'auto',
  pace(raw) {
    if (!this.on || raw > 400 || game.state !== 'race' || Fly.on) return; this.fr += raw; this.fc++; if (this.fr < 2500) return; const m = this.fr / this.fc; this.fr = this.fc = 0; this.fps = 1000 / m; this.slow = m > 38 ? (this.slow || 0) + 1 : 0;
    if (this.slow > 1 && this.lv < this.end) { this.slow = 0; this.look(this.lv + 1); makeRT(); }
  },
  upright() { // a phone held upright, or one whose picture does not turn: ask, and let the race wait
    const s = this.on && (game.state === 'race' || game.state === 'count') && innerHeight > innerWidth * 1.15 && !player.out ? 1 : 0; if (s !== this.side) { this.side = s; $('side').hidden = !s; if (s) this.clear(); } return s && !Net.live;
  },
  tick(dt) { // the how-to line while the start lights are on; a car that is stuck goes back on the road by itself
    if (!this.on) return; $('stb').hidden = game.state !== 'race'; $('std').style.transform = `translateX(${(-inp.sx * 46).toFixed(1)}px)`; $('how').hidden = !(this.tip && game.state === 'count'); if (this.tip && game.state === 'count') { const t = !this.has && window.claude ? 'Claude blocks the turning sensor. Open the game from its own link to steer' : 'Turn the phone like a steering wheel'; $('whl').style.display = !this.has && window.claude ? 'none' : ''; if ($('hows').textContent !== t) $('hows').textContent = t; }
    if (!this.has && !this.told && game.state === 'race' && game.time > 2) { this.told = 1; hint(window.claude ? 'Claude blocks the turning sensor. Open the game from its own link to steer' : isSecureContext ? 'Allow motion for this site, then reload, to steer by turning the phone' : 'Open the game with an https link to steer by turning the phone', 5); }
    if (game.state === 'race' && !player.out && !player.sea && !Fix.job && player.speed < 1.5 && inp.thr > .5) { this.still += dt; if (this.still > 3.2) { this.still = 0; respot(); } } else this.still = 0;
  }
};
const store_ = { tilt: () => clamp(+store.get('tilt', 5) || 5, 1, 10) };
