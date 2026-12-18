// Small WebGL2 + maths layer. No external libraries.
'use strict';
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  persp(fy, asp, n, f) {
    const t = 1 / Math.tan(fy / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  look(e, c, up) {
    const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  // position, yaw (y), pitch (x), roll (z)
  trs(p, yaw, pitch = 0, roll = 0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const R = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, p[0], p[1], p[2], 1];
    const P = [1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1];
    const Z = [cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    return M4.mul(M4.mul(R, P), Z);
  },
  inv(m) {
    const a = m, o = new Float32Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6],
      b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  },
  pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]
};
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let gl;
function initGL(cv) {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  gl.getExtension('OES_texture_float_linear');
  return true;
}
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
`;
// Lighter graphics, remembered after a driver gave up. window.name survives a reload even where storage does not.
const Lite = {
  n: 0, done: 0,
  get(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return (window.name.match(new RegExp(k + '=(\\w+)')) || [])[1] || ''; },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} window.name = window.name.replace(new RegExp(k + '=\\w+;?'), '') + (v ? k + '=' + v + ';' : ''); },
  begin() { if (!this.get('nm-v4') && matchMedia('(pointer:coarse)').matches) { this.set('nm-lite', ''); this.set('nm-tries', ''); this.set('nm-cap', ''); } this.set('nm-v4', '1'); const n = +this.get('nm-tries') || 0; if (n >= (matchMedia('(pointer:coarse)').matches ? 4 : 2)) this.set('nm-lite', '1'); this.on = this.get('nm-lite') === '1' || !!window.__lite; this.set('nm-tries', String(n + 1)); },
  ok() { this.set('nm-tries', ''); },
  retry(say) { if (this.going) return true; if (this.on) return false; this.going = 1; if (typeof game !== 'undefined' && game.scale > 1.7 && !this.get('nm-cap')) { this.set('nm-cap', '1'); this.set('nm-tries', ''); say('That was too sharp for your graphics card. Restarting a little softer…'); setTimeout(() => location.reload(), 1200); return true; } this.set('nm-lite', '1'); this.set('nm-tries', ''); say('Your graphics driver stopped. Restarting with lighter graphics…'); setTimeout(() => location.reload(), 1200); setTimeout(() => say('Reload this page to start with lighter graphics.'), 6000); return true; }
};
// wait for a program without blocking the browser's graphics process
async function ready(p) { const x = gl.getExtension('KHR_parallel_shader_compile'), t = performance.now(); if (x) while (!gl.isContextLost() && !gl.getProgramParameter(p.p, x.COMPLETION_STATUS_KHR) && performance.now() - t < 90000) await new Promise(r => setTimeout(r, 12)); else await new Promise(r => setTimeout(r, 12)); if (gl.isContextLost()) throw Object.assign(Error('graphics driver stopped'), { lost: 1 }); p.check(); if (gl.isContextLost()) throw Object.assign(Error('graphics driver stopped'), { lost: 1 }); }
const FLAT_ = new Set(['dprop', 'dbld', 'dcar', 'dtree', 'driv', 'wx_']), OWN_ = new Set(['land', 'sea', 'riv']); // pictures from the sun stay flat; the land brings its own height
function program(vs, fs, name) {
  if (!FLAT_.has(name) && /uVP\*/.test(vs)) vs = LIFT_GL + (OWN_.has(name) ? vs : vs.replace(/uVP\*([^;]+);/g, 'uVP*lf_($1);'));
  const p = gl.createProgram();
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => {
    const s = gl.createShader(t); gl.shaderSource(s, GLSL_HEAD + (Lite.on ? '#define LITE\n' : '') + src); gl.compileShader(s); gl.attachShader(p, s); return s;
  });
  gl.linkProgram(p);
  const o = { p, u: {}, name, sh,
    // checking is deferred so the browser can compile programs in parallel
    check() { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(name + ': ' + gl.getProgramInfoLog(p) + sh.map(s => gl.getShaderInfoLog(s)).join('\n')); },
    loc(n) { return n in o.u ? o.u[n] : o.u[n] = gl.getUniformLocation(p, n); } };
  return o;
}
let cur;
function use(p) { if (cur !== p) { gl.useProgram(p.p); cur = p; } if (p.lv !== LiftV) { p.lv = LiftV; const l = p.loc('uHB'); if (l) { gl.uniform4fv(l, LiftV); gl.uniform1i(p.loc('uHT'), 12); } } return p; }
const U = {
  f: (n, x) => gl.uniform1f(cur.loc(n), x), i: (n, x) => gl.uniform1i(cur.loc(n), x),
  v2: (n, a, b) => gl.uniform2f(cur.loc(n), a, b), v3: (n, a) => gl.uniform3fv(cur.loc(n), a), v4: (n, a) => gl.uniform4fv(cur.loc(n), a),
  m4: (n, a) => gl.uniformMatrix4fv(cur.loc(n), false, a),
  tex(n, t, unit, target) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, t); gl.uniform1i(cur.loc(n), unit); }
};
// mesh(attributes sizes, interleaved data, index, optional instance layout)
function mesh(sizes, data, idx, inst) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  const st = sizes.reduce((a, c) => a + c, 0) * 4; let off = 0, loc = 0;
  for (const s of sizes) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc++, s, gl.FLOAT, false, st, off); off += s * 4; }
  const m = { vao, n: idx.length, count: 0, sizes, vb: b };
  if (inst) {
    m.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst.data), inst.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const s2 = inst.sizes.reduce((a, c) => a + c, 0); off = 0;
    for (const s of inst.sizes) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, s, gl.FLOAT, false, s2 * 4, off); gl.vertexAttribDivisor(loc++, 1); off += s * 4; }
    m.count = inst.data.length / s2;
  }
  const e = m.eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return m;
}
function draw(m, n) {
  gl.bindVertexArray(m.vao);
  const c = n === undefined ? m.count : n;
  if (m.ib) { if (c) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, c); } else gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
}
function hdrTex(w, h, mips, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function target(w, h, o = {}) {
  const r = { w, h, tex: hdrTex(w, h, o.mips), fb: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.tex, 0);
  if (o.depth) { r.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.rb); }
  if (o.depthTex) {
    r.dt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, r.dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, r.dt, 0);
  }
  r.free = () => { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); r.rb && gl.deleteRenderbuffer(r.rb); r.dt && gl.deleteTexture(r.dt); };
  return r;
}
function msaaTarget(w, h, s) {
  const r = { w, h, fb: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb);
  const n = Math.min(s, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0);
  const rb = (f, a) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); return b; };
  const a = rb(gl.RGBA16F, gl.COLOR_ATTACHMENT0), b = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  r.free = () => { gl.deleteRenderbuffer(a); gl.deleteRenderbuffer(b); gl.deleteFramebuffer(r.fb); };
  return r;
}
function cubeTarget(n) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(n) + 1, gl.RGBA16F, n, n);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, n, n);
  const fbs = []; for (let i = 0; i < 6; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); fbs.push(f); }
  return { tex: t, fbs, n };
}
