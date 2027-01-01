'use strict';
/* rooms in one network: the real server, and the page's own code talking to it */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { serve, choose } = require('../lan.js');
require('./helpers'); require('../src/drive.js'); require('../src/sync.js'); require('../src/net.js');
const { Net } = globalThis.MSC, wait = ms => new Promise(ok => setTimeout(ok, ms));
const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await wait(10); } assert.fail('never: ' + what); };

async function open(t, ping) {
  const s = serve(ping); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); const at = 'http://127.0.0.1:' + s.address().port;
  const sockets = new Set(); s.on('connection', c => { sockets.add(c); c.on('close', () => sockets.delete(c)); }); const cut = () => sockets.forEach(c => c.destroy());
  t.after(() => { cut(); s.close(); }); globalThis.location = new URL(at + '/');
  /* a browser says by itself where its page came from */
  const Real = globalThis.WebSocket; globalThis.WebSocket = class extends Real { constructor(u) { super(u, { headers: { origin: at } }); } }; t.after(() => { globalThis.WebSocket = Real; });
  return { s, at, cut };
}
const hear = l => { const got = []; l.onMessage = m => got.push(m); l.onClose = () => got.push(null); return got; };

test('friends talk with the creator, each on a line of their own', async t => {
  await open(t); const lines = [], door = await Net.openLan(l => { lines.push([l, hear(l)]); }); assert.match(door.code, Net.LAN_CODE);
  const a = await Net.joinLan(door.code), A = hear(a), b = await Net.joinLan(door.code), B = hear(b); await until(() => lines.length === 2, 'two friends');
  const long = 'Tuấn 🥐 '.repeat(9000); /* more than 64 KB, several bytes a letter */
  a.send('one\ntwo'); b.send(''); lines[0][0].send(long); lines[1][0].send('for b'); await until(() => A.length && B.length && lines[0][1].length && lines[1][1].length, 'all heard');
  assert.deepEqual([A, B, lines[0][1], lines[1][1]], [[long], ['for b'], ['one\ntwo'], ['']]);
  a.close(); await until(() => lines[0][1].includes(null), 'a left'); lines[1][0].close(); await until(() => B.includes(null), 'b was hung up on'); door.close(); await wait(450);
  await assert.rejects(Net.joinLan(door.code), /nobody/);
});
test('a wrong code finds nobody; a server that is not there says so', async t => {
  const { s } = await open(t); await assert.rejects(Net.joinLan('zzzzz'), /nobody/); await new Promise(ok => s.close(ok)); await assert.rejects(Net.openLan(() => {}), /lan/);
});
test('after a break the room comes back under the same code', async t => {
  const { cut } = await open(t), lines = [], door = await Net.openLan(l => lines.push(hear(l))), A = hear(await Net.joinLan(door.code)); await until(() => lines.length, 'a friend'); cut();
  await until(() => A.includes(null) && lines[0].includes(null), 'both notice'); await wait(1300); hear(await Net.joinLan(door.code)); await until(() => lines.length === 2, 'the friend is back'); door.close(); await wait(450);
});
test('a computer that went silent is hung up on, one that answers is not', async t => {
  const { s } = await open(t, 60), door = await Net.openLan(() => {}); let gone = false;
  const req = http.request({ host: '127.0.0.1', port: s.address().port, path: '/lan?code=' + door.code, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'x', Origin: globalThis.location.origin } });
  req.on('upgrade', (r, c) => { c.on('data', () => {}); c.on('close', () => { gone = true; }); c.on('error', () => {}); }); req.end();
  await until(() => gone, 'the silent one is gone'); await wait(300); hear(await Net.joinLan(door.code)); door.close(); await wait(450);
});
test('the creator hears who lags behind, so only they get fewer pictures', async t => {
  const { s } = await open(t), lines = [], door = await Net.openLan(l => { hear(l); lines.push(l); }); let c = null;
  const req = http.request({ host: '127.0.0.1', port: s.address().port, path: '/lan?code=' + door.code, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'x', Origin: globalThis.location.origin } });
  req.on('upgrade', (r, q) => { c = q; c.on('error', () => {}); c.pause(); }); req.end(); await until(() => c && lines.length, 'a friend'); await Net.joinLan(door.code).then(hear); await until(() => lines.length === 2, 'another');
  for (let i = 0; i < 400 && !lines[0].busy(); i++) { lines[0].send('x'.repeat(20000)); await wait(1); }
  assert.ok(lines[0].slow); assert.ok(!lines[1].slow); c.resume(); await until(() => !lines[0].slow, 'they caught up'); door.close(); await wait(450);
});
test('pages from elsewhere get no socket, and nobody gets other files', async t => {
  const { s, at } = await open(t), port = s.address().port;
  const ask = headers => new Promise(ok => { const r = http.request({ host: '127.0.0.1', port, path: '/lan?make', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'x', ...headers } }); r.on('response', q => ok(q.statusCode)); r.on('upgrade', (q, c) => { c.destroy(); ok(101); }); r.end(); });
  assert.equal(await ask({ Origin: at }), 101); assert.equal(await ask({ Origin: 'http://evil.example' }), 403); assert.equal(await ask({}), 403); assert.equal(await ask({ Origin: 'http://evil.example:' + port, Host: 'evil.example:' + port }), 403);
  const get = p => new Promise(ok => http.get({ host: '127.0.0.1', port, path: p }, r => { r.resume(); ok(r.statusCode); }));
  for (const p of ['/', '/index.html', '/src/main.js', '/src/style.css', '/src/vendor/peerjs.min.js']) assert.equal(await get(p), 200, p);
  for (const p of ['/lan.js', '/package.json', '/.git/config', '/src/../package.json', '/src/%2e%2e/package.json', '/src/..%5cpackage.json', '/src/', '/%', '/tests/helpers.js']) assert.equal(await get(p), 404, p);
});
test('the address for friends is a real card of this network, not a virtual one or a VPN', () => {
  const v4 = address => [{ family: 'IPv4', address, internal: false }], cards = { 'VMware Network Adapter VMnet8': v4('192.168.80.1'), 'vEthernet (WSL)': v4('172.20.0.1'), CloudflareWARP: v4('172.16.0.2'), Ethernet: v4('10.0.0.5'), 'Wi-Fi': v4('192.168.1.20'), lo: [{ family: 'IPv4', address: '127.0.0.1', internal: true }], odd: v4('169.254.3.4') };
  assert.deepEqual(choose(cards, '192.168.1.20'), ['192.168.1.20', '10.0.0.5', '192.168.80.1', '172.20.0.1', '172.16.0.2']); assert.deepEqual(choose(cards, '172.16.0.2'), ['10.0.0.5', '192.168.1.20', '172.16.0.2', '192.168.80.1', '172.20.0.1']); assert.deepEqual(choose({}, ''), []);
});
