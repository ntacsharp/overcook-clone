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
test('on a page nothing lies on anything else, trails included, and the trail winds', () => {
  for (const r of all) {
    const { stations, things, trails, start, list } = Guide.layout(r), boxes = [[start.x - start.r, start.y - start.r, start.x + start.r, start.y + start.r, 'start']];
    for (const s of stations) { const w = s.s.at === 'hatch' ? 125 : 84; boxes.push([s.x - w, s.y - 90, s.x + w, s.y + 90, s.s.title], [s.x - 105, s.y - (s.s.at === 'oven' ? 168 : 150), s.x + 105, s.y - 100, s.s.title + ' title'], [s.x - (s.s.at === 'plate' ? 108 : 140), s.y + 106, s.x + (s.s.at === 'plate' ? 108 : 140), s.y + 172, s.s.title + ' hint']); }
    for (const t of things) if (Math.hypot(t.x - start.x, t.y - start.y) > start.r) { const k = t.size * 0.38; boxes.push([t.x - k, t.y - k, t.x + k, t.y + (t.name ? 88 : k), JSON.stringify(t.q)]); }
    for (const b of boxes) assert.ok(b[0] > 30 && b[1] > (b[0] > 760 ? 30 : 175) && b[2] < Guide.WIDE - 30 && b[3] < Guide.HIGH - 30, r.name + ': ' + b[4] + ' is off the page');
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], r.name + ': ' + a[4] + ' lies on ' + b[4])));
    for (const t of trails) { const ways = []; for (let i = 0; i <= 40; i++) { const [x, y, dx, dy] = Guide.along(t, i / 40); ways.push(Math.atan2(dy, dx)); const hit = boxes.find(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]); assert.ok(!hit, r.name + ': a trail crosses ' + (hit && hit[4])); } assert.ok(Math.max(...ways) - Math.min(...ways) > 0.4, r.name + ': a straight trail'); }
    assert.deepEqual(stations.map(s => s.no).sort((a, b) => a - b), list.map((_, i) => i + 1), r.name);
    assert.ok(r.parts.filter(p => p.endsWith(':chop')).length < 2 && r.parts.filter(p => !Data.BAKES[p] && !p.includes(':')).length < 2, r.name + ' needs room for another topping');
  }
});
test('a page can be read aloud: it names every ingredient and the key', () => {
  for (const r of all) { const w = Guide.words(r, 'G'); assert.ok(w.startsWith(r.name)); assert.ok(!/undefined|\{/.test(w), w); for (const p of r.parts) { const q = p.split(':')[0]; if (Data.INGREDIENTS[q]) assert.ok(w.includes(Data.INGREDIENTS[q].name), w); } }
});
