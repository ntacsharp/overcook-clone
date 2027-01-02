'use strict';
/* the 3D camera and stage, without a graphics card */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data, start } = require('./helpers');
globalThis.window = globalThis;
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }) };
for (const f of ['models', 'critters', 'town', 'scenery', 'drive', 'route', 'shaders', 'engine', 'art', 'render', 'world']) require(path.join(__dirname, '..', 'src', f + '.js'));
const { Engine: E, World, Models: M, Render } = globalThis.MSC;

function stage() {
  const w = Object.create(World.prototype);
  Object.assign(w, { ids: new WeakMap(), nextId: 1, last: new WeakMap(), bits: [], bitId: 1, time: 1, shake: 0, people: [{}, {}], cinematic: true, overT: 0, k: 0.5, engine: { vp: null } });
  return w;
}
test('inverting a matrix undoes it', () => {
  const m = E.mul4(E.perspective(0.5, 1.7, 1, 100), E.look([3, 8, 9], [1, 0, 2])), i = E.mul4(m, E.invert(m));
  for (let k = 0; k < 16; k++) assert.ok(Math.abs(i[k] - (k % 5 ? 0 : 1)) < 1e-3, 'cell ' + k + ' is ' + i[k]);
});
for (const [W, H] of [[1920, 1080], [1280, 760], [1024, 768], [2560, 1080]]) test('the whole kitchen stays on screen at ' + W + 'x' + H, () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id), w = stage(); Object.assign(w, { W, H });
    /* both chefs in a far corner is the strongest camera lean */
    for (const p of g.players) { p.x = g.w - 1.5; p.y = 1.5; }
    let cam; for (let i = 0; i < 300; i++) { w.time += 0.05; cam = w.gameCamera(g, W, H, 0.05, {}); }
    w.engine.vp = E.mul4(E.perspective(cam.fov, W / H, 1, 160, cam.sx, cam.sy), E.look(cam.eye, cam.at));
    const top = Render.view(g, W, H).top * 0.8;
    for (const x of [0, g.w]) for (const z of [0, g.h]) { const s = w.project(x, 0.56, z); assert.ok(s[0] > -2 && s[0] < W + 2 && s[1] > top && s[1] < H - 30, l.id + ' corner at ' + s.map(Math.round)); }
    assert.ok(w.steady, l.id + ' camera should be settled during play');
  }
});
test('the sweep is over before the count reaches one', () => {
  const g = start('treehouse-1'), w = stage(); g.phase = 'ready';
  g.countdown = 2.9; w.gameCamera(g, 1280, 720, 0.016, {}); assert.equal(w.steady, false);
  g.countdown = 1.0; w.gameCamera(g, 1280, 720, 0.016, {}); assert.equal(w.steady, true);
});
test('drawing glides between rules steps but never across a jump', () => {
  const w = stage(), p = { x: 1, y: 1 }; w.snapshot({ players: [p], flying: [], platforms: [], floor: [] });
  p.x = 1.2; assert.ok(Math.abs(w.ease(p, 0.5)[0] - 1.1) < 1e-9);
  p.x = 6; assert.equal(w.ease(p, 0.5)[0], 6);
});
test('every kitchen can be furnished with everything happening at once', () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id), w = stage(), b = new M.Parts(), lights = [];
    for (const t of g.tiles) { if (t.item && t.item.contents) { t.item.contents = t.item.kind === 'bowl' ? ['flour', 'egg'] : [Object.keys(Data.BAKES)[t.x % 6]]; t.item.prog = 1; t.item.state = 'cooking'; t.item.hot = true; t.item.danger = 0.5; } if (t.type === 'sink') { t.dirty = 2; t.clean = 2; } if (t.type === 'counter' && !t.item) t.fire = 0.5; }
    g.players[0].held = { kind: 'dirty', n: 2 }; g.players[1].spraying = true;
    g.floor.push({ item: { kind: 'ing', type: 'berry' }, x: 2, y: 2 });
    for (const type of ['served', 'chop', 'splash', 'bigheart', 'fire', 'portal']) w.event({ type, x: 2, y: 2 }, g);
    w.furnish(g, b, lights); w.actors(g, b, 0.016, { chefs: ['flan', 'pip'] });
    assert.equal(b.top, 0, l.id); for (const [n, q] of b.batches) assert.ok(q.data.subarray(0, q.n * M.STRIDE).every(Number.isFinite), l.id + ' ' + n);
    assert.ok(lights.flat().every(Number.isFinite));
  }
});

test('every crate shows exactly one of its ingredient', () => {
  const g = start('treehouse-1'), s = g.tiles.find(t => t.crate), count = f => { const b = new M.Parts(); f(b); const n = {}; for (const [k, q] of b.batches) n[k] = q.n; return n; };
  const tile = c => count(b => { s.crate = c; M.kitchen(b, Object.create(g, { tiles: { value: [s] } })); }), bare = (() => { const own = count(b => M.ingredient(b, { type: 'egg' })), all = tile('egg'); for (const k in own) all[k] -= own[k]; return all; })();
  for (const c of Object.values(Data.CRATES)) { const own = count(b => M.ingredient(b, { type: c })), all = tile(c); for (const k of new Set([...Object.keys(own), ...Object.keys(all)])) assert.equal(all[k] || 0, (own[k] || 0) + (bare[k] || 0), c + ' ' + k); }
});

test('a sink is dry until dirty plates are in it, and nothing solid lies in its water', () => {
  const l = Data.LEVELS.find(l => start(l.id).hasSink), g = start(l.id), s = g.tiles.find(t => t.type === 'sink'), w = stage();
  const parts = dirty => { const b = new M.Parts(); s.dirty = dirty; w.furnish(g, b, []); return n => (b.batches.get(n) || { n: 0 }).n; }, dry = parts(0), wet = parts(2), pool = M.box(0.55, 0.02, 0.69, 0.004);
  assert.equal(dry(pool), 0); assert.equal(wet(pool), g.tiles.filter(t => t.type === 'sink' && t.dirty).length); assert.equal(wet('plate') - dry('plate'), 2);
  /* a cupboard top at the height of the water made the two flash through each other */
  const b = new M.Parts(); M.kitchen(b, Object.create(g, { tiles: { value: [s] } })); const y = 0.56 - 0.13; for (const [n, q] of b.batches) for (let i = 0; i < q.n; i++) { const c = corners(n, q.data, i * M.STRIDE), hi = Math.max(...c.map(p => p[1])), wide = Math.min(...[0, 2].map(a => Math.max(...c.map(p => p[a])) - Math.min(...c.map(p => p[a])))); assert.ok(wide < 0.5 || Math.abs(hi - y) > 0.03, n + ' at ' + hi); }
});

