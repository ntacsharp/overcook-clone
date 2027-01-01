'use strict';
/* the recipe pages: every step is true to the rules, and nothing on the page overlaps */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { Data } = require('./helpers');
globalThis.window = globalThis; globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }) };
for (const f of ['art', 'render', 'models', 'guide']) require(path.join(__dirname, '..', 'src', f + '.js'));
const { Guide, Game } = globalThis.MSC, all = Object.values(Data.RECIPES);

test('following a page step by step makes exactly that dish', () => {
  for (const [id, r] of Object.entries(Data.RECIPES)) {
    const g = new Game({ ...Data.LEVELS[0], menu: [id], weights: [1] }, { seed: 1 }), list = Guide.steps(r); let held = null; const ready = [];
    for (const s of list) {
      if (s.at === 'mixer') { const bowl = { kind: 'bowl', contents: [], state: 'empty' }; for (const q of s.from) assert.ok(g.combine({ kind: 'ing', type: q.type }, bowl), id + ' ' + q.type); held = g.scrape(bowl); assert.equal(held.type, s.to.type, id); }
      else if (s.at === 'board' && !s.side) { assert.equal(Data.INGREDIENTS[held.type].work, 'roll'); held.chopped = true; }
      else if (s.at === 'board') { assert.equal(Data.INGREDIENTS[s.from[0].type].work, 'chop'); ready.push({ kind: 'ing', type: s.from[0].type, chopped: true }); }
      else if (s.at === 'oven') { const tray = { kind: 'tray', contents: [], state: 'empty' }; assert.ok(g.combine(held, tray), id + ' goes in the oven'); tray.state = 'done'; held = tray; assert.deepEqual(tray.contents, [s.to.bake]); }
      else if (s.at === 'plate') { const plate = { kind: 'plate', parts: [] }; assert.ok(g.combine(plate, held), id); for (const q of [...ready, ...s.loose.map(l => ({ kind: 'ing', type: l.type }))]) assert.ok(g.combine(q, plate), id + ' takes ' + q.type); assert.deepEqual([...plate.parts].sort(), [...r.parts].sort(), id); held = plate; }
    }
    assert.equal(list[list.length - 1].at, 'hatch'); assert.equal(held.kind, 'plate');
  }
});
test('everything on a page is inside it and apart from the rest, and the numbers run from 1', () => {
  for (const r of all) {
    const { stations, things, arrows, list } = Guide.layout(r), H = Guide.height(r), spots = [...stations.map(s => [s.x, s.y, s.size * 0.33, s.s.title]), ...things.map(t => [t.x, t.y, t.size / 2 - 8, JSON.stringify(t.q)])];
    for (const [x, y, k, n] of spots) assert.ok(x - k > 20 && x + k < Guide.WIDE - 20 && y - k > 110 && y + k < H - 20, r.name + ': ' + n + ' is off the page');
    spots.forEach((a, i) => spots.slice(i + 1).forEach(b => assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > a[2] + b[2] - 12, r.name + ': ' + a[3] + ' lies on ' + b[3])));
    assert.deepEqual(stations.map(s => s.no).sort((a, b) => a - b), list.map((_, i) => i + 1), r.name);
    for (const a of arrows) assert.ok(a.bend || a.p[1][0] - a.p[0][0] > 40, r.name + ': an arrow is too short');
    assert.equal(r.parts.filter(p => p.endsWith(':chop')).length < 2 && r.parts.filter(p => !Data.BAKES[p] && !p.includes(':')).length < 2, true, r.name + ' needs a third row');
  }
});
test('a page can be read aloud: it names every ingredient and the key', () => {
  for (const r of all) { const w = Guide.words(r, 'G'); assert.ok(w.startsWith(r.name)); assert.ok(!/undefined|\{/.test(w), w); for (const p of r.parts) { const q = p.split(':')[0]; if (Data.INGREDIENTS[q]) assert.ok(w.includes(Data.INGREDIENTS[q].name), w); } }
});
