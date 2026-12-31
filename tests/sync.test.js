'use strict';
/* the state of a round goes to a friend's computer and back into a picture */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Data, Game, DT, run } = require('./helpers');
require('../src/drive.js'); require('../src/sync.js');
const { Queue, Packer, Mirror, cleanInputs, packInput, packBus, BusMirror } = globalThis.MSC.Sync, { Drive } = globalThis.MSC.Drive;
const mash = (g, inp, i) => { if (i % 9 === 0) for (const q of inp) { if (g.rng() < 0.4) { q.x = Math.round(g.rng() * 2 - 1); q.y = Math.round(g.rng() * 2 - 1); } q.grab = g.rng() < 0.35; q.use = g.rng() < 0.4; q.dash = g.rng() < 0.08; q.heart = g.rng() < 0.05; } };
const wire = v => JSON.parse(JSON.stringify(v));

for (const l of Data.LEVELS) test(l.id + ': the copy shows what the real kitchen shows, after any mess', () => {
  const g = new Game(l, { seed: 3, chefs: 4 }), pack = new Packer(g), m = new Mirror(l, { chefs: 4, me: -1 }), inp = [{}, {}, {}, {}]; let most = 0;
  for (let i = 0; i < 60 * 45; i++) {
    mash(g, inp, i); g.step(DT, inp); if (i % 60) continue;
    const s = wire(pack.state()); most = Math.max(most, JSON.stringify(s).length); m.apply(s);
    const again = new Packer(m.game).state(), plain = v => JSON.stringify(v, (k, q) => k === 'ids' ? undefined : q);
    for (const q of [again, s]) { const no = r => { if (Array.isArray(r)) r[0] = 0; }; for (const p of q.P) no(p[6]); for (const t of q.T) no(t[1]); for (const k of ['F', 'Y', 'E', 'L']) for (const r of q[k]) { r[0] = 0; no(r[r.length - 1]); } }
    assert.equal(plain(again), plain(s)); assert.equal(m.game.stars(), g.stars());
  }
  assert.ok(most < 6000, 'state of ' + most);
});
test('a thing stays the same object from one state to the next, and is forgotten when it is gone', () => {
  const l = Data.LEVELS[0], g = new Game(l, { seed: 1 }), pack = new Packer(g), m = new Mirror(l, { chefs: 2, me: 0 }), t = g.tiles.findIndex(q => q.item && q.item.kind === 'plate'), plate = g.tiles[t].item;
  m.apply(wire(pack.state())); const seen = m.game.tiles[t].item; g.tiles[t].item = null; g.players[1].held = plate; m.apply(wire(pack.state())); assert.equal(m.game.players[1].held, seen); assert.equal(m.game.tiles[t].item, null);
  g.players[1].held = null; m.apply(wire(pack.state())); assert.ok(![...m.known.values()].includes(seen));
});

