'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data, start } = require('./helpers');
for (const f of ['models', 'critters', 'town', 'scenery']) require(path.join(__dirname, '..', 'src', f + '.js'));
const M = globalThis.MSC.Models, V = globalThis.MSC.Scenery;

function check(b, label) {
  assert.ok(b.count > 0, label + ' is empty'); assert.equal(b.top, 0, label + ' leaves the stack uneven');
  for (const [name, q] of b.batches) {
    const m = M.mesh(name);
    assert.ok(m.idx.length > 0 && m.idx.length % 3 === 0, name);
    for (const a of [m.pos, m.nor]) assert.ok(a.every(Number.isFinite), name + ' has bad numbers');
    for (let i = 0; i < m.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(m.nor[i], m.nor[i + 1], m.nor[i + 2]) - 1) < 0.02, name + ' normal ' + i);
    assert.ok(q.data.subarray(0, q.n * M.STRIDE).every(Number.isFinite), label + ' ' + name + ' matrix');
  }
}
const one = (f, label) => { const b = new M.Parts(); f(b); check(b, label); return b; };

test('every food, dish and tool can be built in every state', () => {
  for (const [type, d] of Object.entries(Data.INGREDIENTS)) {
    one(b => M.item(b, { kind: 'ing', type }, 0), type);
    if (d.chop) one(b => M.item(b, { kind: 'ing', type, chopped: true }, 0), type + ' chopped');
    if (d.cook && d.cook.includes('pan')) for (const state of ['cooking', 'done', 'burnt']) one(b => M.item(b, { kind: 'pan', contents: [type], state, hot: true }, 1), type + ' pan ' + state);
  }
  for (const r of Object.values(Data.RECIPES)) for (let n = 0; n <= r.parts.length; n++) one(b => M.item(b, { kind: 'plate', parts: r.parts.slice(0, n) }, 0), r.name);
  for (const r of Data.POT_RECIPES) for (const state of ['cooking', 'done', 'burnt']) one(b => M.item(b, { kind: 'pot', contents: r.need, state, hot: true }, 1), r.out);
  one(b => M.item(b, { kind: 'dirty', n: 4 }, 0), 'dirty'); one(b => M.item(b, { kind: 'ext' }, 0), 'ext'); one(b => M.flame(b, 1, 1, 0), 'flame');
});
test('every chef in every pose', () => {
  for (const id of ['flan', 'pip', 'mochi', 'nimbus']) for (const o of [{}, { moving: true, walk: 2 }, { carry: true }, { work: 'chop' }, { work: 'wash' }, { cheer: true }]) one(b => M.chef(b, id, { t: 1, scarf: '#ff7a6e', ...o }), id);
});
test('every kitchen builds, and its scenery stays out of the play area', () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id); one(q => M.kitchen(q, g), l.id); let place; const b = one(q => { place = V.build(q, g); }, l.id + ' scenery'), n = b.batches.get('tuft');
    let tris = 0; for (const [name, q] of b.batches) tris += q.n * M.mesh(name).idx.length / 3; assert.ok(tris < 650000, l.id + ' has ' + tris + ' triangles'); if (process.env.SHOW) console.log(l.id, b.count, 'parts', n ? n.n : 0, 'tufts', tris, 'triangles');
    /* the land never rises through the floor, and nothing solid stands on a tile */
    for (let x = 0.1; x < g.w; x += 0.4) for (let z = 0.1; z < g.h; z += 0.4) assert.ok(place.L.at(x, z) < -0.6, l.id + ' land at ' + x + ',' + z);
    for (const [name, q] of b.batches) if (!/flake|land|disc/.test(name)) for (let i = 0; i < q.n; i++) { const d = q.data, o = i * M.STRIDE, x = d[o + 3], y = d[o + 7], z = d[o + 11]; assert.ok(!(x > 0 && x < g.w && z > 0 && z < g.h && y > -0.45), l.id + ' ' + name + ' stands in the kitchen at ' + [x, y, z]); }
    /* creatures: any moment works, and they keep off the floor too */
    for (const t of [0, 0.4, 3.3, 17, 61.7, 240]) { const w = one(q => V.life(q, place, t), l.id + ' life'); for (const [name, q] of w.batches) for (let i = 0; i < q.n; i++) { const o = i * M.STRIDE, [x, y, z] = [3, 7, 11].map(k => q.data[o + k]); assert.ok(!(x > 0.1 && x < g.w - 0.1 && z > 0.1 && z < g.h - 0.1 && y > -0.4), l.id + ' creature ' + name + ' over the floor at t=' + t + ' ' + [x, y, z]); } } 
    for (const p of g.platforms) one(q => M.platform(q, p, l.theme.voidKind, 0), 'platform');
  }
});
test('meshes face outwards', () => {
  for (const n of ['ball', 'pot', 'plate', 'bowl', 'star', 'heart', 'scarf', M.box(1, 0.5, 1, 0.05)]) {
    const m = M.mesh(n); let v = 0;
    for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => m.idx[i + k] * 3), p = m.pos; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
    assert.ok(v > 0, n);
  }
});
test('motion history: a moved part remembers where it was, a teleported one does not', () => {
  const b = new M.Parts(), frame = (x, still) => { b.clear(); b.object('a', still); b.push(x).add('ball', M.INK).pop(); const d = b.batches.get('ball').data; return [d[3], d[15]]; };
  assert.deepEqual(frame(1), [1, 1]); assert.deepEqual(frame(2), [2, 1]); assert.deepEqual(frame(9, true), [9, 9]); assert.deepEqual(frame(10), [10, 9]);
});
test('the light shapes used by scenery are sound, and making one leaves the full shape alone', () => {
  const names = new Set(); for (const l of Data.LEVELS) { const b = new M.Parts(), place = V.build(b, start(l.id)); V.life(b, place, 3); for (const n of b.batches.keys()) names.add(n); } { const b = new M.Parts(); V.title(b); V.titleLife(b, 3); for (const n of b.batches.keys()) names.add(n); }
  for (const n of names) {
    const full = M.mesh(n), size = full.idx.length, m = M.mesh(n + '~'); assert.equal(M.mesh(n), full, n); assert.equal(full.idx.length, size, n); assert.ok(m.idx.length <= size, n);
    assert.ok(m.pos.every(Number.isFinite) && m.nor.every(Number.isFinite), n); assert.ok(m.idx.every(i => i < m.pos.length / 3), n);
    for (let i = 0; i < m.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(m.nor[i], m.nor[i + 1], m.nor[i + 2]) - 1) < 0.02, n + '~ normal');
  }
});
test('every chef wears a hat with a ribbon in the colour of the player, and the caramel is one smooth skin', () => {
  for (const id of ['flan', 'pip', 'mochi', 'nimbus']) { const b = new M.Parts(); M.chef(b, id, { t: 1, scarf: '#ff7a6e' }); assert.equal(b.batches.get('toque') && b.batches.get('toque').n, 1, id); assert.ok(b.batches.get('disc').n >= 1, id); assert.equal((b.batches.get('caramel') || { n: 0 }).n, id === 'flan' ? 1 : 0, id); }
  const g = M.mesh('caramel'); let low = 9, high = -9; for (let i = 0; i < g.pos.length; i += 3) { low = Math.min(low, g.pos[i + 1]); high = Math.max(high, g.pos[i + 1]); } assert.ok(low > 0.38 && high > 0.5, low + ' ' + high); /* no long strands */
});