test('after a round with stars both chefs dance under confetti, and without stars nobody does', () => {
  for (const score of [0, 9999]) {
    const g = start(Data.LEVELS[0].id), w = stage(), b = new M.Parts(); g.score = score; g.phase = 'over'; let high = 0;
    for (let i = 0; i < 200; i++) { b.clear(); w.actors(g, b, 1 / 60, { chefs: ['mochi', 'toasty'] }); high = Math.max(high, w.bits.length); assert.equal(b.top, 0); }
    if (score) { assert.ok(high > 10 && high <= 170); assert.ok(w.people[0].dance > 3); } else { assert.equal(high, 0); assert.equal(w.people[0].dance, 0); }
  }
});

/* ---------- scenery on the graphics card, with a pretend card ---------- */
const V = globalThis.MSC.Scenery;
function card(quality = 'medium') {
  const e = Object.create(E.Engine.prototype), sent = [], drawn = [];
  const gl = new Proxy({}, { get: (o, k) => k === 'bufferData' ? (_, d) => sent.push(d) : k === 'drawElementsInstanced' ? (...a) => drawn.push(a[4]) : k === 'createVertexArray' || k === 'createBuffer' ? () => ({}) : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => {} });
  Object.assign(e, { gl, quality, geo: n => ({ c: M.mesh(n).idx.length }), vao: () => ({}), point: () => {} });
  return { e, sent, drawn };
}
/* the eight corners of a part, from its shape and its matrix */
function corners(name, d, o) {
  const p = M.mesh(name).pos, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
  return Array.from({ length: 8 }, (_, k) => { const c = [0, 1, 2].map(a => (k >> a) & 1 ? hi[a] : lo[a]); return [0, 4, 8].map(r => d[o + r] * c[0] + d[o + r + 1] * c[1] + d[o + r + 2] * c[2] + d[o + r + 3]); });
}
test('no scenery or creature comes between the camera and the floor', () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id), w = stage(), eye = w.pose(w.fit(g, 1920, 1080, 110, 66)).eye, still = new M.Parts(), place = V.build(still, g), sets = [still];
    for (const t of [0, 5, 23, 71, 160]) { const b = new M.Parts(); V.life(b, place, t); sets.push(b); }
    for (const b of sets) for (const [name, q] of b.batches) if (name !== 'flake' && !name.startsWith('land')) for (let i = 0; i < q.n; i++) for (const c of corners(name, q.data, i * M.STRIDE)) {
      if (c[1] < 0.05) continue; const k = eye[1] / (eye[1] - c[1]), x = eye[0] + (c[0] - eye[0]) * k, z = eye[2] + (c[2] - eye[2]) * k;
      assert.ok(!(x > 1 && x < g.w - 1 && z > 1 && z < g.h - 1), l.id + ': ' + name + ' at ' + c.map(v => v.toFixed(2)) + ' hides the floor at ' + x.toFixed(1) + ',' + z.toFixed(1));
    }
  }
});
test('cutting scenery into patches loses nothing, and what is in view is never skipped', () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id), w = stage(), b = new M.Parts(); V.build(b, g); const { e } = card(), list = e.freezeWide(b), count = {};
    for (const q of list) count[q.name] = (count[q.name] || 0) + q.n; for (const [name, q] of b.batches) assert.equal(count[name] || 0, q.n, l.id + ' ' + name);
    const c = w.pose(w.fit(g, 1920, 1080, 110, 66)), vp = E.mul4(E.perspective(c.fov, 16 / 9, 1, 160, c.sx, c.sy), E.look(c.eye, c.at)), seen = new Set(e.seen(list, vp)), gone = list.filter(q => !seen.has(q));
    assert.ok(gone.length > 0, l.id + ' skips nothing');
    for (const [name, q] of b.batches) if (name !== 'flake') for (let i = 0; i < q.n; i++) for (const p of corners(name, q.data, i * M.STRIDE)) {
      const k = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15], x = (vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / k, y = (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / k; if (k < 1 || Math.abs(x) > 1 || Math.abs(y) > 1) continue;
      assert.ok(list.some(s => s.name === name && seen.has(s) && Math.hypot(p[0] - s.ball[0], p[1] - s.ball[1], p[2] - s.ball[2]) <= s.ball[3] + 0.01), l.id + ' ' + name + ' in view but skipped');
    }
  }
});
test('drawing part of a lawn thins it evenly instead of cutting off its edge', () => {
  const b = new M.Parts(); V.title(b); const { e, sent, drawn } = card('low'), one = new M.Parts(); one.batches.set('tuft', b.batches.get('tuft'));
  const list = e.freezeWide(one), d = sent[0], few = E.LEVELS.low.grass; let at = 0;
  /* how far out each patch's grass reaches, drawn in part and in full */
  for (const q of list) { const reach = k => { let r = 0; for (let i = at; i < at + k; i++) r = Math.max(r, Math.hypot(d[i * M.STRIDE + 3], d[i * M.STRIDE + 11])); return r; }; if (q.n > 40) assert.ok(reach(Math.ceil(q.n * few)) > reach(q.n) * 0.95, 'patch at ' + at); at += q.n; }
  e.draw([list]); assert.deepEqual(drawn, list.map(q => Math.ceil(q.n * few))); drawn.length = 0; e.draw([list], true); assert.equal(drawn.length, 0, 'grass casts no shadow');
});
test('kitchen boxes follow the quality setting, even mid-round', () => {
  const { e } = card('high'), b = new M.Parts(), used = []; b.add(M.box(1, 1, 1, 0.1), M.INK); const list = e.freeze(b); e.gl = new Proxy({}, { get: (o, k) => k === 'drawElementsInstanced' ? (_, c) => used.push(c) : () => {} });
  e.draw([list]); e.quality = 'medium'; e.draw([list]); assert.ok(used[1] < used[0] / 2);
});

