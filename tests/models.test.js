'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data, start } = require('./helpers');
for (const f of ['art', 'models', 'critters', 'town', 'scenery']) require(path.join(__dirname, '..', 'src', f + '.js'));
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
    if (d.work) one(b => M.item(b, { kind: 'ing', type, chopped: true }, 0), type + ' chopped');
  }
  for (const r of Object.values(Data.RECIPES)) for (let n = 0; n <= r.parts.length; n++) one(b => M.item(b, { kind: 'plate', parts: r.parts.slice(0, n) }, 0), r.name);
  for (const [m, need] of Object.entries(Data.MIXES)) for (let n = 0; n <= need.length; n++) for (const state of ['cooking', 'done']) one(b => M.item(b, { kind: 'bowl', contents: need.slice(0, n), state, hot: true, prog: 1 }, 1), m);
  for (const out of Object.keys(Data.BAKES)) for (const state of ['cooking', 'done', 'burnt']) one(b => M.item(b, { kind: 'tray', contents: [out], state, hot: true, prog: 3 }, 1), out);
  one(b => M.item(b, { kind: 'dirty', n: 4 }, 0), 'dirty'); one(b => M.item(b, { kind: 'ext' }, 0), 'ext'); one(b => M.flame(b, 1, 1, 0), 'flame');
});
test('every chef in every pose', () => {
  for (const id of M.SPIRITS) for (const o of [{}, { moving: true, walk: 2 }, { carry: true }, { work: 'chop' }, { work: 'roll' }, { work: 'wash' }, { cheer: true }]) one(b => M.chef(b, id, { t: 1, scarf: '#ff7a6e', ...o }), id);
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
  for (const n of ['ball', 'berry', 'plate', 'bowl', 'star', 'heart', 'scarf', M.box(1, 0.5, 1, 0.05)]) {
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
test('every chef wears the same plain white puffy hat and a scarf in the colour of the player, and the caramel is one smooth skin', () => {
  for (const id of M.SPIRITS) { const b = new M.Parts(); M.chef(b, id, { t: 1, scarf: '#ff7a6e' }); const hat = b.batches.get('toque'), red = M.cloth('#ff7a6e'); assert.equal(hat && hat.n, 1, id); assert.deepEqual([...hat.data.subarray(24, 27)], [1, 1, 1], id); assert.ok([...b.batches.values()].some(q => { for (let i = 0; i < q.n; i++) if (red.every((v, k) => k > 2 || q.data[i * M.STRIDE + 24 + k] === v)) return true; }), id + ' shows no team colour'); assert.equal((b.batches.get('caramel') || { n: 0 }).n, id === 'flan' ? 1 : 0, id); }
  const g = M.mesh('caramel'); let low = 9, high = -9; for (let i = 0; i < g.pos.length; i += 3) { low = Math.min(low, g.pos[i + 1]); high = Math.max(high, g.pos[i + 1]); } assert.ok(low > 0.38 && high > 0.5, low + ' ' + high); /* no long strands */
});
test('the baguette cat has hands that hold things, and nobody pokes through what they carry', () => {
  /* standing and walking, at the size they have in the kitchen: no point of any part above the underside of a dish, wherever a dish covers it */
  for (const id of M.SPIRITS) for (const moving of [false, true]) for (let step = 0; step < 14; step++) {
    const walk = step / 14 * Math.PI * 2, b = new M.Parts(), hold = M.HOLD[id] + (moving ? Math.abs(Math.sin(walk)) * 0.055 : 0); b.push(0, 0, 0, 0, 0, 0, M.BIG).call(M.chef, id, { t: step * 0.37, scarf: '#ff7a6e', carry: true, moving, walk }).pop();
    for (const [n, q] of b.batches) { const p = M.mesh(n).pos; for (let i = 0; i < q.n; i++) { const o = i * M.STRIDE, d = q.data; for (let v = 0; v < p.length; v += 3) { const at = k => d[o + k] * p[v] + d[o + k + 1] * p[v + 1] + d[o + k + 2] * p[v + 2] + d[o + k + 3]; if (at(4) > hold + 0.004 && Math.hypot(at(0), at(8) - 0.08) < 0.4) assert.fail(id + ' ' + n + ' at ' + at(4).toFixed(3) + ' goes through a dish at ' + hold.toFixed(3)); } } }
  }
  const hands = o => { const b = new M.Parts(), skin = M.vinyl('#f8ac10'), out = []; M.chef(b, 'miette', { t: 1, scarf: '#ff7a6e', ...o }); const q = b.batches.get('ball'); for (let i = 0; i < q.n; i++) if (skin.every((v, k) => q.data[i * M.STRIDE + 24 + k] === v)) out.push(q.data[i * M.STRIDE + 7]); return out; };
  assert.equal(hands({}).length, 2); for (const work of ['chop', 'roll', 'wash']) assert.equal(hands({ work }).length, 2, work); assert.ok(Math.min(...hands({ carry: true })) > Math.max(...hands({})) + 0.2, 'the hands go up to carry');
});
test('eleven chefs, each with a move of their own that begins and ends at rest and never jumps', () => {
  const A = globalThis.MSC.Art; assert.equal(A.CHEFS.length, 11); assert.deepEqual(A.CHEFS.map(c => c.id).sort(), [...M.SPIRITS].sort()); assert.equal(new Set(A.CHEFS.map(c => c.move)).size, 11);
  for (const { id } of A.CHEFS) {
    assert.equal(A.move(id, -0.01), null); assert.equal(A.move(id, A.MOVE_TIME), null); let was = A.move(id, 0), far = 0, parts = 0;
    const still = m => { for (const k of ['x', 'y']) assert.ok(Math.abs(m[k]) < 0.03, id + ' ' + k); for (const k of ['turn', 'roll', 'pitch']) assert.ok(Math.abs(m[k] - Math.round(m[k] / Math.PI / 2) * Math.PI * 2) < 0.05, id + ' ' + k); for (const k of ['tall', 'wide']) assert.ok(Math.abs(m[k] - 1) < 0.03, id + ' ' + k); }; still(was);
    for (let s = 1 / 60; s < A.MOVE_TIME; s += 1 / 60) {
      const m = A.move(id, s); for (const k in m) assert.ok(Number.isFinite(m[k]) && Math.abs(m[k] - was[k]) < (/turn|pitch|roll/.test(k) ? 1 : 0.16), id + ' jumps: ' + k + ' at ' + s.toFixed(2)); assert.ok(m.y > -0.12 && m.y < 0.7 && Math.abs(m.x) < 0.7 && m.tall > 0.5 && m.wide > 0.5, id);
      far = Math.max(far, Math.abs(m.x) + Math.abs(m.y) + Math.abs(m.roll) + Math.abs(m.tall - 1)); const b = new M.Parts(); M.chef(b, id, { t: 1, scarf: '#ff7a6e', move: m }); if (parts) assert.equal(b.count, parts, id + ' changes its parts'); parts = b.count; was = m;
    }
    assert.ok(far > 0.25, id + ' hardly moves'); still(was);
  }
});
test('packets, the cooker and the dish return are closed shapes that face outwards', () => {
  for (const n of ['word:FLOUR', 'word:MILK', 'word:CREAM', 'prism:0.07,-0.47,0,0.48,0,0.48,0.1,-0.16,0.5,-0.47,0.5', 'prism:0.31,-0.13,0,0.13,0,0.03,0.12,-0.03,0.12', 'holed', 'dishwell', 'arrow']) for (const e of ['', '~']) {
    const m = M.mesh(n + e), p = m.pos; let v = 0, bad = 0;
    for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(q => p[m.idx[i + k] * 3 + q])), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; v += a[0] * f[0] + a[1] * f[1] + a[2] * f[2]; if (f.reduce((s, x, k) => s + x * (m.nor[m.idx[i] * 3 + k] + m.nor[m.idx[i + 1] * 3 + k] + m.nor[m.idx[i + 2] * 3 + k]), 0) < -1e-9) bad++; }
    assert.ok(v > 0, n + e + ' is inside out'); assert.equal(bad, 0, n + e);
  }
  const low = Math.min(...M.mesh('dishwell').pos.filter((v, i, a) => i % 3 === 1 && Math.hypot(a[i - 1], a[i + 1]) < 0.05 && v > -0.1)); assert.ok(low < -0.08, 'the return has a hollow');
});
