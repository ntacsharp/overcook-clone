'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data } = require('./helpers');
require(path.join(__dirname, '..', 'src', 'drive.js'));
const D = globalThis.MSC.Drive, DT = 1 / 60, none = { x: 0, z: 0, dash: false };

/* push towards a point */
function towards(d, x, z, slow) { const l = Math.hypot(x - d.x, z - d.z) || 1, k = slow ? 0.5 : 1; return { x: (x - d.x) / l * k, z: (z - d.z) / l * k, dash: false }; }
function clear(d) { for (const s of D.SOLID) assert.ok(Math.hypot(d.x - s.x, d.z - s.z) > s.r + D.BUS - 0.08, 'inside something at ' + d.x.toFixed(1) + ',' + d.z.toFixed(1)); assert.ok(D.inside(d.x, d.z) > D.BUS - 0.08, 'off the map'); }

test('there is one stop for each kitchen, in order, and nothing stands on the road or in a stop', () => {
  assert.deepEqual(D.STOPS.map(s => s.id), Data.LEVELS.map(l => l.id));
  for (const s of D.SOLID) {
    assert.ok(D.nearest(s.x, s.z).d > D.WIDE + s.r, 'on the road: ' + JSON.stringify(s));
    for (const p of D.STOPS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > s.r + D.BUS + 0.6, 'in the way of ' + p.id);
  }
  D.STOPS.forEach((a, i) => D.STOPS.forEach((b, k) => { if (i < k) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > D.PAD * 2 + 1, a.id + ' touches ' + b.id); }));
  for (const s of D.STOPS) assert.ok(D.inside(s.mark.x, s.mark.z) > 0, s.id + ' is off the map');
});
test('the bus can follow the road right round and pull in at every stop', () => {
  const d = new D.Drive(0); let hits = 0;
  for (let i = 0; i < D.STOPS.length; i++) {
    const s = D.STOPS[i]; let t = 0;
    for (; t < 60 * 15 && d.stop !== i; t++) { const n = D.nearest(d.x, d.z).i, left = (s.at - n + D.ROAD.length) % D.ROAD.length, p = left < 9 ? s : D.ROAD[(n + 7) % D.ROAD.length]; d.step(DT, towards(d, p.x, p.z, left < 9)); hits += d.events.filter(e => e.type === 'bump').length; d.events.length = 0; }
    assert.equal(d.stop, i, 'never reached ' + s.id);
  }
  assert.equal(hits, 0);
});
test('it starts on the road before a stop, or parked in it', () => {
  Data.LEVELS.forEach((l, i) => { const a = new D.Drive(i), b = new D.Drive(i, true); clear(a); clear(b); assert.equal(a.stop, -1); assert.equal(b.stop, i); assert.ok(D.nearest(a.x, a.z).d < 0.1); });
});
test('whatever you do, dashing too, it stays on the map and out of solid things', () => {
  for (const dt of [1 / 60, 1 / 30]) for (let run = 0; run < 12; run++) {
    const d = new D.Drive(run % 8);
    for (let t = 0; t < 1500; t++) { const k = Math.floor(t / 25) + run * 71; d.step(dt, { x: Math.round(D.rnd(k) * 2.98 - 1.49), z: Math.round(D.rnd(k + 0.4) * 2.98 - 1.49), dash: t % 4 < 2 }); clear(d); assert.ok(Number.isFinite(d.v + d.yaw)); }
  }
});
test('dash is a short burst, faster than driving, and needs a rest and a new press', () => {
  const d = new D.Drive(0); const run = (s, i) => { for (let t = 0; t < s; t += DT) d.step(DT, i); };
  d.step(DT, { ...none, dash: true }); assert.equal(d.dashT, 0, 'a button held from the screen before does nothing');
  d.step(DT, none); d.step(DT, { ...none, dash: true }); assert.ok(d.v > 12); assert.equal(d.events.filter(e => e.type === 'dash').length, 1);
  run(0.6, { ...none, dash: true }); assert.equal(d.dashT, 0); run(1, { ...none, dash: true }); assert.equal(d.events.filter(e => e.type === 'dash').length, 1, 'holding does not repeat');
  run(2, none); d.step(DT, { ...none, dash: true }); assert.equal(d.events.filter(e => e.type === 'dash').length, 2);
});
test('the bus goes where you push on the screen, from any direction, and stops when you let go', () => {
  for (const [x, z] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.7, -0.7]]) for (let k = 0; k < 6; k++) {
    const d = new D.Drive(2); Object.assign(d, { x: D.HOMES[0][0].x, z: D.HOMES[0][0].z, yaw: k * 1.05 }); let turned = 0, side = 0;
    for (let t = 0; t < 45; t++) { const y = d.yaw; d.step(DT, { x, z, dash: false }); if (Math.abs(d.yaw - y) > 1e-6) { const s = Math.sign(d.yaw - y); if (side && s !== side) turned++; side = s; } }
    const off = Math.atan2(x, z) - d.yaw; assert.ok(Math.cos(off) > 0.99, 'faces ' + x + ',' + z); assert.ok(turned < 2, 'no wobble');
    for (let t = 0; t < 60; t++) d.step(DT, none); assert.ok(Math.abs(d.v) < 1e-9);
  }
});
test('two players push together, and opposite pushes cancel out', () => {
  assert.deepEqual(D.Drive.wheel([{ x: 1, y: 0 }, { x: -1, y: 0, dash: true }]), { x: 0, z: 0, dash: true });
  const w = D.Drive.wheel([{ x: 1, y: 0 }, { x: 0, y: 1 }]); assert.ok(Math.abs(Math.hypot(w.x, w.z) - 1) < 1e-9 && w.x > 0 && w.z > 0); assert.equal(D.Drive.wheel([{ x: 1, y: 0 }, { x: 1, y: 0 }]).x, 1);
});
test('every kitchen has its own land, with its stop, landmark, things and animals in it', () => {
  assert.equal(new Set(D.SITES.map(s => s.land)).size, Data.LEVELS.length);
  D.STOPS.forEach((s, i) => { assert.equal(D.region(s.x, s.z).a, i, s.id); assert.equal(D.region(s.mark.x, s.mark.z).a, i, s.id + ' landmark'); assert.equal(D.HOMES[i].length, 4); assert.ok(D.PROPS.filter(p => p.land === D.SITES[i].land).length >= 3); });
  for (const p of [...D.PROPS, ...D.POOLS.slice(1)]) assert.equal(D.landAt(p.x, p.z), p.land); for (const k of ['owl', 'windmill', 'train', 'balloon', 'igloo']) assert.ok(D.PROPS.some(p => p.kind === k), k); assert.ok(D.POOLS.some(p => p.land === 'pond'));
  D.HOMES.forEach(l => l.forEach(h => { for (const s of D.SOLID) assert.ok(Math.hypot(h.x - s.x, h.z - s.z) > s.r + 1); assert.ok(D.nearest(h.x, h.z).d > D.WIDE + 0.8); }));
});
test('from the camera, nothing tall hides the road, a stop or the bus standing in it', () => {
  for (const p of D.PROPS) for (let k = 0; k <= p.h * D.HIDE; k += 0.2) { assert.ok(D.nearest(p.x, p.z - k).d > D.WIDE, p.kind + ' hides the road'); for (const s of D.STOPS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z + k) > D.PAD * 0.9, p.kind + ' hides ' + s.id); }
  for (const s of D.STOPS) assert.ok(s.mark.z - s.z < 0.6 || Math.abs(s.mark.x - s.x) > 3.4, s.id + ' stands in front of its stop');
});
test('the road, the stops and the water are level, and the hills stay gentle where the bus goes', () => {
  for (const p of D.ROAD) for (const k of [-1.7, 0, 1.7]) assert.ok(Math.abs(D.ground(p.x - p.dz * k, p.z + p.dx * k)) < 1e-6); for (const s of D.STOPS) for (let a = 0; a < 6; a++) assert.ok(Math.abs(D.ground(s.x + Math.sin(a) * D.PAD, s.z + Math.cos(a) * D.PAD)) < 1e-6);
  for (const p of D.POOLS) for (let a = 0; a < 6; a++) assert.ok(Math.abs(D.ground(p.x + Math.sin(a) * p.r, p.z + Math.cos(a) * p.r)) < 1e-6);
  let top = 0; for (let x = -32; x < 32; x += 0.7) for (let z = -25; z < 25; z += 0.7) if (D.inside(x, z) > 1) { top = Math.max(top, D.ground(x, z)); assert.ok(Math.abs(D.ground(x + 0.5, z) - D.ground(x, z)) < 0.5, 'too steep at ' + x + ',' + z); } assert.ok(top > 0.6, 'there are hills');
});
