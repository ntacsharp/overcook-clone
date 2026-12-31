'use strict';
/* two to four chefs in one kitchen */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Data, Game, Rules, run, press, Bot, DT, start, face } = require('./helpers');
const live = g => { run(g, 3.1); g.events.length = 0; return g; };
const LEVEL = Data.LEVELS[0], SPLIT = Data.LEVELS.find(l => l.split);

test('two chefs play by the same goals and pace as ever', () => {
  for (const l of Data.LEVELS) { const g = new Game(l, { seed: 1 }); assert.equal(g.players.length, 2); assert.equal(g.rush, 1); assert.deepEqual(g.goals, l.stars); }
});
for (const l of Data.LEVELS) test(l.id + ': chefs 3 and 4 start on free floor, one in each half', () => {
  for (const chefs of [3, 4]) {
    const g = new Game(l, { seed: 1, chefs }); assert.equal(g.players.length, chefs);
    const at = g.players.map(p => g.tile(p.x, p.y));
    assert.equal(new Set(at).size, chefs); assert.ok(at.every(t => Rules.WALKABLE.has(t.type) && t.type !== 'portal'));
    for (let i = 2; i < chefs; i++) assert.ok(Math.hypot(at[i].x - at[i - 2].x, at[i].y - at[i - 2].y) < 2.5, 'far from chef ' + (i - 1));
    assert.ok(g.goals.every((s, i) => s > l.stars[i] && s <= l.stars[i] * 1.6));
  }
});
for (const l of Data.LEVELS) test(l.id + ': four chefs mashing buttons, coming and going, lose nothing', () => {
  const g = new Game(l, { seed: 5, chefs: 4 }); g.timeLeft = 9999; const inp = [{}, {}, {}, {}];
  for (let i = 0; i < 60 * 60; i++) {
    if (i % 9 === 0) for (const q of inp) { if (g.rng() < 0.4) { q.x = Math.round(g.rng() * 2 - 1); q.y = Math.round(g.rng() * 2 - 1); } q.grab = g.rng() < 0.35; q.use = g.rng() < 0.4; q.dash = g.rng() < 0.08; }
    if (i % 400 === 399) { const k = 1 + Math.floor(g.rng() * 3); if (g.players[k].away) g.comeback(k); else g.leave(k); }
    g.step(DT, inp);
  }
  g.nextEmber = Infinity; run(g, 6, []);
  const items = [...g.tiles.map(t => t.item), ...g.players.map(p => p.held), ...g.floor.map(f => f.item)].filter(Boolean);
  const plates = items.reduce((n, it) => n + (it.kind === 'plate' ? 1 : it.kind === 'dirty' ? it.n : 0), 0) + g.tiles.reduce((n, t) => n + t.clean + t.dirty, 0) + g.returns.reduce((n, r) => n + r.n, 0);
  assert.equal(plates, g.tiles.filter(t => t.ch === 'D').length);
  for (const [kind, ch] of [['bowl', 'M'], ['tray', 'O'], ['ext', 'E']]) assert.equal(items.filter(i => i.kind === kind).length + g.limbo.filter(i => i.kind === kind).length, g.tiles.filter(t => t.ch === ch).length, kind);
});
test('any two chefs push each other apart, and any two can share a big heart', () => {
  const g = live(new Game(LEVEL, { seed: 1, chefs: 4 })), [, , c, d] = g.players;
  Object.assign(d, { x: c.x + 0.1, y: c.y }); run(g, 0.2, []); assert.ok(Math.hypot(c.x - d.x, c.y - d.y) >= Rules.R * 2 - 0.02);
  g.step(DT, [{}, {}, { heart: true }, { heart: true }]); assert.ok(g.events.some(e => e.type === 'bigheart'));
});
test('a chef whose player is gone puts things down safely, stays out, and can come back', () => {
  const g = live(new Game(LEVEL, { seed: 1, chefs: 3 })), p = g.players[2], ext = g.tiles.find(t => t.item && t.item.kind === 'ext'), it = ext.item;
  ext.item = null; p.held = it; g.leave(2); assert.equal(p.held, null); run(g, 5, [{}, {}, { x: 1, grab: true }]);
  assert.ok(p.dead > 0 && p.away); assert.equal(ext.item, it); assert.equal(g.rush, 1); assert.deepEqual(g.goals, LEVEL.stars);
  g.comeback(2); assert.equal(p.dead, 0); assert.equal(g.rush, 1, 'goals never rise again in a round'); run(g, 0.5, [{}, {}, { x: 1 }]); assert.ok(p.x !== p.spawn.x);
});
test('in a kitchen with two sealed halves neither half is left empty', () => {
  const g = live(new Game(SPLIT, { seed: 1, chefs: 4 })), [a, b, c] = g.players, side = b.spawn; g.leave(3); assert.notEqual(c.spawn, side);
  g.leave(1); assert.equal(c.spawn, side); assert.ok(Math.hypot(c.x - side.x, c.y - side.y) < 0.01); assert.ok(!a.away && !c.away);
});
test('a dry step walks like the real one and leaves the kitchen alone', () => {
  const real = live(new Game(LEVEL, { seed: 1 })), ghost = live(new Game(LEVEL, { seed: 1 })), q = i => ({ x: Math.sin(i / 9), y: Math.cos(i / 13), dash: i % 50 < 5 });
  Object.assign(real.players[1], { away: true, dead: 1e9 });
  for (let i = 0; i < 300; i++) { real.step(DT, [q(i), {}]); ghost.stepPlayer(ghost.players[0], q(i), DT, true); assert.ok(Math.hypot(real.players[0].x - ghost.players[0].x, real.players[0].y - ghost.players[0].y) < 1e-9); }
  const before = JSON.stringify(ghost.tiles.map(t => [t.type, t.prog, t.dirty, t.item && t.item.kind])); face(ghost, 0, ghost.tiles.find(t => t.crate));
  ghost.stepPlayer(ghost.players[0], { grab: true, use: true, heart: true }, DT, true); assert.equal(ghost.players[0].held, null); assert.equal(JSON.stringify(ghost.tiles.map(t => [t.type, t.prog, t.dirty, t.item && t.item.kind])), before);
});