test('on Medium and Low the camera does not move at all while cooking', () => {
  for (const quality of ['medium', 'low']) for (const l of Data.LEVELS) {
    const g = start(l.id), w = stage(); w.engine.quality = quality; g.phase = 'play'; const first = JSON.stringify(w.gameCamera(g, 1920, 950, 0.016, {}));
    for (let i = 0; i < 40; i++) { w.time += 0.2; w.shake = 0.3; for (const p of g.players) { p.x += 0.05; p.y += 0.03; } assert.equal(JSON.stringify(w.gameCamera(g, 1920, 950, 0.016, {})), first, l.id); }
  }
});
test('the still opening shot cuts to the whole kitchen before the count reaches one', () => {
  const g = start('pond-1'), w = stage(); w.engine.quality = 'medium'; g.phase = 'ready'; const at = c => { g.countdown = c; return JSON.stringify(w.gameCamera(g, 1920, 950, 0.016, {})); };
  const open = at(2.9); assert.equal(w.steady, false); assert.equal(at(2.2), open); const wide = at(1.8); assert.notEqual(wide, open); assert.equal(w.steady, true); assert.equal(at(0.5), wide); g.phase = 'play'; assert.equal(at(0), wide);
});
test('what never moves is drawn once, and again only when the camera or the kitchen changes', () => {
  const e = Object.create(E.Engine.prototype); let parts = 0, id = 0;
  const gl = new Proxy({}, { get: (o, k) => k === 'drawElementsInstanced' ? (...a) => { parts += a[4]; } : k === 'checkFramebufferStatus' ? () => 1 : k === 'getInternalformatParameter' ? () => [4] : typeof k === 'string' && k.startsWith('create') ? () => ({ id: id++ }) : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => null });
  const prog = { u: { uFar: { at: 0 } } }; Object.assign(e, { gl, canvas: {}, quality: 'medium', scale: 1, targets: null, liveSets: [0, 1].map(() => ({ buf: {}, vaos: new Map() })), meshes: new Map(), common: { mirror: { u: { uVP: { at: 0 }, uFlat: { at: 0 } } } }, progs: { medium: { main: prog, ao: prog } }, use: () => {}, quad: () => {} });
  const g = start('treehouse-1'), w = stage(), near = new M.Parts(), far = new M.Parts(), live = new M.Parts(), wild = new M.Parts(); M.kitchen(near, g); const place = V.build(far, g); V.life(wild, place, 1); w.engine.quality = 'medium'; w.furnish(g, live, []);
  const base = { w: 1920, h: 950, dpr: 1, near: [e.freeze(near)], far: [e.freezeWide(far)], parts: live, wild, scene: place.look, mood: { light: [0.4, 0.8, 0.3], sunlight: [1, 1, 1], fog: [0, 0, 0, 0], exposure: 1, saturation: 1 }, sky: {}, center: [5, 0, 4], radius: 8, lights: [], time: 1, dt: 0.016, hold: true };
  const frame = o => { parts = 0; e.render({ ...base, cam: w.gameCamera(g, 1920, 950, 0.016, {}), ...o }); return parts; }; g.phase = 'play';
  const first = frame(), second = frame(); assert.equal(e.stills, 1); assert.ok(second < first * 0.6, second + ' of ' + first); frame(); assert.equal(e.stills, 1);
  const cam = w.gameCamera(g, 1920, 950, 0.016, {}); frame({ cam: { ...cam, eye: [cam.eye[0] + 1, cam.eye[1], cam.eye[2]] } }); assert.equal(e.stills, 2); frame({ near: [e.freeze(near)], cam: { ...cam, eye: [cam.eye[0] + 1, cam.eye[1], cam.eye[2]] } }); assert.equal(e.stills, 3);
});

