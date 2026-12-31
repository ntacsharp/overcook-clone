'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Data, Game, Rules, start, run, press, Bot, DT } = require('./helpers');

/* flood fill on a fine grid; platforms count as floor everywhere they travel */
function reach(g, from, usePlatforms) {
  const S = 5, key = (x, y) => y * g.w * S + x, seen = new Set();
  const ok = (x, y) => {
    const px = (x + 0.5) / S, py = (y + 0.5) / S, t = g.tile(px, py);
    if (!t || g.solid(t)) return false;
    if (Rules.WALKABLE.has(t.type)) return true;
    return usePlatforms && g.platforms.some(p => px >= p.bx && px <= p.bx + p.w + p.dx && py >= p.by && py <= p.by + p.h + p.dy);
  };
  const todo = [[Math.floor(from.x * S), Math.floor(from.y * S)]];
  while (todo.length) {
    const [x, y] = todo.pop();
    if (seen.has(key(x, y)) || !ok(x, y)) continue;
    seen.add(key(x, y));
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    const t = g.tile(x / S, y / S);
    if (t.type === 'portal') for (const o of g.portals) if (o !== t) todo.push([o.x * S + 2, o.y * S + 2]);
  }
  return t => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => seen.has(key((t.x + d[0]) * S + 2, (t.y + d[1]) * S + 2)));
}

for (const level of Data.LEVELS) {
  test(level.id + ': map is rectangular and has what the menu needs', () => {
    assert.ok(level.map.every(r => r.length === level.map[0].length), level.map.map(r => r.length).join());
    const g = start(level.id);
    assert.equal(g.players.length, 2);
    const need = new Set(['P', 'R', 'D', 'T', 'M', 'O', 'E', 'W']), crate = i => Object.keys(Data.CRATES).find(k => Data.CRATES[k] === i);
    if (level.stage === 'treehouse') need.delete('W'); /* the first stage has plates to spare */
    for (const r of g.menu) for (const part of r.parts) {
      const bake = Data.BAKES[part], type = part.split(':')[0];
      if (bake ? bake.rolled : Data.INGREDIENTS[type].work) need.add('C');
      for (const i of bake ? Data.MIXES[bake.from] : [type]) need.add(crate(i));
    }
    /* and nothing on the shelves that no order asks for */
    for (const t of g.tiles) if (t.crate) assert.ok(need.has(t.ch), 'useless crate of ' + t.crate);
    for (const ch of need) assert.ok(g.tiles.some(t => t.ch === ch), 'missing ' + ch);
  });
  test(level.id + ': both chefs can get to everything, or a belt joins the halves', () => {
    const g = start(level.id);
    const [a, b] = g.players.map(p => reach(g, p.spawn, true));
    const [a0, b0] = g.players.map(p => reach(g, p.spawn, false));
    const useful = g.tiles.filter(t => 'CPRWTEDMO'.includes(t.ch) || t.crate);
    for (const t of useful) {
      assert.ok(a(t) || b(t), 'unreachable ' + t.ch + ' at ' + t.x + ',' + t.y);
      if (!level.split) assert.ok(a(t) && b(t), 'one-sided ' + t.ch + ' at ' + t.x + ',' + t.y);
    }
    /* a bin and an extinguisher on foot wherever there is an oven */
    for (const r of [a0, b0]) if (useful.some(t => t.type === 'oven' && r(t))) for (const ch of 'TE') assert.ok(useful.some(t => t.ch === ch && r(t)), 'oven without ' + ch);
  });
  test(level.id + ': the bot cooks every dish on the menu', () => {
    const g = start(level.id); g.timeLeft = 9999; g.nextEmber = Infinity; /* the lava has its own tests */
    const bot = new Bot(g);
    for (const r of g.menu) bot.cook(r);
    assert.equal(g.stats.served + g.stats.wrong, g.menu.length);
  });
  test(level.id + ': after random button mashing the kitchen still works', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = new Game(level, { seed }); g.timeLeft = 99999;
      const plates = g.tiles.filter(t => t.ch === 'D').length;
      const inp = [{}, {}];
      for (let i = 0; i < 60 * 150; i++) {
        if (i % 9 === 0) for (const q of inp) {
          if (g.rng() < 0.4) { q.x = Math.round(g.rng() * 2 - 1); q.y = Math.round(g.rng() * 2 - 1); }
          q.grab = g.rng() < 0.35; q.use = g.rng() < 0.4; q.dash = g.rng() < 0.08; q.heart = g.rng() < 0.05;
        }
        g.step(DT, inp);
      }
      g.nextEmber = Infinity; run(g, 6);
      const items = [...g.tiles.map(t => t.item), ...g.players.map(p => p.held), ...g.floor.map(f => f.item)].filter(Boolean);
      const count = items.reduce((n, it) => n + (it.kind === 'plate' ? 1 : it.kind === 'dirty' ? it.n : 0), 0) + g.tiles.reduce((n, t) => n + t.clean + t.dirty, 0) + g.returns.reduce((n, r) => n + r.n, 0);
      assert.equal(count, plates, 'plates, seed ' + seed);
      for (const k of ['bowl', 'tray', 'ext']) assert.equal(items.filter(i => i.kind === k).length + g.limbo.filter(i => i.kind === k).length, g.tiles.filter(t => t.ch === { bowl: 'M', tray: 'O', ext: 'E' }[k]).length, k + ', seed ' + seed);
      const other = new Bot(g, 1); other.drop();
      const bot = new Bot(g); bot.recover();
      for (const r of g.menu) bot.cook(r);
    }
  });
}
test('nine stages of three levels, each stage one size, and every recipe is on some menu', () => {
  assert.equal(Data.STAGES.length, 9); assert.equal(Data.LEVELS.length, 27);
  for (const s of Data.STAGES) { assert.equal(s.levels.length, 3); assert.equal(new Set(s.levels.map(l => l.map.length + 'x' + l.map[0].length)).size, 1, s.id); }
  assert.deepEqual([...new Set(Data.LEVELS.flatMap(l => l.menu))].sort(), Object.keys(Data.RECIPES).sort());
  assert.equal(new Set(Data.LEVELS.map(l => l.id)).size, 27);
});
