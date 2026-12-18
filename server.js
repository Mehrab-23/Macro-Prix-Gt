// Macro Prix GT: one small program that hands out the game and connects friends who are in the same room.
// It needs nothing but Node 18 or newer. Start it with: node server.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const PORT = process.env.PORT || 8080, ROOT = path.join(__dirname, 'public'), MAX = 8;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.css': 'text/css', '.txt': 'text/plain' };

// ---- the game's files, squeezed once and kept in memory ----
const files = new Map();
for (const f of fs.readdirSync(ROOT, { recursive: true })) {
  const full = path.join(ROOT, f); if (!fs.statSync(full).isFile()) continue;
  const raw = fs.readFileSync(full), ext = path.extname(f);
  files.set('/' + String(f).split(path.sep).join('/'), { raw, gz: ['.png', '.jpg', '.woff2'].includes(ext) ? null : zlib.gzipSync(raw, { level: 9 }), type: TYPE[ext] || 'application/octet-stream', tag: '"' + crypto.createHash('sha1').update(raw).digest('base64url') + '"' });
}
const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
  if (p === '/health') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
  const f = files.get(p === '/' ? '/index.html' : p); if (!f || !/^(GET|HEAD)$/.test(req.method)) return res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  const h = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'permissions-policy': 'accelerometer=(self), gyroscope=(self)' };
  if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, h).end();
  const z = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); if (z) { h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; }
  const body = z ? f.gz : f.raw; h['content-length'] = body.length; res.writeHead(200, h).end(req.method === 'HEAD' ? undefined : body);
});

// ---- rooms: every message from one player goes to the others in the same room ----
const rooms = new Map(); // code -> Map(id -> player)
const frame = s => { const b = Buffer.from(s), n = b.length, h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : null; return h && Buffer.concat([h, b]); };
const send = (c, o) => { const f = frame(JSON.stringify(o)); if (f && c.sock.writable && c.sock.writableLength < 262144) c.sock.write(f); };
const others = (c, o) => { const s = frame(JSON.stringify(o)); if (s) for (const q of c.room.values()) if (q !== c && q.sock.writable && q.sock.writableLength < 262144) q.sock.write(s); };

server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'), code = u.searchParams.get('room') || '', key = req.headers['sec-websocket-key'];
  if (u.pathname !== '/ws' || !key || !/^[a-z]{5}$/.test(code)) return sock.destroy();
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  sock.setNoDelay(true); let room = rooms.get(code); if (!room) { if (rooms.size >= 500) return sock.destroy(); rooms.set(code, room = new Map()); }
  const want = u.searchParams.get('id') || '', old = /^[a-f0-9]{16}$/.test(want) ? room.get(want) : null, c = { sock, room, code, data: {}, size: 2, seen: Date.now(), n: 0, t: Date.now() };
  c.id = /^[a-f0-9]{16}$/.test(want) ? want : crypto.randomBytes(8).toString('hex');
  if (!old && room.size >= MAX) { send(c, { full: 1 }); return sock.end(); }
  if (old) { old.gone = 1; old.sock.destroy(); }
  room.set(c.id, c); send(c, { you: c.id, all: [...room.values()].filter(q => q !== c).map(q => [q.id, q.data]) }); others(c, { id: c.id, p: c.data });
  let buf = Buffer.alloc(0);
  const bye = () => { if (c.gone) return; c.gone = 1; room.delete(c.id); others(c, { id: c.id, bye: 1 }); if (!room.size) rooms.delete(code); };
  sock.on('data', d => {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 2) {
      const op = buf[0] & 15, fin = buf[0] & 128, mask = buf[1] & 128; let n = buf[1] & 127, o = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) return sock.destroy();
      if (!mask || !fin || n > 8192) return sock.destroy(); if (buf.length < o + 4 + n) return;
      const k = buf.subarray(o, o + 4), b = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) b[i] ^= k[i & 3]; buf = buf.subarray(o + 4 + n); c.seen = Date.now();
      if (op === 8) return sock.end(); if (op === 9) { if (n < 126) sock.write(Buffer.concat([Buffer.from([0x8a, n]), b])); continue; } if (op !== 1) continue;
      if (c.seen - c.t > 1000) { c.t = c.seen; c.n = 0; } if (++c.n > 90) continue; // nobody may flood a room
      let p; try { p = JSON.parse(b.toString()); } catch (e) { continue; } if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
      const next = { ...c.data }; for (const q of Object.keys(p)) { if (!/^[a-z0-9]{1,8}$/.test(q)) return sock.destroy(); if (p[q] === null) delete next[q]; else next[q] = p[q]; }
      if (JSON.stringify(next).length > 4096) continue; c.data = next; others(c, { id: c.id, p });
    }
  });
  sock.on('close', bye); sock.on('error', bye);
});
setInterval(() => { for (const r of rooms.values()) for (const c of r.values()) { if (Date.now() - c.seen > 60000) c.sock.destroy(); else if (c.sock.writable) c.sock.write(Buffer.from([0x89, 0])); } }, 20000).unref();
server.listen(PORT, () => console.log('Macro Prix GT is running on http://localhost:' + PORT));
