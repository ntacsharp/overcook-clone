/* Bakery Rush - play in one local network, without the internet: node lan.js [address] [port]
   It serves the game, and passes messages on between the browsers of a room; the game itself runs in the creator's browser.
   A browser opens the socket /lan in one of two ways:
     ?make or ?make=CODE   the creator. Hears the room's code first, then "+3" (friend 3 came), "-3" (left), "3 text" (says text).
                           "*3" says that friend 3 is slow and lags behind, "=3" that they caught up.
                           Says "3 text" to friend 3, and "-3" to hang up on them.
     ?code=CODE            a friend. Hears "ok" or "no" first, then only plain text, both ways. */
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), net = require('node:net'), dgram = require('node:dgram'), crypto = require('node:crypto');
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789', CODE = /^[a-z0-9]{5}$/, ROOMS = 50, FRIENDS = 12, BACKLOG = 1 << 20, SLOW = 24000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

/* ---------- one WebSocket (RFC 6455), text only ---------- */
class Wire {
  constructor(socket, head, limit, ping) {
    Object.assign(this, { socket, limit, buf: head, parts: [], size: 0, over: false, heard: Date.now(), onText: null, onEnd: null, onSlow: null, slow: false });
    socket.setNoDelay(true); socket.setTimeout(0);
    socket.on('data', d => { this.heard = Date.now(); this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; this.read(); });
    socket.on('close', () => this.end()); socket.on('end', () => this.end()); socket.on('error', () => this.end());
    socket.on('drain', () => this.pace(false));
    this.timer = setInterval(() => { if (Date.now() - this.heard > ping * 3) this.end(); else this.frame(9, Buffer.alloc(0)); }, ping);
  }
  start() { this.read(); }
  frame(op, data) {
    if (this.over) return; const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
    if (n >= 65536) { head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
    this.socket.write(Buffer.concat([head, data])); const wait = this.socket.writableLength; if (wait > BACKLOG) this.end(); /* too slow to follow */ else if (wait > SLOW) this.pace(true);
  }
  pace(slow) { if (this.slow === slow || this.over) return; this.slow = slow; if (this.onSlow) this.onSlow(slow); }
  send(text) { this.frame(1, Buffer.from(text)); }
  read() {
    while (!this.over && this.buf.length >= 2) {
      const b = this.buf, op = b[0] & 15, last = b[0] & 128, short = b[1] & 127, at = short === 126 ? 4 : short === 127 ? 10 : 2;
      if (b[0] & 0x70 || !(b[1] & 128)) return this.end(); /* browsers always mask, and nobody agreed on extensions */
      if (b.length < at + 4) return;
      const n = short === 126 ? b.readUInt16BE(2) : short === 127 ? Number(b.readBigUInt64BE(2)) : short;
      if (n + this.size > this.limit) return this.end(); if (b.length < at + 4 + n) return;
      const data = Buffer.from(b.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= b[at + (i & 3)]; this.buf = b.subarray(at + 4 + n);
      if (op === 8) return this.end(); if (op === 9) { this.frame(10, data); continue; } if (op === 10) continue;
      if (op !== (this.parts.length ? 0 : 1)) return this.end();
      this.parts.push(data); this.size += n; if (!last) continue;
      const text = Buffer.concat(this.parts).toString(); this.parts = []; this.size = 0; if (this.onText) this.onText(text);
    }
  }
  end() { if (this.over) return; this.frame(8, Buffer.alloc(0)); this.over = true; clearInterval(this.timer); this.socket.end(); setTimeout(() => this.socket.destroy(), 1000).unref(); if (this.onEnd) this.onEnd(); }
}

/* ---------- rooms ---------- */
function relay(ping) {
  const rooms = new Map(), fresh = () => { for (;;) { const c = Array.from(crypto.randomBytes(5), v => ABC[v % ABC.length]).join(''); if (!rooms.has(c)) return c; } };
  function make(w, wish) {
    if (rooms.size >= ROOMS || wish && (!CODE.test(wish) || rooms.has(wish))) return w.end();
    const code = wish || fresh(), room = { host: w, friends: new Map(), next: 1 }; rooms.set(code, room);
    w.onEnd = () => { rooms.delete(code); for (const f of [...room.friends.values()]) f.end(); };
    w.onText = t => {
      const m = /^(-?)(\d{1,9})(?: ([^]*))?$/.exec(t), f = m && room.friends.get(+m[2]); if (!m) return w.end(); if (!f) return; /* just left */
      if (m[1]) f.end(); else f.send(m[3] || '');
    };
    w.send(code);
  }
  function join(w, code) {
    const room = rooms.get(code); if (!room || room.friends.size >= FRIENDS) { w.send('no'); return w.end(); }
    const id = room.next++; room.friends.set(id, w); w.onEnd = () => { room.friends.delete(id); room.host.send('-' + id); }; w.onText = t => room.host.send(id + ' ' + t); w.onSlow = slow => room.host.send((slow ? '*' : '=') + id);
    w.send('ok'); room.host.send('+' + id);
  }
  return (req, socket, head) => {
    const url = new URL(req.url, 'http://x'), key = req.headers['sec-websocket-key'], making = url.searchParams.has('make');
    if (url.pathname !== '/lan' || !key || !near(req.headers)) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const w = new Wire(socket, head, making ? 1 << 18 : 1 << 15, ping); if (making) make(w, url.searchParams.get('make')); else join(w, url.searchParams.get('code')); w.start();
  };
}
/* only the page this server sent. A name does not count: a stranger's name can point here */
function near(h) { try { const o = new URL(h.origin); return o.protocol === 'http:' && o.host === h.host && (o.hostname === 'localhost' || net.isIP(o.hostname.replace(/^\[|\]$/g, '')) > 0); } catch (e) { return false; } }

/* ---------- the game's files, and nothing else in this folder ---------- */
function files(req, res) {
  let name; try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { name = ''; }
  if (name === '/') name = '/index.html';
  const ok = (req.method === 'GET' || req.method === 'HEAD') && (name === '/index.html' || /^\/src\/([\w-]+\/)*[\w.-]+\.(js|css)$/.test(name));
  fs.readFile(ok ? path.join(__dirname, name) : '', (e, data) => {
    if (e) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not here.'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : data);
  });
}
function serve(ping = 5000) { const s = http.createServer(files); s.on('upgrade', relay(ping)); return s; }

/* ---------- which address friends can reach ---------- */
const isPrivate = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const VIRTUAL = /vmware|virtualbox|vbox|vethernet|hyper-v|wsl|docker|podman|^veth|^br-|virbr|tailscale|zerotier|wireguard|^wg|warp|vpn|^tun|^tap|^utun|loopback/i;
/* virtual cards come last: they are rarely the network friends are in.
   cards: what os.networkInterfaces() gives; out: this computer's address on its way to the internet, which may be a VPN's */
function choose(cards, out) {
  const all = Object.entries(cards).flatMap(([n, l]) => l.filter(a => a.family === 'IPv4' && !a.internal && isPrivate(a.address)).map(a => ({ at: a.address, rank: (VIRTUAL.test(n) ? 2 : 0) + (a.address === out ? 0 : 1) })));
  return all.sort((a, b) => a.rank - b.rank).map(a => a.at);
}
/* connecting a UDP socket sends nothing; it only asks the system for the way */
const wayOut = () => new Promise(ok => { const s = dgram.createSocket('udp4'), done = a => { s.close(); ok(a); }; s.on('error', () => done('')); s.connect(53, '192.0.2.1', e => done(e ? '' : s.address().address)); });

async function main([address, port]) {
  const found = address ? [address] : choose(os.networkInterfaces(), await wayOut()), host = found[0];
  if (!host) { console.error('This computer is in no local network. Connect it, or give its address: node lan.js 192.168.1.20'); process.exitCode = 1; return; }
  const s = serve(); s.on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + (port || 8765) + ' is taken. Pick another: node lan.js ' + host + ' 8766' : e.message); process.exitCode = 1; });
  s.listen(+port || 8765, host, () => {
    console.log('Bakery Rush for this network: http://' + host + ':' + s.address().port + '\nEveryone opens this address, you too. Then: Same network. Ctrl+C stops it.');
    console.log('If friends cannot open it, let Node.js through the firewall' + (found.length > 1 ? ', or try another address of this computer: node lan.js ' + found.slice(1).join(' or ') : '') + '.');
  });
}
module.exports = { serve, choose };
if (require.main === module) main(process.argv.slice(2));
