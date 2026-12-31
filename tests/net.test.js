'use strict';
/* rooms, over pretend lines with a delay and a clock of their own */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Data, Game, DT, Bot } = require('./helpers');
require('../src/drive.js'); require('../src/sync.js'); require('../src/net.js');
const { Room, Visit, cleanName } = globalThis.MSC.Net, { Mirror, Packer } = globalThis.MSC.Sync;
const IDS = ['flan', 'pip', 'mochi', 'bao'], LEVEL = 0, SPLIT = Data.LEVELS.findIndex(l => l.split);

function world() {
  const w = { t: 1e6, post: [], sent: [], log: [] };
  w.room = new Room({ name: 'Anh', chef: 'flan', spare: 'mochi', chefs: IDS, now: () => w.t, onChange: (what, m) => w.log.push(what + ' ' + m.name) });
  w.pair = (delay = 80) => { const ends = [0, 1].map(() => ({ onMessage: null, onClose: null, busy: () => false, open: true })); ends.forEach((e, i) => { const o = ends[1 - i]; e.send = t => { if (e.open) w.post.push([w.t + delay, () => o.open && o.onMessage && o.onMessage(t)]); }; e.close = () => { if (!e.open) return; e.open = false; w.post.push([w.t + delay, () => { if (o.open) { o.open = false; if (o.onClose) o.onClose(); } }]); }; }); return ends; };
  w.pass = ms => { for (const end = w.t + ms; w.t < end;) { w.t += 10; const due = w.post.filter(p => p[0] <= w.t); w.post = w.post.filter(p => p[0] > w.t); due.forEach(p => p[1]()); } };
  w.friend = (name, o = {}) => { const [a, b] = w.pair(o.delay), f = { got: [], end: null, line: b, last: k => f.got.filter(m => m.k === k).pop() }; f.visit = new Visit(b, { name, chef: 'pip', now: () => w.t, on: m => f.got.push(m), onEnd: why => { f.end = why; }, ...o }); w.room.accept(a); w.pass(300); return f; };
  w.play = (level = LEVEL) => { const chefs = w.room.begin(level), g = new Game(Data.LEVELS[level], { seed: 2, chefs: chefs.length }); w.room.play(g); w.pass(300); return g; };
  return w;
}
test('friends join by order, see each other, and the fifth person is told it is full', () => {
  const w = world(), a = w.friend('Linh'), b = w.friend('Minh'), c = w.friend('Hoa'); assert.deepEqual(a.last('room').people.map(p => p[0]), ['Anh', 'Linh', 'Minh', 'Hoa']); assert.deepEqual([a, b, c].map(f => f.last('room').you), [1, 2, 3]);
  assert.equal(w.friend('Late').end, 'full'); b.visit.leave(); w.pass(500); assert.equal(a.last('room').people.length, 3); assert.equal(w.friend('Late').end, null);
});
test('another version of the game is turned away, and rubbish is hung up on', () => {
  const w = world(), [a, b] = w.pair(); w.room.accept(a); let why; b.onMessage = t => { why = JSON.parse(t).why; }; b.send('{"k":"hi","v":99}'); w.pass(300); assert.equal(why, 'version');
  for (const bad of ['nonsense', '5', 'null', '{"k":"in"}', 'x'.repeat(9000)]) { const [p, q] = w.pair(); let shut = false; q.onClose = () => { shut = true; }; w.room.accept(p); q.send(bad); w.pass(300); assert.ok(shut, bad.slice(0, 20)); }
  const f = w.friend('Linh'); f.line.send('{"k":"in","n":1,"b":[[0,0,99]]}'); w.pass(300); assert.equal(f.end, 'lost'); assert.equal(w.room.friends.length, 0);
  const g = w.friend('Flood'); for (let i = 0; i < 400; i++) g.line.send('{"k":"beat"}'); w.pass(300); assert.equal(w.room.friends.length, 0);
});
test('names are short, plain and never empty', () => { assert.equal(cleanName('  Tuấn\n Anh  '), 'Tuấn Anh'); assert.equal(cleanName('x'.repeat(50)).length, 12); assert.equal(cleanName('\u200b \u0000'), 'Chef'); assert.equal(cleanName(null), 'Chef'); assert.equal(cleanName('👩‍🍳'.repeat(9)).length > 0, true); });
test('a round waits for slow computers, but not for ever', () => {
  const w = world(), a = w.friend('Linh'), b = w.friend('Minh'); w.play(); assert.equal(w.room.waiting.length, 2); const r = a.last('round'); assert.equal(r.me, 1); assert.equal(b.last('round').me, 2); assert.equal(r.chefs.length, 3);
  a.visit.tell({ k: 'ready', r: r.r }); b.visit.tell({ k: 'ready', r: 'old' }); w.pass(300); assert.deepEqual(w.room.waiting.map(m => m.name), ['Minh']); w.pass(20000); assert.equal(w.room.waiting.length, 0);
});
test('someone silent for ten seconds is gone; the same browser gets the same chef back; a sleeping computer throws nobody out', () => {
  const w = world(), token = 'a'.repeat(16), a = w.friend('Linh', { token }), b = w.friend('Minh'), g = w.play(), tick = n => { for (let i = 0; i < n; i++) { w.pass(1000); w.room.beat(); b.visit.beat(); } };
  tick(12); assert.ok(g.players[1].away); assert.ok(!g.players[2].away); assert.deepEqual(w.log.slice(-1), ['leave Linh']); assert.equal(b.last('names').names[1], ''); assert.equal(b.end, null); assert.equal(a.end, 'lost');
  const again = w.friend('Linh', { token }); assert.equal(again.last('round').me, 1); assert.ok(!g.players[1].away); assert.equal(w.room.here.length, 3);
  w.pass(60000); w.room.beat(); assert.equal(w.room.here.length, 3);
});
test('a reload takes the seat over at once; a second tab of the same browser is someone new', () => {
  const w = world(), token = 'b'.repeat(16); w.friend('Linh', { token }); const g = w.play(); w.friend('Linh', { token, same: true }); assert.equal(w.room.here.length, 2); assert.ok(!g.players[1].away);
  const two = w.friend('Linh', { token }); assert.equal(w.room.here.length, 3); assert.notEqual(two.last('you').token, token); assert.equal(two.last('round').me, -1, 'watches this round');
  w.play(); assert.equal(two.last('round').me, 2);
});
test('the seat of someone who dropped out is kept for them until the round ends', () => {
  const w = world(), token = 'c'.repeat(16); const a = w.friend('Linh', { token }); w.friend('Minh'); w.friend('Hoa'); w.room.begin(LEVEL, { best: { x: 1 }, all: true }); w.room.play(new Game(Data.LEVELS[LEVEL], { seed: 1, chefs: 4 })); w.pass(300); assert.deepEqual(a.last('round').best, { x: 1 });
  a.visit.leave(); w.pass(500); assert.equal(w.friend('New').end, 'full'); const back = w.friend('Linh', { token }); assert.equal(back.end, null); assert.equal(back.last('round').me, 1); back.visit.leave(); w.pass(500); w.room.map({ at: 0 }); assert.equal(w.friend('New').end, null);
});
test('a friend can change chef in the room, but not to one that does not exist, nor in the middle of a round', () => {
  const w = world(), a = w.friend('Linh'), b = w.friend('Minh'), ask = chef => { a.visit.tell({ k: 'chef', chef }); w.pass(300); return b.last('room').people[1][1]; };
  assert.equal(ask('bao'), 'bao'); assert.equal(ask('dragon'), 'bao'); assert.equal(ask({}), 'bao'); w.room.change({ chef: 'pip' }); w.pass(300); assert.equal(a.last('room').people[0][1], 'pip');
  w.play(); assert.deepEqual(a.last('round').chefs, ['pip', 'bao', 'pip']); assert.equal(ask('mochi'), 'bao'); w.room.lobby(); assert.equal(ask('mochi'), 'mochi'); assert.equal(a.end, null);
});
test('left alone, the creator runs two chefs; a sealed half never stays empty', () => {
  const w = world(); assert.ok(w.room.alone); assert.deepEqual(w.room.begin(LEVEL), ['flan', 'mochi']);
  const a = w.friend('Linh'), b = w.friend('Minh'), g = w.play(SPLIT); assert.ok(!w.room.alone); const side = g.players[1].spawn; a.visit.leave(); w.pass(500); assert.equal(g.players[2].spawn, side); assert.ok(!w.room.alone);
  b.visit.leave(); w.pass(500); assert.ok(w.room.alone); assert.ok(!g.players[1].away && g.players[2].away); assert.equal(w.room.begin(LEVEL).length, 2); assert.equal(w.room.members.length, 1);
});
test('someone who comes later is told where the others are', () => {
  const w = world(); w.room.map({ at: 4, parked: true, best: { x: { score: 1, stars: 1 } }, all: false }); const a = w.friend('Linh'); assert.equal(a.last('map').at, 4); w.room.pause('menu'); const b = w.friend('Minh'); assert.equal(b.last('pause').why, 'menu'); w.room.close(); w.pass(500); assert.equal(a.end, 'closed');
});
test('a bot cooks a dish with its own chef through the line, and the friend sees it served', () => {
  const w = world(), a = w.friend('Linh', { delay: 60 }), g = w.play(), r = a.last('round'), m = new Mirror(Data.LEVELS[LEVEL], { chefs: 2, me: 1 }); let fed = 0, served = 0;
  const feed = () => { for (; fed < a.got.length; fed++) { const q = a.got[fed]; if (q.k === 's' && q.r === r.r) m.receive(q.g, q.a, q.e); } };
  /* the bot steps the real game itself; here each of its steps also passes through the room */
  const step = g.step.bind(g); let inside = false; g.step = (dt, inputs) => { if (inside) return step(dt, inputs); inside = true; m.step({}); const q = m.flush(); if (q) a.visit.tell({ k: 'in', ...q }); w.pass(20); feed(); w.room.friends[0].queue.take = () => inputs[1] || {}; w.room.step(dt, [inputs[0] || {}]); inside = false; for (const e of m.game.events) if (e.type === 'served') served++; m.game.events = []; };
  while (g.phase === 'ready') g.step(DT, []); g.timeLeft = 9999; new Bot(g, 1).cook(g.menu[0]); for (let i = 0; i < 60; i++) g.step(DT, []);
  assert.equal(served, 1); assert.equal(m.game.score, g.score); assert.equal(new Packer(m.game).state().T.length, new Packer(g).state().T.length);
});