/* a friend plays through a slow line. delay in steps, wobble added at random but never overtaking */
function online(l, { delay, wobble = 0, steps, buttons, seed = 2 }) {
  const g = new Game(l, { seed, chefs: 2 }), pack = new Packer(g), m = new Mirror(l, { chefs: 2, me: 1 }), q = new Queue(), up = [], down = []; g.timeLeft = 9999; let upAt = 0, downAt = 0, far = 0, jump = 0, was = null; const out = { heard: [] };
  const lag = () => delay + Math.floor(g.rng() * wobble);
  for (let i = 0; i < steps; i++) {
    while (up.length && up[0][0] <= i) { const c = cleanInputs(wire(up.shift()[1])); assert.ok(c); q.push(c.n, c.rows); }
    const n = g.events.length; g.step(DT, [{}, q.take()]); out.heard.push(...g.events.slice(n)); 
    if (i % 3 === 0) { down.push([downAt = Math.max(downAt, i + lag()), wire([pack.state(), q.ack, g.events])]); g.events = []; }
    while (down.length && down[0][0] <= i) m.receive(...down.shift()[1]);
    m.step(buttons(i, g)); if (i % 2) { const b = m.flush(); if (b) up.push([upAt = Math.max(upAt, i + lag()), b]); }
    const p = m.game.players[1], r = g.players[1];
    if (was && !p.dead && !r.dead && g.phase === 'play') { const d = Math.hypot(p.x - was[0], p.y - was[1]); if (d < 1.2) jump = Math.max(jump, d); } was = [p.x, p.y]; far = Math.max(far, Math.hypot(p.x - r.x, p.y - r.y));
  }
  return Object.assign(out, { g, m, far, jump });
}
const walk = i => ({ x: Math.sign(Math.sin(i / 47)), y: Math.sign(Math.cos(i / 31)), dash: i % 170 < 6 });
for (const id of ['treehouse-1', 'rink-2', 'clouds-1', 'hollow-1', 'comet-2']) test(id + ': your own chef moves at once and ends up where the real one is, however slow the line', () => {
  const l = Data.LEVELS.find(q => q.id === id);
  const stop = i => i < 1500 ? walk(i) : {} /* then long enough to come back from a fall */, fall = /clouds|comet/.test(id);
  const { g, m } = online(l, { delay: 6, wobble: 4, steps: 1950, buttons: stop }); assert.ok(Math.hypot(m.game.players[1].x - g.players[1].x, m.game.players[1].y - g.players[1].y) < 0.05);
  if (!fall) { const { jump } = online(l, { delay: 9, steps: 1500, buttons: walk }); assert.ok(jump < 0.32, 'a jump of ' + jump); }
});
test('a key press shows on the very next step', () => {
  const { m, g } = online(Data.LEVELS[0], { delay: 9, steps: 300, buttons: () => ({}) }), x = m.game.players[1].x; for (let i = 0; i < 8; i++) m.step({ x: 1 }); assert.ok(m.game.players[1].x - x > 0.3); assert.ok(g.players[1].x < x + 0.01);
});
test('a tap of a single step gets through a wobbly line, once', () => {
  const taps = i => ({ heart: i > 200 && i % 100 === 0 }), { heard } = online(Data.LEVELS[0], { delay: 5, wobble: 9, steps: 1250, buttons: taps }); assert.equal(heard.filter(e => e.type === 'heart').length, 10);
});
test('late buttons are guessed and then dropped, a pile is caught up, silence means standing still', () => {
  const q = new Queue(), row = (x, b = 0) => [x, 0, b]; q.push(1, [row(1)]); assert.equal(q.take().x, 1); assert.equal(q.take().x, 1); assert.equal(q.ack, 2);
  q.push(2, [row(1, 1), row(0)]); const t = q.take(); assert.equal(t.x, 0); assert.ok(t.grab, 'the late press still counts'); assert.equal(q.ack, 3);
  q.push(4, [row(1)]); q.take(); for (let i = 0; i < 40; i++) q.take(); assert.equal(q.take().x, 0);
  q.push(100, Array.from({ length: 100 }, () => row(1))); q.take(); assert.ok(q.list.length <= 3); const n = q.list.length; q.push(150, [row(1)]); assert.equal(q.list.length, n, 'old numbers do nothing');
});
test('a hidden tab does not save up sounds for later', () => { const m = new Mirror(Data.LEVELS[0], { chefs: 2, me: 1 }), s = wire(new Packer(new Game(Data.LEVELS[0], { seed: 1 })).state()); for (let i = 0; i < 500; i++) m.receive(s, 0, [{ type: 'ding' }]); m.step({}); assert.ok(m.game.events.length <= 60); });
test('only proper buttons are let in', () => {
  assert.deepEqual(cleanInputs({ n: 3, b: [packInput({ x: 5, y: -0.333, grab: true, heart: true })] }), { n: 3, rows: [[1, -0.33, 9]] });
  for (const bad of [null, {}, { n: 0, b: [[0, 0, 0]] }, { n: 1.5, b: [[0, 0, 0]] }, { n: 1, b: [] }, { n: 1, b: 'x' }, { n: 1, b: [[0, 0]] }, { n: 1, b: [['1', 0, 0]] }, { n: 1, b: [[0, null, 0]] }, { n: 1, b: [[0, 0, 16]] }, { n: 1, b: Array(200).fill([0, 0, 0]) }]) assert.equal(cleanInputs(bad), null);
});
test('the bus on the map stays together over a slow line', () => {
  const real = new Drive(0), b = new BusMirror(new Drive(0)), line = []; let jump = 0;
  for (let i = 0; i < 900; i++) { const w = i < 800 ? { x: Math.sin(i / 60), z: Math.cos(i / 45), dash: i % 200 < 5 } : { x: 0, z: 0, dash: false }; real.step(DT, w); if (i % 3 === 0) line.push([i + 6, wire(packBus(real, w))]); while (line.length && line[0][0] <= i) b.receive(line.shift()[1]); const x = b.trip.x, z = b.trip.z; b.step(); jump = Math.max(jump, Math.hypot(b.trip.x - x, b.trip.z - z)); }
  assert.ok(Math.hypot(real.x - b.trip.x, real.z - b.trip.z) < 0.1); assert.ok(jump < 0.8, 'a jump of ' + jump);
});