test('nothing that moves is baked into the still picture, in any kitchen', () => {
  let sent = null; const gl = new Proxy({}, { get: (o, k) => k === 'bufferData' ? (t, d) => { if (d.length) sent = d; } : typeof k === 'string' && k.startsWith('create') ? () => ({}) : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => null });
  const e = Object.assign(Object.create(E.Engine.prototype), { gl, meshes: new Map(), quality: 'medium' }), freeze = e.freezeWide; let weather = 0;
  for (const l of Data.LEVELS) {
    const far = new M.Parts(); V.build(far, start(l.id));
    for (const [name, b] of far.batches) if (b.n) {
      const list = freeze.call(e, { batches: new Map([[name, b]]) }); let at = 0;
      for (const q of list) for (let i = 0; i < q.n; i++, at++) { const kind = sent[at * M.STRIDE + 34]; assert.equal(q.moves, kind > 5, l.id + ' ' + name); assert.equal(q.wet, kind === 1, l.id + ' ' + name); weather += kind === 7; }
      assert.equal(at, b.n);
    }
  }
  assert.ok(weather > 500);
});
const card3 = (cost, quality = 'medium') => { const e = { quality, scale: 1, next: null, moves: [], setQuality(q) { this.quality = q; this.moves.push(q); } }, p = new E.Pace(); return { e, p, run(s, auto = true) { for (let t = 0; t < s;) { const dt = cost(e); p.tick(dt, e, auto); t += dt; } } }; };
test('a slow computer loses detail before sharpness, and only one step of sharpness', () => {
  const a = card3(e => e.quality === 'medium' ? 0.032 : 0.027 * e.scale); a.run(60); assert.deepEqual([a.e.quality, a.e.scale], ['low', 0.86]);
  const b = card3(e => e.quality === 'medium' ? 0.03 : 0.018); b.run(60); assert.deepEqual([b.e.quality, b.e.scale], ['low', 1]);
  const c = card3(e => 0.032 * e.scale); c.run(60, false); assert.deepEqual([c.e.quality, c.e.scale], ['medium', 0.86]);
});
test('a slow screen keeps its quality, and one hiccup changes nothing', () => {
  const a = card3(() => 1 / 30); a.run(60); assert.deepEqual([a.e.quality, a.e.scale, a.e.moves.length], ['medium', 1, 2]);
  let n = 0; const b = card3(() => ++n < 80 ? 0.04 : 0.016); b.run(30); assert.equal(b.e.moves.length, 0);
});
test('the night map: a landmark at every stop, nothing broken, light enough for a laptop', () => {
  const { Drive: D, Route, Models: M } = globalThis.MSC, b = new M.Parts(); Route.build(b);
  let tri = 0; const at = [];
  for (const [name, q] of b.batches) { tri += M.mesh(name + '~').idx.length / 3 * q.n; for (let i = 0; i < q.n; i++) { const m = q.data.subarray(i * 36, i * 36 + 36); assert.ok(m.every(Number.isFinite), name); if (!/route|road|kerb|tuft/.test(name)) at.push([m[3], m[11]]); } }
  assert.ok(tri < 370000, 'triangles: ' + tri);
  assert.equal(D.MARKS.length, globalThis.MSC.Data.STAGES.length);
  for (const s of D.MARKS) { assert.ok(at.filter(p => Math.hypot(p[0] - s.x, p[1] - s.z) < 3).length > 5, s.id); }
});
test('the bus and the signs draw in every state', () => {
  const { Route, Models: M } = globalThis.MSC, b = new M.Parts();
  for (const dash of [0, 1]) for (const id of M.SPIRITS) { b.clear(); Route.bus(b, { t: 1, v: dash ? 15 : -3, steer: 1, spin: 2, lean: 0.05, dash, stop: false, chefs: [id, id], team: ['#ff7a6e', '#2fc4b8'], cheer: true }); assert.ok(b.count > 40, id); }
  for (const k of [0, 1, 2]) { b.clear(); Route.signs(b, 1, () => k, 0); for (const q of b.batches.values()) assert.ok(q.data.subarray(0, q.n * 36).every(Number.isFinite)); }
});
test('driving draws a frame: seen from the front and above, the bus always in view, never more than eight lights', () => {
  const D = globalThis.MSC.Drive, w = stage(); let f = null, built = 0;
  Object.assign(w, { parts: new M.Parts(), wild: new M.Parts(), mode: 'pick', sky: () => ({}) }); w.engine = { paper: () => ({}), freezeWide: () => { built++; return []; }, hide() {}, render: o => { f = o; } };
  const o = { chefs: ['flan', 'mochi'], k: 0.5, state: () => 1 }, screen = (x, y, z) => { const m = E.mul4(E.perspective(f.cam.fov, f.w / f.h, 1, 160, 0, 0), E.look(f.cam.eye, f.cam.at)), q = [0, 1, 3].map(r => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]); return [q[0] / q[2], q[1] / q[2]]; };
  for (const [W, H] of [[1920, 950], [1024, 768]]) for (let i = 0; i < 8; i++) {
    const d = new D.Drive(i);
    for (let t = 0; t < 300; t++) {
      d.step(1 / 60, { x: Math.sin(t / 40 + i), z: Math.cos(t / 55 + i), dash: t % 90 === 5 }); w.drive(d, W, H, 1, 1 / 60, o); d.events.length = 0;
      const e = f.cam.eye, a = f.cam.at, tilt = Math.atan2(e[1] - a[1], e[2] - a[2]); assert.ok([...e, ...a].every(Number.isFinite)); assert.ok(tilt > 0.8 && tilt < 1, 'tilt ' + tilt); assert.ok(Math.abs(e[0] - a[0]) < 1e-9, 'never turns'); assert.ok(f.lights.length <= 8); assert.equal(f.cut, !t);
      const p = screen(d.x, 1, d.z); assert.ok(Math.abs(p[0]) < 0.93 && Math.abs(p[1]) < 0.86, 'bus at ' + p.map(v => v.toFixed(2)) + ' of ' + d.x.toFixed(1) + ',' + d.z.toFixed(1));
    }
  }
  assert.equal(built, 15, 'the map, what its waters mirror and its weather are built once'); assert.equal(w.mode, '', 'the next menu starts with a cut');
  for (const [W, H] of [[1920, 950], [1280, 1024], [1024, 768], [900, 950]]) {
    const d = new D.Drive(0); for (let t = 0; t < 200; t++) w.drive(d, W, H, 1, 1 / 60, { ...o, wide: true }); const c = f.cam, m = E.mul4(E.perspective(c.fov, W / H, 1, c.far, 0, 0), E.look(c.eye, c.at)); w.engine.vp = m;
    for (const x of [2 - D.BOARD.w, D.BOARD.w - 2]) for (const z of [2 - D.BOARD.h, D.BOARD.h - 2]) { const q = [0, 1, 2, 3].map(r => m[r] * x + m[r + 8] * z + m[r + 12]); assert.ok(q.slice(0, 3).every(v => Math.abs(v) < q[3]), 'the whole board fits, back edge too, at ' + W + 'x' + H); }
    for (const s of D.STOPS) assert.ok(w.spot(s.x, 1, s.z), s.id + ' has its name at ' + W + 'x' + H);
  }
  for (const film of [true, false]) { const d = new D.Drive(3); Object.assign(w, { cinematic: film, trip: null }); w.drive(d, 1920, 950, 1, 1 / 60, o); const near = f.cam.eye[1]; for (let t = 0; t < 12; t++) w.drive(d, 1920, 950, 1, 1 / 60, { ...o, wide: true }); assert.ok(f.cam.eye[1] > near * 1.3, 'Heart answers at once'); for (let t = 0; t < 12; t++) w.drive(d, 1920, 950, 1, 1 / 60, o); assert.ok(film || Math.abs(f.cam.eye[1] - near) < 1e-6, 'and lets go at once'); }
});
test('the map and the kitchens share their lands, and the bus waits by each kitchen without hiding it', () => {
  const { Drive: D, Route, Data, Game } = globalThis.MSC;
  Data.LEVELS.forEach(l => {
    assert.equal(D.SITES[l.stageNo].land, M.LOOK[l.stage].env, l.id); const g = new Game(l, { seed: 1 }), b = new M.Parts(), place = V.build(b, g); Route.park(b, place); const p = place.bus;
    assert.ok(p.z < -1.4 || p.x < -1.6 || p.x > g.w + 1.6, l.id + ': the bus is on the kitchen'); assert.ok(p.z < 0 || p.y + 2 < 1.4, l.id + ': it would hide the counters');
  });
  for (const l of Data.LEVELS) { /* nothing that moves goes through the parked bus */
    const b = new M.Parts(), place = V.build(b, new Game(l, { seed: 1 })); Route.park(b, place); const p = place.bus, wild = new M.Parts(); let hit = 0, all = 0;
    for (let t = 0; t < 400; t += 0.8) { wild.clear(); V.life(wild, place, t); for (const [n, q] of wild.batches) if (n !== 'dot' && n !== 'flake') for (let i = 0; i < q.n; i++) { const m = q.data.subarray(i * 36, i * 36 + 12); all++; if (Math.hypot(m[3] - p.x, m[11] - p.z) < 0.9 && m[7] > p.y + 0.1 && m[7] < p.y + 1.5) hit++; } }
    assert.equal(hit, 0, l.id + ': ' + hit + ' of ' + all + ' parts inside the bus');
  }
  const skies = Route.skies(); assert.equal(skies.length, 9); for (const s of skies) assert.ok(s.parts.count > 40);
});
test('every shape on the map faces outwards, because the map does not draw back sides', () => {
  const { Drive: D, Route } = globalThis.MSC, land = new M.Parts(), wild = new M.Parts(), bus = new M.Parts(); Route.build(land); Route.life(wild, 1, 0, 0, 0); Route.signs(wild, 1, () => 1, 0);
  Route.bus(bus, { t: 1, v: 3, steer: 0.3, spin: 1, lean: 0, dash: 1, stop: false, chefs: ['flan', 'mochi'], team: ['#ff0000', '#00ff00'], cheer: true }); const seen = new Set();
  for (const [set, end] of [[land, '~'], [wild, '~'], [bus, ''], [bus, '~'], ...Route.skies().map(s => [s.parts, '~'])]) for (const [name, q] of set.batches) {
    for (let i = 0; i < q.n; i++) { const m = q.data.subarray(i * 36, i * 36 + 12); assert.ok(m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]) >= 0, name + ' is mirrored'); }
    if (name === 'tuft' || seen.has(name + end)) continue; seen.add(name + end); /* blades of grass are drawn from both sides */
    const { pos: P, nor: N, idx: I } = M.mesh(name + end); let bad = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(r => P[I[i + k] * 3 + r])), u = b.map((v, r) => v - a[r]), w = c.map((v, r) => v - a[r]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (n.reduce((t, v, r) => t + v * (N[I[i] * 3 + r] + N[I[i + 1] * 3 + r] + N[I[i + 2] * 3 + r]), 0) < -1e-9) bad++; }
    assert.ok(bad <= I.length / 3 * 0.06, name + ' faces inwards: ' + bad + ' of ' + I.length / 3);
  }
  assert.ok(seen.size > 100);
});
test('the painted ground gives each land its colour', () => {
  const { Drive: D, Route } = globalThis.MSC, g = Route.tint(), seen = new Set(); for (const s of D.SITES) { const x = Math.round((s.x - g.at[0]) * g.at[2] * g.w), z = Math.round((s.z - g.at[1]) * g.at[3] * g.h), o = (z * g.w + x) * 4; assert.equal(g.data[o + 3] % 8, 0); seen.add([0, 1, 2].map(k => g.data[o + k] >> 4).join()); } assert.ok(seen.size >= 7, 'colours: ' + seen.size);
});
/* an engine whose graphics card is a list of buffers */
function bench() {
  const e = Object.create(E.Engine.prototype); let bound = null; const gl = new Proxy({}, { get: (o, k) => k === 'createBuffer' ? () => ({ d: null }) : k === 'bindBuffer' ? (t, b) => { bound = b; } : k === 'bufferData' ? (t, d) => { bound.d = Float32Array.from(d); } : k === 'bufferSubData' ? (t, at, d) => { bound.d.set(d, at / 4); } : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => null });
  return Object.assign(e, { gl, geo: () => ({ c: 3 }), vao: () => ({}), point: () => {} });
}
test('what is taken out of the map comes back exactly as it was, also when two things share a mesh', () => {
  const b = new M.Parts(), { things } = globalThis.MSC.Route.build(b), e = bench(), list = e.freezeWide(b), copy = () => [...list.where].map(([n, w]) => [n, Float32Array.from(w.buf.d)]), before = copy(), some = things.filter(g => g.bits.length).slice(0, 40); assert.ok(some.length > 20);
  for (const g of some) { e.hide(list, g.bits, true); for (const [n, a, z] of g.bits) for (let i = a; i < z; i++) { const w = list.where.get(n), o = w.to[i] * M.STRIDE; assert.ok(w.buf.d.subarray(o, o + 12).every(v => v === 0), n + ' is still there'); } }
  assert.notDeepEqual(copy(), before); for (const g of some.reverse()) e.hide(list, g.bits, false); assert.deepEqual(copy(), before);
});
test('things turn see-through while the bus is in them, and solid again behind it', () => {
  const D = globalThis.MSC.Drive, w = stage(), hid = []; let f = null;
  Object.assign(w, { parts: new M.Parts(), wild: new M.Parts(), mode: 'pick', sky: () => ({}) }); w.engine = { paper: () => ({}), freezeWide: () => [], hide: (l, bits, gone) => hid.push(gone), render: o => { f = o; } };
  const d = new D.Drive(0), o = { chefs: ['flan', 'mochi'], k: 1, state: () => 1 }, go = n => { for (let i = 0; i < n; i++) w.drive(d, 1920, 950, 1, 1 / 60, o); }; go(2); const s = D.SOFT.find(p => p.kind === 'pumpkin'), g = w.map.things.find(q => q.prop === s); assert.ok(g, 'the pumpkin is on the list');
  const put = (x, z) => Object.assign(d, { x, z, px: x, pz: z }), home = [d.x, d.z];
  put(s.x, s.z); go(60); assert.equal(g.k, 1, 'not before the shadows of the map are drawn'); w.engine.farKey = w.map.land[0]; go(3); assert.ok(g.k < 1 && g.k > 0.3, 'it fades, it does not jump'); go(90); assert.equal(g.k, 0.3); assert.equal(s.ghost, true); assert.ok(w.map.ghosts.count > 0); assert.ok(hid.includes(true));
  put(...home); go(90); assert.equal(g.k, 1); assert.equal(s.ghost, false); assert.equal(hid.filter(v => v).length, hid.filter(v => !v).length, 'everything taken out was put back');
});
test('what never blocks the bus still never hides it: something tall in front of it fades', () => {
  const D = globalThis.MSC.Drive, w = stage(); Object.assign(w, { map: null, trip: { v: 0 } }); const things = []; globalThis.MSC.Route.build(new M.Parts()).things.forEach(g => things.push(Object.assign(g, { k: 1 })));
  w.engine = { farKey: 1, hide() {} }; w.map = { things, ghosts: new M.Parts(), land: [1], sheets: [...Array(9)].map(() => ({})) }; w.trip.events = []; const tall = things.filter(g => g.h > 2 && g.prop); assert.ok(tall.length > 5);
  for (const g of tall) { for (let i = 0; i < 90; i++) w.fade(g.x, g.z - Math.min(1.5, g.h * D.HIDE * 0.7), 1 / 60); assert.ok(g.k <= 0.42, g.prop.kind + ' hides the bus: ' + g.k); }
});
test('a mirror leaves the water line where it is, turns the rest upside down, and a pond draws only in its own box', () => {
  const e = bench(), sent = [], calls = []; e.gl = new Proxy({}, { get: (o, k) => k === 'uniformMatrix4fv' ? (l, t, m) => sent.push({ vp: Float32Array.from(m) }) : k === 'uniform1f' ? (l, v) => { sent[sent.length - 1].flat = v; } : typeof k === 'string' && k === k.toUpperCase() ? k : (...a) => { calls.push([k, ...a]); } });
  Object.assign(e, { shadowS: {}, common: { mirror: { u: { uVP: { at: 0 }, uFlat: { at: 0 } } } }, use() {}, draw() {}, into() {} });
  const vp = E.mul4(E.perspective(0.6, 2, 1, 100, 0, 0), E.look([3, 20, 14], [3, 0, 0])), at = (m, x, h, z) => [0, 1, 2, 3].map(r => m[r] * x + m[r + 4] * h + m[r + 8] * z + m[r + 12]), same = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-3, v + ' is not ' + b[i]));
  const n = e.mirror({ mood: {} }, { vp }, [{ y: -0.5, list: [] }, { y: 0.13, x: 3, z: 0, r: 2, list: [] }, { y: 0.13, x: 300, z: 0, r: 2, list: [] }], { w: 400, h: 200 }); assert.equal(n, 2, 'a pond out of view costs nothing');
  [-0.5, 0.13].forEach((y, i) => { same(at(sent[i].vp, 2, y, 1), at(vp, 2, y, 1)); same(at(sent[i].vp, 2, y + 3, 1), at(vp, 2, y - 3, 1)); assert.ok(sent[i].flat > y && sent[i].flat < y + 0.05); });
  const box = calls.find(c => c[0] === 'scissor'); assert.ok(box[1] > 0 && box[2] > 0 && box[3] < 400 && box[4] < 200); assert.equal(calls.filter(c => c[0] === 'enable' || c[0] === 'disable').pop().join(), 'disable,SCISSOR_TEST');
  const { sheets, things } = globalThis.MSC.Route.build(new M.Parts()); assert.equal(sheets[0].y, globalThis.MSC.Drive.SEA); for (const s of sheets) assert.ok(s.b.count > 0, 'a water with nothing in it'); assert.ok(things.some(g => g.soft && g.wet.length)); for (const g of things) for (const [i, bits] of g.wet) for (const [k, p, q] of bits) assert.ok(q > p && q <= sheets[i].b.batches.get(k).n);
});
test('a frame of the map leaves the graphics card as it found it', () => {
  const on = new Set(), mask = {}; let face = '', drawn = 0; const e = bench(); e.gl = new Proxy({}, { get: (o, k) => k === 'enable' ? v => on.add(v) : k === 'disable' ? v => on.delete(v) : k === 'cullFace' ? v => { face = v; } : k === 'colorMask' || k === 'depthMask' ? (...v) => { mask[k] = v.every(Boolean); } : typeof k === 'string' && k === k.toUpperCase() ? k : () => null });
  const prog = { u: { uVP: { at: 0 }, uFlat: { at: 0 } } }, T = { w: 800, h: 400, mirror: { w: 400, h: 200 }, flat: {}, ldr: {} }; Object.assign(e, { canvas: {}, common: { mirror: prog, roam: prog, water: prog, back: prog, edge: prog }, targets: T, shadowL: {}, shadowS: {}, use() {}, draw() { drawn++; }, into() {}, quad() {}, stream: () => [], cast() {} });
  const vp = E.mul4(E.perspective(0.6, 2, 1, 100, 0, 0), E.look([0, 20, 14], [0, 0, 0])), ghosts = new M.Parts(); ghosts.add('ball', M.paint('#ffffff'), 0, 0, 0, 1);
  e.roam({ mood: { sunlight: [1, 1, 1], ambient: [1, 1, 1], fog: [0, 0, 0, 0], exposure: 1, saturation: 1 }, lights: [], ground: {}, center: [0, 0, 0], ghosts, sheets: [{ y: -0.5, list: [] }, { y: 0.1, x: 0, z: 0, r: 2, list: [] }] }, { vp, eye: [0, 20, 14], S0: {}, air: {}, R: 1, span: 1, land: [[{ name: 'x', wet: true }, { name: 'tuft' }]], live: [], wild: [] });
  assert.ok(drawn > 5); for (const k of ['BLEND', 'SCISSOR_TEST', 'CULL_FACE', 'DEPTH_TEST']) assert.ok(!on.has(k), k + ' is left on'); assert.equal(face, 'BACK'); assert.deepEqual(mask, { colorMask: true, depthMask: true });
});
/* every animal, drawn at time t in pose p, and what it can do */
const ZOO = { bird: ['#88aaff', 0], moth: ['#88aaff', 0, true], hopper: ['#ddccbb', 0, 'p'], duck: ['#ffee88', 1, 0, 'p'], sparrow: ['#aa8866', 0, 'p'], penguin: [0, 'p'], snail: ['#ffaacc', 0, 'p'], frog: [0, 'p'], whale: [0, 'p'], owl: [0], mouse: [0, 0, 'p'], jelly: [1, 0], hen: [1, 0, 'p'], crab: [1, 0, 'p'], glider: [1, 0], dragon: [0, 0, 'p'] };
const TIME = { bird: 1, moth: 1, hopper: 1, duck: 2, sparrow: 1, penguin: 0, snail: 1, frog: 0, whale: 0, owl: 0, mouse: 1, jelly: 1, hen: 1, crab: 1, glider: 1, dragon: 1 };
const paintAnimal = (b, k, t, p) => globalThis.MSC.Critters.animals[k](b, ...ZOO[k].map((a, i) => a === 'p' ? p : i === TIME[k] ? t : a));
const actsOf = k => k === 'duck' ? ['dabble', 'flap', 'wag'] : k === 'whale' ? ['spout', 'breach', 'roll', 'slap', 'wave', 'peek', 'sing', 'dive'] : [...new Set((globalThis.MSC.Critters.WALK[k] || { acts: [] }).acts)].filter(Boolean);
const spotsOf = b => { const o = []; for (const [n, q] of b.batches) for (let i = 0; i < q.n; i++) o.push([n + i, [3, 7, 11].map(j => q.data[i * M.STRIDE + j] + (n === 'twig' ? q.data[i * M.STRIDE + j - 2] : 0))]); return new Map(o); }; /* of a crab's leg, its tip */
test('every animal is smooth, sound and light enough to have many of, whatever it does', () => {
  const C = globalThis.MSC.Critters; assert.deepEqual(Object.keys(ZOO).sort(), Object.keys(C.animals).sort()); assert.ok(!C.animals.cat, 'the cat is a chef now');
  for (const k in ZOO) {
    const poses = [C.STILL, { ...C.STILL, go: 1, step: 0.3 }, { ...C.STILL, go: 1, crouch: 1 }, { ...C.STILL, go: 1, air: 0.8, lift: 0.5 }, { ...C.STILL, face: [1, 1] }, ...actsOf(k).flatMap(act => [0.3, 1, 2.2].map(s => ({ ...C.STILL, act, s, e: 1 })))];
    for (const p of poses) for (const t of [0, 0.4, 3.9]) {
      const b = new M.Parts(); paintAnimal(b, k, t, p); let light = 0; assert.ok(b.count > 4, k);
      for (const [n, q] of b.batches) { light += q.n * M.mesh(n + '~').idx.length / 3; assert.ok(M.mesh(n + '~').idx.length <= M.mesh(n).idx.length, n + '~ is not lighter'); assert.ok(q.data.subarray(0, q.n * M.STRIDE).every(Number.isFinite), k + ' ' + p.act + ' ' + n); assert.ok(!n.startsWith('box'), k + ' is made of boxes'); }
      assert.ok(light < ({ whale: 6500, dragon: 11500 }[k] || 4500), k + ' ' + p.act + ': ' + light + ' triangles'); /* there are few of the big ones, so they may weigh more */
    }
  }
});
test('animals are not stiff: walking and every act moves their parts against each other', () => {
  const C = globalThis.MSC.Critters, bend = (k, p, q) => { const [a, b] = [p, q].map(o => { const x = new M.Parts(); paintAnimal(x, k, 1, o); return spotsOf(x); }), d = [...a].filter(([n]) => b.has(n)).map(([n, v]) => v.map((u, i) => u - b.get(n)[i])), mid = [0, 1, 2].map(i => d.reduce((s, v) => s + v[i], 0) / d.length); return Math.max(...d.map(v => Math.hypot(...v.map((u, i) => u - mid[i])))); };
  for (const k in C.WALK) { const o = C.WALK[k].hop ? [{ ...C.STILL, go: 1, crouch: 1 }, { ...C.STILL, go: 1, air: 0.8, lift: 0.5 }] : [{ ...C.STILL, go: 1, step: 0.1 }, { ...C.STILL, go: 1, step: 0.55 }]; assert.ok(bend(k, ...o) > 0.01, k + ' walks stiffly'); for (const act of actsOf(k)) assert.ok(Math.max(...[0.3, 0.7, 1.05].map(s => bend(k, C.STILL, { ...C.STILL, act, s, e: 1 }))) > 0.02, k + ' hardly does ' + act); }
});
test('a walk has no jumps, keeps to its patch, and a foot on the ground stays where it is', () => {
  const C = globalThis.MSC.Critters, dt = 1 / 60, FOOT = { hen: 'toes', penguin: 'paw', mouse: 'paw', crab: 'twig', dragon: 'drPaw' };
  for (const k in C.WALK) for (let seed = 0; seed < 4; seed++) {
    const o = C.walk(k, 1, { r: 0.9 }), top = o.pace || o.hop / (o.leap * 0.6); let was = null, planted = 0;
    for (let t = 0; t < 40; t += dt) {
      const w = C.wander(seed, t, { ...o }), b = new M.Parts(); assert.ok(Math.hypot(w.x, w.z) <= 0.9, k + ' leaves its patch'); b.push(w.x, 0, w.z, 0, w.yaw); paintAnimal(b, k, t, w.p); b.pop(); const at = spotsOf(b);
      if (was) {
        assert.ok(Math.hypot(w.x - was.w.x, w.z - was.w.z) <= top * dt * 1.35 + 1e-6, k + ' jumps at ' + t.toFixed(2)); const turn = w.yaw - was.w.yaw; assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.15, k + ' snaps round');
        for (const n of ['henBody0', 'brioche0', 'icecap0', 'henHead0', 'bunHead0', 'tart0', 'penBody0', 'penHead0', 'mouseBody0', 'mouseHead0', 'shell0', 'snailHead0', 'bun0', 'croissant0']) if (at.has(n)) assert.ok(Math.hypot(...at.get(n).map((v, i) => v - was.at.get(n)[i])) < 0.12, k + ': ' + n + ' jumps at ' + t.toFixed(2));
        if (FOOT[k] && w.p.go > 0.98 && was.w.p.go > 0.98 && !w.p.turn) for (const [n, v] of at) if (n.startsWith(FOOT[k]) && v[1] < (k === 'crab' ? 0.01 : 0.06) && Math.abs(v[1] - was.at.get(n)[1]) < 1e-5) { planted++; assert.ok(Math.hypot(v[0] - was.at.get(n)[0], v[2] - was.at.get(n)[2]) < 1e-3, k + ' slips'); }
      } was = { w, at };
    } assert.ok(!FOOT[k] || planted > 100, k + ' never stands on a foot');
  }
});
test('animals get out of the way of the bus, without a jump', () => {
  const D = globalThis.MSC.Drive, R = globalThis.MSC.Route, n = D.SITES.findIndex(s => s.land === 'farm'); let closest = 9;
  for (const h of D.HOMES[n]) for (const off of [-0.5, 0, 0.4]) {
    const see = (x, z) => { const b = new M.Parts(); R.life(b, 20 + (x - h.x) / 8.5, h.x, h.z, 0, 1.8, [x, z, Math.PI / 2]); const q = b.batches.get('henBody'), out = []; for (let i = 0; i < q.n; i++) out.push([3, 7, 11].map(j => q.data[i * M.STRIDE + j])); return out; }; let was = null;
    for (let x = h.x - 7; x < h.x + 7; x += 8.5 / 60) { const at = see(x, h.z + off); if (was) at.forEach((v, i) => assert.ok(Math.hypot(...v.map((u, j) => u - was[i][j])) < 0.6, 'a hen jumps by ' + Math.hypot(...v.map((u, j) => u - was[i][j])).toFixed(2))); for (const v of at) if (Math.abs(v[0] - x) < 1.2 && v[1] - D.ground(v[0], v[2]) < 2) closest = Math.min(closest, Math.abs(v[2] - h.z - off)); was = at; }
  } assert.ok(closest > 0.9, 'a hen is inside the bus: ' + closest.toFixed(2));
});
test('the dragon walks, flies, sleeps and breathes fire, and the whale does its tricks, all without a jump', () => {
  const C = globalThis.MSC.Critters, R = globalThis.MSC.Route, V = globalThis.MSC.Scenery, D = globalThis.MSC.Drive, dt = 1 / 30, get = (b, n) => { const q = b.batches.get(n); return q && Array.from(q.data.subarray(0, 12)); };
  const follow = (name, mesh, T, draw, far, turn) => { let was = null; for (let t = 0; t < T; t += dt) { const b = new M.Parts(); draw(b, t); const m = get(b, mesh); assert.ok(m && m.every(Number.isFinite), name + ' is gone at ' + t.toFixed(2)); if (was) { const l = Math.hypot(m[2], m[6], m[10]), d = Math.hypot(m[3] - was[3], m[7] - was[7], m[11] - was[11]), a = Math.hypot(m[2] - was[2], m[6] - was[6], m[10] - was[10]) / l; assert.ok(d < far, name + ' jumps by ' + d.toFixed(2) + ' at ' + t.toFixed(2)); assert.ok(a < turn, name + ' snaps round by ' + a.toFixed(2) + ' at ' + t.toFixed(2)); } was = m; } };
  const v = D.MARKS[D.SITES.findIndex(s => s.land === 'lava')]; follow('the dragon on the map', 'drBody', 84, (b, t) => R.life(b, t, v.x, v.z, 0), 0.2, 0.2);
  const place = V.build(new M.Parts(), start('ember-1')); follow('the dragon by the kitchen', 'drBody', 66, (b, t) => V.life(b, place, t), 0.3, 0.2);
  const all = []; for (let t = 0; t < 200; t += 0.25) all.push(C.whaleNow(1, t).act); assert.ok(new Set(all.filter(Boolean)).size >= 6, 'the whale knows too few tricks');
  follow('the whale', 'tail1', 120, (b, t) => C.animals.whale(b, t, C.whaleNow(1, t)), 0.25, 0.2);
});
test('in every kitchen each walker has a dry patch of its own', () => {
  const V = globalThis.MSC.Scenery; let n = 0; for (const l of Data.LEVELS) { const place = V.build(new M.Parts(), start(l.id)); V.life(new M.Parts(), place, 1); const H = [...place.homes.values()], wet = V.PLACES[place.env].water; n += H.length; H.forEach((h, i) => { if (wet !== undefined) assert.ok(place.L.at(h.x, h.z) > wet, l.id + ': a patch in the water'); for (const q of H.slice(i + 1)) assert.ok(Math.hypot(h.x - q.x, h.z - q.z) > h.r + q.r, l.id + ': two patches overlap'); }); } assert.ok(n > 15);
});
test('no animal shape is modelled in the middle of play', () => {
  const R = globalThis.MSC.Route, C = globalThis.MSC.Critters, b = new M.Parts(); R.life(b, 1, 0, 0, 0); const had = new Set(b.batches.keys());
  for (const k in C.WALK) for (const act of actsOf(k)) { const q = new M.Parts(); paintAnimal(q, k, 1.7, { ...C.STILL, act, s: 1, e: 1 }); for (const n of q.batches.keys()) assert.ok(had.has(n), k + ' needs ' + n + ' to ' + act); }
});
test('the houses are as tall as the map thinks, all differ, and none is heavy', () => {
  const D = globalThis.MSC.Drive, T = globalThis.MSC.Town, tall = f => { const b = new M.Parts(); f(b); let h = 0, n = 0; for (const [k, q] of b.batches) { const m = M.mesh(k + '~'), p = m.pos; n += q.n * m.idx.length / 3; for (let i = 0; i < q.n; i++) { const o = i * M.STRIDE; for (let v = 0; v < p.length; v += 3) h = Math.max(h, q.data[o + 4] * p[v] + q.data[o + 5] * p[v + 1] + q.data[o + 6] * p[v + 2] + q.data[o + 7]); } } return [h, n]; };
  const mine = D.PROPS.filter(p => p.kind === 'house'); assert.ok(mine.length + 1 >= T.STYLES.length, 'a style of house is never seen'); /* the last one stands beside the tower */ for (const k of T.STYLES) for (let n = 0; n < 4; n++) { const [h, w] = tall(b => T.HOUSE[k](b, n)), said = mine[0].h / mine[0].s; assert.ok(h < said + 0.25, k + ' is ' + h.toFixed(2) + ' tall, not ' + said); assert.ok(w < 9000, k + ' has ' + w + ' triangles'); }
  const [h] = tall(b => T.tower(b)); assert.ok(h < 3.95, 'the tower is ' + h.toFixed(2));
});
test('trees on the shore rustle too, once', () => {
  const w = stage(), out = []; const { things } = globalThis.MSC.Route.build(new M.Parts()); w.engine = { farKey: 1, hide() {} }; w.map = { things, ghosts: new M.Parts(), land: [1], sheets: [...Array(9)].map(() => ({})) }; w.trip = { v: 3, events: out }; w.event = () => {};
  const g = things.find(q => q.kind === 'tree'); assert.ok(g); for (let i = 0; i < 30; i++) w.fade(g.x, g.z, 1 / 60); const mine = out.filter(q => q.x === g.x && q.z === g.z); assert.equal(mine.length, 1); assert.equal(mine[0].type, 'rustle');
});
test('on the map the bus reaches everything small, also by the shore and round the landmarks', () => {
  const D = globalThis.MSC.Drive, { things } = globalThis.MSC.Route.build(new M.Parts()), kinds = ['pumpkin', 'hay', 'block', 'crates', 'corn', 'planter', 'rock', 'reeds', 'tree', 'crystal']; for (const k of kinds) assert.ok(things.some(g => (g.kind || g.prop && g.prop.kind) === k), k);
  for (const g of things.filter(g => g.soft)) { let near = 1e9; for (let a = 0; a < 24; a++) for (let r = 0; r < 3; r += 0.1) { const x = g.x + Math.sin(a * 0.262) * r, z = g.z + Math.cos(a * 0.262) * r; if (r < near && D.inside(x, z) >= D.BUS && D.SOLID.every(s => Math.hypot(s.x - x, s.z - z) >= s.r + D.BUS)) near = r; } assert.ok(near < g.w + D.BUS, (g.kind || 'something') + ' at ' + g.x.toFixed(1) + ',' + g.z.toFixed(1) + ' cannot be driven into'); }
});
test('the bus is drawn with tires on land and four swimming rings on water, and does not jump between them', () => {
  const D = globalThis.MSC.Drive, look = f => { const b = new M.Parts(); globalThis.MSC.Route.bus(b, { t: 1, v: 3, steer: 0, spin: 1, lean: 0, dash: 0, float: f, stop: false, chefs: ['flan', 'mochi'], team: ['#ff0000', '#00ff00'] }); const q = b.batches.get('donut'); return q ? q.n : 0; }; assert.equal(look(0), 0); assert.equal(look(1), 4);
  const w = stage(); let f = null, was = null; Object.assign(w, { parts: new M.Parts(), wild: new M.Parts(), mode: 'pick', sky: () => ({}) }); w.engine = { paper: () => ({}), freezeWide: () => [], hide() {}, render: o => { f = o; } }; const i = D.BRIDGE.findIndex((b, k) => b && D.BRIDGE[k + 5] && D.BRIDGE[k - 5]), p = D.ROAD[i + 2], d = new D.Drive(0); Object.assign(d, { x: p.x - p.dz * 5, z: p.z + p.dx * 5, yaw: Math.atan2(p.dz, -p.dx) }); let low = 9, high = -9;
  for (let t = 0; t < 110; t++) { d.step(1 / 60, { x: p.dz, z: -p.dx, dash: false }); w.drive(d, 1920, 950, 1, 1 / 60, { chefs: ['flan', 'mochi'], k: 1, state: () => 1 }); d.events.length = 0; const y = f.center[1] - 0.7; low = Math.min(low, y); high = Math.max(high, y); if (was !== null) assert.ok(Math.abs(y - was) < 0.16, 'jumps by ' + (y - was).toFixed(2)); was = y; assert.ok(w.lie.every(Number.isFinite)); }
  assert.ok(low < D.SEA - 0.1 && high > -0.1, 'from the sea up on the bridge: ' + low.toFixed(2) + ' to ' + high.toFixed(2));
});
test('on a bridge the bus stays upright, also with its wheels at the edge', () => {
  const D = globalThis.MSC.Drive, w = stage(); Object.assign(w, { parts: new M.Parts(), wild: new M.Parts(), mode: 'pick', sky: () => ({}) }); w.engine = { paper: () => ({}), freezeWide: () => [], hide() {}, render() {} }; const d = new D.Drive(0); let n = 0;
  D.ROAD.forEach((p, i) => { if (!D.BRIDGE[i] || D.coast(p.x, p.z) > -0.3) return; for (const k of [0.1 - D.DECK, 0, D.DECK - 0.1]) { const x = p.x - p.dz * k, z = p.z + p.dx * k, yaw = Math.atan2(p.dx, p.dz); Object.assign(d, { x, z, yaw, px: x, pz: z, pyaw: yaw, v: 0 }); w.lie = null; w.drive(d, 1920, 950, 1, 1 / 60, { chefs: ['flan', 'mochi'], k: 1, state: () => 1 }); assert.ok(w.lie.every(v => Math.abs(v) < 0.02), 'leans ' + w.lie.map(v => v.toFixed(2)) + ' at ' + k); n++; } }); assert.ok(n > 10);
});
