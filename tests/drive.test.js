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

test('there is one stop for each of the 27 kitchens, in order, three to a land, and nothing stands on the road or in a stop', () => {
  assert.deepEqual(D.STOPS.map(s => s.id), Data.LEVELS.map(l => l.id)); assert.deepEqual(D.MARKS.map(m => m.id), Data.STAGES.map(l => l.id));
  for (const s of D.ALL) {
    assert.ok(D.nearest(s.x, s.z).d > D.WIDE + s.r, 'on the road: ' + JSON.stringify(s));
    for (const p of D.STOPS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > s.r + D.BUS + 0.6, 'in the way of ' + p.id);
  }
  D.STOPS.forEach((a, i) => D.STOPS.forEach((b, k) => { if (i < k) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > D.PAD * 2 + 1, a.id + ' touches ' + b.id); }));
  for (const m of D.MARKS) assert.ok(D.coast(m.x, m.z) > 2.5, m.id + ' stands in the sea');
  for (const s of D.STOPS) assert.ok(!D.BRIDGE[s.at], s.id + ' is on a bridge');
});
/* the shortest way over the roads: neighbours in a run, and points of other roads that touch */
function way(from, to) {
  const n = D.ROAD.length, cost = Array(n).fill(1e9), back = Array(n), open = new Set([from]); cost[from] = 0;
  while (open.size) { let i = -1; for (const k of open) if (i < 0 || cost[k] < cost[i]) i = k; open.delete(i); if (i === to) break; for (let k = 0; k < n; k++) { const a = D.ROAD[i], b = D.ROAD[k], d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.75 && cost[i] + d < cost[k]) { cost[k] = cost[i] + d; back[k] = i; open.add(k); } } }
  const out = [to]; while (out[0] !== from) { assert.ok(back[out[0]] !== undefined, 'no road there'); out.unshift(back[out[0]]); } return out;
}
test('the roads join up: the bus can follow them from each stop to the next, and to the end of the pier', () => {
  const d = new D.Drive(0, true); let hits = 0; const ends = [...D.STOPS.slice(1).map(s => s.at), D.RUNS[5].to, D.STOPS[12].at, D.STOPS[0].at];
  for (const end of ends) { const path = way(D.nearest(d.x, d.z).i, end); let k = 0, t = 0; const goal = D.ROAD[end]; for (; t < 60 * 25 && Math.hypot(goal.x - d.x, goal.z - d.z) > 1.2; t++) { while (k < path.length - 1 && Math.hypot(D.ROAD[path[k]].x - d.x, D.ROAD[path[k]].z - d.z) < 2) k++; const p = D.ROAD[path[k]]; d.step(DT, towards(d, p.x, p.z, k > path.length - 6)); hits += d.events.filter(e => e.type === 'bump').length; d.events.length = 0; } assert.ok(t < 60 * 25, 'never reached point ' + end); }
  assert.equal(hits, 0);
});
test('it is a map, not a ring: roads fork, end and cross water, and no two lands are the same size', () => {
  const ends = D.RUNS.flatMap(r => [D.ROAD[r.from], D.ROAD[r.to]]), alone = ends.filter(p => D.ROAD.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 3 && D.RUNS[q.run] !== D.RUNS[p.run]).length === 0); assert.ok(alone.length >= 4, 'dead ends: ' + alone.length);
  assert.ok(D.BRIDGE.filter(Boolean).length > 12); const size = D.SITES.map(() => 0); let sea = 0, all = 0; for (let x = -41; x <= 41; x++) for (let z = -29; z <= 29; z++) { all++; if (D.coast(x, z) > 0) size[D.region(x, z).a]++; else sea++; } assert.ok(sea / all > 0.25 && sea / all < 0.6, 'sea ' + sea / all); assert.ok(Math.max(...size) / Math.min(...size) > 1.3, size.join());
});
/* drive one way for a while; does it get anywhere? */
function away(x, z) { let far = 0; for (let q = 0; q < 16; q++) { const d = new D.Drive(0); Object.assign(d, { x, z, yaw: q / 8 * Math.PI, v: 0 }); for (let t = 0; t < 100; t++) { d.step(DT, { x: Math.sin(q / 8 * Math.PI), z: Math.cos(q / 8 * Math.PI), dash: false }); d.events.length = 0; } far = Math.max(far, Math.hypot(d.x - x, d.z - z)); } return far; }
test('a bridge is level all along, and there are planks under the bus wherever it counts as dry', () => {
  D.ROAD.forEach((p, i) => { if (!D.BRIDGE[i]) return; for (const k of [0.1 - D.DECK, 0, D.DECK - 0.1]) { const l = D.level(p.x - p.dz * k, p.z + p.dx * k); assert.ok(!l.wet && Math.abs(l.y) < 0.3, 'not on the planks: ' + l.y); } });
  for (let x = -41; x < 41; x += 0.31) for (let z = -29; z < 29; z += 0.31) { const l = D.level(x, z); assert.ok(l.y >= D.SEA - D.DRAFT - 1e-6 && l.y < 3); if (!l.wet && l.y < D.SEA) assert.fail('drives on the bottom of the sea'); if (!l.wet && D.coast(x, z) < -0.6) assert.ok(D.nearest(x, z).d < D.DECK + 0.3, 'stands on air at ' + x.toFixed(1) + ',' + z.toFixed(1)); }
});
test('it never gets stuck: not by the shore, on an islet, in a corner of the tray, nor beside anything solid', () => {
  const spots = []; for (let x = -40; x <= 40; x += 2.3) for (let z = -28; z <= 28; z += 2.3) spots.push([x, z]); for (const s of D.SOLID) for (let a = 0; a < 8; a++) spots.push([s.x + Math.sin(a * 0.785) * (s.r + D.BUS + 0.02), s.z + Math.cos(a * 0.785) * (s.r + D.BUS + 0.02)]); for (const [x, z] of D.ISLETS) spots.push([x + 1.7, z], [x - 1.7, z]);
  let n = 0; for (const [x, z] of spots) { if (D.inside(x, z) < D.BUS || D.SOLID.some(s => Math.hypot(s.x - x, s.z - z) < s.r + D.BUS)) continue; n++; assert.ok(away(x, z) > 6, 'stuck at ' + x.toFixed(1) + ',' + z.toFixed(1)); } assert.ok(n > 500);
});
test('tires give way to floats on every water, and come back on land', () => {
  const at = (x, z, yaw = 0) => Object.assign(new D.Drive(0), { x, z, yaw, v: 0 }), rest = (d, n = 60) => { const out = []; for (let t = 0; t < n; t++) { d.step(DT, none); out.push(...d.events.map(e => e.type)); d.events.length = 0; } return out; };
  for (const w of [...D.WATERS, { x: -5, z: 28 }, { x: -40, z: -28 }]) { const d = at(w.x, w.z); assert.deepEqual(rest(d), ['afloat']); assert.equal(d.float, 1); assert.ok(d.wet); }
  assert.ok(D.WATERS.length >= 4); for (const s of D.STOPS) { const d = at(s.x, s.z); assert.deepEqual(rest(d), []); assert.equal(d.float, 0); } D.ROAD.forEach((p, i) => { if (i % 3) return; const d = at(p.x, p.z, Math.atan2(p.dx, p.dz)); rest(d, 3); assert.equal(d.float, 0, 'floats on the road'); });
  for (const w of D.WATERS) for (const a of [0, 1.57, 3.14, 4.71]) { const L = w.r + 2.2, x = w.x - Math.sin(a) * L, z = w.z - Math.cos(a) * L; if (D.SOLID.some(s => Math.hypot(s.x - w.x, s.z - w.z) < s.r + L + 1)) continue; const d = at(x, z, a), seen = []; let top = 0; for (let t = 0; t < 150; t++) { d.step(DT, { x: Math.sin(a), z: Math.cos(a), dash: false }); top = Math.max(top, d.float); seen.push(...d.events.filter(e => /afloat|ashore/.test(e.type)).map(e => e.type)); d.events.length = 0; } assert.equal(top, 1, 'fully blown up, in small ponds too'); assert.equal(seen[0], 'afloat'); assert.ok(seen.length <= 4, 'flickers: ' + seen); }
});
test('from the open sea the bus can drive back to every stop', () => {
  for (const s of D.STOPS) { let ok = false; for (let a = 0; a < 24 && !ok; a++) { const x = Math.max(-40, Math.min(40, s.x + Math.sin(a * 0.262) * 60)), z = Math.max(-28, Math.min(28, s.z + Math.cos(a * 0.262) * 60)), d = Object.assign(new D.Drive(0), { x, z, yaw: Math.atan2(s.x - x, s.z - z) }); if (!D.level(x, z).wet) continue; for (let t = 0; t < 900 && !ok; t++) { d.step(DT, towards(d, s.x, s.z)); d.events.length = 0; ok = Math.hypot(d.x - s.x, d.z - s.z) < D.PAD * 0.6; } } assert.ok(ok, s.id + ' cannot be reached from the sea'); }
});
test('it starts on the road before a stop, or parked in it', () => {
  Data.LEVELS.forEach((l, i) => { const a = new D.Drive(i), b = new D.Drive(i, true); clear(a); clear(b); assert.equal(a.stop, -1); assert.equal(b.stop, i); assert.ok(D.nearest(a.x, a.z).d < 0.1); });
});
test('whatever you do, dashing too, it stays on the map and out of solid things', () => {
  for (const dt of [1 / 60, 1 / 30]) for (let run = 0; run < 12; run++) {
    const d = new D.Drive(run * 5 % 27);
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
  assert.equal(new Set(D.SITES.map(s => s.land)).size, Data.STAGES.length);
  D.STOPS.forEach((s, i) => { assert.equal(s.n, Data.LEVELS[i].stageNo); assert.equal(D.region(s.x, s.z).a, s.n, s.id); });
  D.MARKS.forEach((m, i) => { assert.equal(D.region(m.x, m.z).a, i, m.id + ' landmark'); assert.equal(D.HOMES[i].length, 4); assert.ok(D.PROPS.filter(p => p.land === D.SITES[i].land).length >= 3); });
  for (const p of [...D.PROPS, ...D.POOLS]) assert.equal(D.landAt(p.x, p.z), p.land); for (const k of ['owl', 'windmill', 'corn', 'train', 'balloon', 'igloo', 'peak']) assert.ok(D.PROPS.some(p => p.kind === k), k); assert.ok(D.POOLS.some(p => p.land === 'pond'));
  D.HOMES.forEach(l => l.forEach(h => { for (const s of D.ALL) assert.ok(Math.hypot(h.x - s.x, h.z - s.z) > s.r + 1.3, 'an animal lives inside ' + s.kind); assert.ok(D.nearest(h.x, h.z).d > D.WIDE + 0.8); }));
});
test('from the camera, nothing tall hides the road, a stop or the bus standing in it', () => {
  for (const p of D.PROPS) for (let k = 0; k <= p.h * D.HIDE; k += 0.2) { assert.ok(D.nearest(p.x, p.z - k).d > D.WIDE, p.kind + ' hides the road'); for (const s of D.STOPS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z + k) > D.PAD * 0.9, p.kind + ' hides ' + s.id); }
  for (const m of D.MARKS) for (const s of D.STOPS) assert.ok(m.z - s.z < 0.6 || m.z - s.z > 6 || Math.abs(m.x - s.x) > 3.4, m.id + ' stands in front of ' + s.id);
});
test('where a road has no bridge there is firm ground under all of it, and it is never painted as sea', () => {
  for (const r of D.RUNS) for (let i = r.from, n = 0; i <= r.to; i++) { if (D.BRIDGE[i]) n++; else { assert.ok(n === 0 || n > 3, 'a stray plank before point ' + i); n = 0; } }
  const w = D.BOARD.w * 2 + 1; D.ROAD.forEach((p, i) => { if (!D.BRIDGE[i]) for (const k of [-D.WIDE, 0, D.WIDE]) { const x = p.x - p.dz * k, z = p.z + p.dx * k; assert.ok(D.coast(x, z) > 0.4, 'sea by the road at ' + x.toFixed(1) + ',' + z.toFixed(1)); const q = Math.floor(z + D.BOARD.h) * w + Math.floor(x + D.BOARD.w); if (![q, q + 1, q + w, q + w + 1].some(c => { const r = D.nearest(c % w - D.BOARD.w, Math.floor(c / w) - D.BOARD.h); return D.BRIDGE[r.i]; })) for (const c of [q, q + 1, q + w, q + w + 1]) assert.ok(D.GRID[c] > -0.3, 'hole under the road at ' + x.toFixed(1) + ',' + z.toFixed(1) + ': ' + D.GRID[c]); } });
});
test('the road, the stops and the water are level, and the hills stay gentle where the bus goes', () => {
  for (const p of D.ROAD) for (const k of [-D.WIDE, 0, D.WIDE]) assert.ok(Math.abs(D.ground(p.x - p.dz * k, p.z + p.dx * k)) < 1e-6); for (const s of D.STOPS) for (let a = 0; a < 6; a++) assert.ok(Math.abs(D.ground(s.x + Math.sin(a) * D.PAD, s.z + Math.cos(a) * D.PAD)) < 1e-6);
  for (const p of D.POOLS) for (let a = 0; a < 6; a++) assert.ok(Math.abs(D.ground(p.x + Math.sin(a) * p.r, p.z + Math.cos(a) * p.r)) < 1e-6);
  let top = 0; for (let x = -38; x < 38; x += 0.7) for (let z = -25; z < 25; z += 0.7) if (D.dry(x, z) > 1) { top = Math.max(top, D.ground(x, z)); assert.ok(Math.abs(D.ground(x + 0.5, z) - D.ground(x, z)) < 0.5, 'too steep at ' + x + ',' + z); } assert.ok(top > 0.6, 'there are hills');
});
test('small things never stop the bus: it drives right through and they rustle once', () => {
  assert.ok(D.SOFT.length > D.SOLID.length, 'most things are soft'); for (const p of D.PROPS) assert.equal(D.SOLID.includes(p), !p.soft); for (const k of ['pumpkin', 'tree', 'fir', 'corn']) assert.ok(D.SOFT.some(p => p.kind === k), k);
  /* every one of them, from at least one side */
  for (const s of D.SOFT) {
    let through = 0; for (let q = 0; q < 16; q++) {
      const ux = Math.sin(q / 8 * Math.PI), uz = Math.cos(q / 8 * Math.PI), L = s.r + D.BUS + 0.5; let free = true; for (let k = -L; k <= L; k += 0.2) { const x = s.x + ux * k, z = s.z + uz * k; if (D.inside(x, z) < D.BUS + 0.1 || D.SOLID.some(q => Math.hypot(x - q.x, z - q.z) < q.r + D.BUS + 0.1)) free = false; } if (!free) continue;
      const d = new D.Drive(0); Object.assign(d, { x: s.x - ux * L, z: s.z - uz * L, yaw: Math.atan2(ux, uz), v: 3 }); let rustles = 0;
      for (let t = 0; t < 240 && (d.x - s.x) * ux + (d.z - s.z) * uz < L - 0.1; t++) { d.step(DT, { x: ux, z: uz, dash: false }); rustles += d.events.filter(e => e.type === 'rustle' && e.x === s.x && e.z === s.z).length; d.events.length = 0; }
      assert.ok((d.x - s.x) * ux + (d.z - s.z) * uz > L - 0.2, s.kind + ' stopped the bus'); assert.equal(rustles, 1, s.kind + ' rustled ' + rustles + ' times'); through++;
    }
    assert.ok(through > 0, 'no way through the ' + s.kind + ' at ' + s.x.toFixed(1) + ',' + s.z.toFixed(1));
  }
});
test('it is never in deep water on its tires, however it zigzags along the shore', () => {
  let swaps = 0, wet = 0; for (let run = 0; run < 40; run++) { const a = run * 0.9, d = new D.Drive(run * 5 % 27, true); for (let t = 0; t < 1200; t++) { const k = Math.floor(t / (9 + run % 14)) + run * 53, out = D.coast(d.x, d.z) > 0.2 ? 1 : -1, e = 0.4, gx = D.coast(d.x + e, d.z) - D.coast(d.x - e, d.z), gz = D.coast(d.x, d.z + e) - D.coast(d.x, d.z - e), l = Math.hypot(gx, gz) || 1, q = (D.rnd(k) - 0.5) * 2; d.step(run % 2 ? DT : 1 / 30, { x: -gx / l * out + Math.sin(a + k) * q, z: -gz / l * out + Math.cos(a + k) * q, dash: t % 70 === 3 }); assert.ok(!d.wet || d.sail, 'sinks at ' + d.x.toFixed(1) + ',' + d.z.toFixed(1)); wet += d.wet; swaps += d.events.filter(q => q.type === 'afloat').length; d.events.length = 0; } }
  assert.ok(swaps > 100 && wet > 1000, swaps + ' swaps, ' + wet + ' wet');
});
