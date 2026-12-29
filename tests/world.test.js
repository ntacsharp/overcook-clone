'use strict';
/* the 3D camera and stage, without a graphics card */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data, start } = require('./helpers');
globalThis.window = globalThis;
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }) };
for (const f of ['models', 'scenery', 'drive', 'route', 'shaders', 'engine', 'art', 'render', 'world']) require(path.join(__dirname, '..', 'src', f + '.js'));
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
  const g = start('treehouse'), w = stage(); g.phase = 'ready';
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
    for (const t of g.tiles) { if (t.item && t.item.contents) { t.item.contents = t.item.kind === 'pot' ? ['pumpkin'] : ['mushroom']; t.item.state = 'cooking'; t.item.hot = true; t.item.danger = 0.5; } if (t.type === 'sink') { t.dirty = 2; t.clean = 2; } if (t.type === 'counter' && !t.item) t.fire = 0.5; }
    g.players[0].held = { kind: 'dirty', n: 2 }; g.players[1].spraying = true;
    g.floor.push({ item: { kind: 'ing', type: 'berry' }, x: 2, y: 2 });
    for (const type of ['served', 'chop', 'splash', 'bigheart', 'fire', 'portal']) w.event({ type, x: 2, y: 2 }, g);
    w.furnish(g, b, lights); w.actors(g, b, 0.016, { chefs: ['flan', 'pip'] });
    assert.equal(b.top, 0, l.id); for (const [n, q] of b.batches) assert.ok(q.data.subarray(0, q.n * M.STRIDE).every(Number.isFinite), l.id + ' ' + n);
    assert.ok(lights.flat().every(Number.isFinite));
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
  const g = start('pond'), w = stage(); w.engine.quality = 'medium'; g.phase = 'ready'; const at = c => { g.countdown = c; return JSON.stringify(w.gameCamera(g, 1920, 950, 0.016, {})); };
  const open = at(2.9); assert.equal(w.steady, false); assert.equal(at(2.2), open); const wide = at(1.8); assert.notEqual(wide, open); assert.equal(w.steady, true); assert.equal(at(0.5), wide); g.phase = 'play'; assert.equal(at(0), wide);
});
test('what never moves is drawn once, and again only when the camera or the kitchen changes', () => {
  const e = Object.create(E.Engine.prototype); let parts = 0, id = 0;
  const gl = new Proxy({}, { get: (o, k) => k === 'drawElementsInstanced' ? (...a) => { parts += a[4]; } : k === 'checkFramebufferStatus' ? () => 1 : k === 'getInternalformatParameter' ? () => [4] : typeof k === 'string' && k.startsWith('create') ? () => ({ id: id++ }) : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => null });
  const prog = { u: { uFar: { at: 0 } } }; Object.assign(e, { gl, canvas: {}, quality: 'medium', scale: 1, targets: null, liveSets: [0, 1].map(() => ({ buf: {}, vaos: new Map() })), meshes: new Map(), common: {}, progs: { medium: { main: prog, ao: prog } }, use: () => {}, quad: () => {} });
  const g = start('treehouse'), w = stage(), near = new M.Parts(), far = new M.Parts(), live = new M.Parts(), wild = new M.Parts(); M.kitchen(near, g); const place = V.build(far, g); V.life(wild, place, 1); w.engine.quality = 'medium'; w.furnish(g, live, []);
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
  assert.equal(D.STOPS.length, globalThis.MSC.Data.LEVELS.length);
  for (const [i, s] of D.STOPS.entries()) { assert.equal(s.id, globalThis.MSC.Data.LEVELS[i].id); assert.ok(at.filter(p => Math.hypot(p[0] - s.mark.x, p[1] - s.mark.z) < 3).length > 5, s.id); }
});
test('the bus and the signs draw in every state', () => {
  const { Route, Models: M } = globalThis.MSC, b = new M.Parts();
  for (const dash of [0, 1]) for (const id of ['flan', 'pip', 'mochi', 'nimbus']) { b.clear(); Route.bus(b, { t: 1, v: dash ? 15 : -3, steer: 1, spin: 2, lean: 0.05, dash, stop: false, chefs: [id, id], team: ['#ff7a6e', '#2fc4b8'], cheer: true }); assert.ok(b.count > 40, id); }
  for (const k of [0, 1, 2]) { b.clear(); Route.signs(b, 1, () => k, 0); for (const q of b.batches.values()) assert.ok(q.data.subarray(0, q.n * 36).every(Number.isFinite)); }
});
test('driving draws a frame: seen from the front and above, the bus always in view, never more than eight lights', () => {
  const D = globalThis.MSC.Drive, w = stage(); let f = null, built = 0;
  Object.assign(w, { parts: new M.Parts(), wild: new M.Parts(), mode: 'pick', sky: () => ({}) }); w.engine = { paper: () => ({}), freezeWide: () => { built++; return []; }, render: o => { f = o; } };
  const o = { chefs: ['flan', 'mochi'], k: 0.5, state: () => 1 }, screen = (x, y, z) => { const m = E.mul4(E.perspective(f.cam.fov, f.w / f.h, 1, 160, 0, 0), E.look(f.cam.eye, f.cam.at)), q = [0, 1, 3].map(r => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]); return [q[0] / q[2], q[1] / q[2]]; };
  for (const [W, H] of [[1920, 950], [1024, 768]]) for (let i = 0; i < 8; i++) {
    const d = new D.Drive(i);
    for (let t = 0; t < 300; t++) {
      d.step(1 / 60, { x: Math.sin(t / 40 + i), z: Math.cos(t / 55 + i), dash: t % 90 === 5 }); w.drive(d, W, H, 1, 1 / 60, o); d.events.length = 0;
      const e = f.cam.eye, a = f.cam.at, tilt = Math.atan2(e[1] - a[1], e[2] - a[2]); assert.ok([...e, ...a].every(Number.isFinite)); assert.ok(tilt > 0.8 && tilt < 1, 'tilt ' + tilt); assert.ok(Math.abs(e[0] - a[0]) < 1e-9, 'never turns'); assert.ok(f.lights.length <= 8); assert.equal(f.cut, !t);
      const p = screen(d.x, 1, d.z); assert.ok(Math.abs(p[0]) < 0.93 && Math.abs(p[1]) < 0.86, 'bus at ' + p.map(v => v.toFixed(2)) + ' of ' + d.x.toFixed(1) + ',' + d.z.toFixed(1));
    }
  }
  assert.equal(built, 9, 'the map and its weather are built once'); assert.equal(w.mode, '', 'the next menu starts with a cut');
  for (const [W, H] of [[1920, 950], [1280, 1024], [1024, 768], [900, 950]]) {
    const d = new D.Drive(0); for (let t = 0; t < 200; t++) w.drive(d, W, H, 1, 1 / 60, { ...o, wide: true }); const c = f.cam, m = E.mul4(E.perspective(c.fov, W / H, 1, c.far, 0, 0), E.look(c.eye, c.at)); w.engine.vp = m;
    for (const x of [-34, 34]) for (const z of [-28, 28]) { const q = [0, 1, 2, 3].map(r => m[r] * x + m[r + 8] * z + m[r + 12]); assert.ok(q.slice(0, 3).every(v => Math.abs(v) < q[3]), 'the whole board fits, back edge too, at ' + W + 'x' + H); }
    for (const s of D.STOPS) assert.ok(w.spot(s.x, 1, s.z), s.id + ' has its name at ' + W + 'x' + H);
  }
  for (const film of [true, false]) { const d = new D.Drive(3); Object.assign(w, { cinematic: film, trip: null }); w.drive(d, 1920, 950, 1, 1 / 60, o); const near = f.cam.eye[1]; for (let t = 0; t < 12; t++) w.drive(d, 1920, 950, 1, 1 / 60, { ...o, wide: true }); assert.ok(f.cam.eye[1] > near * 1.3, 'Heart answers at once'); for (let t = 0; t < 12; t++) w.drive(d, 1920, 950, 1, 1 / 60, o); assert.ok(film || Math.abs(f.cam.eye[1] - near) < 1e-6, 'and lets go at once'); }
});
test('the map and the kitchens share their lands, and the bus waits by each kitchen without hiding it', () => {
  const { Drive: D, Route, Data, Game } = globalThis.MSC;
  Data.LEVELS.forEach((l, i) => {
    assert.equal(D.SITES[i].land, M.LOOK[l.id].env, l.id); const g = new Game(l, { seed: 1 }), b = new M.Parts(), place = V.build(b, g); Route.park(b, place); const p = place.bus;
    assert.ok(p.z < -1.4 || p.x < -1.6 || p.x > g.w + 1.6, l.id + ': the bus is on the kitchen'); assert.ok(p.z < 0 || p.y + 2 < 1.4, l.id + ': it would hide the counters');
  });
  for (const l of Data.LEVELS) { /* nothing that moves goes through the parked bus */
    const b = new M.Parts(), place = V.build(b, new Game(l, { seed: 1 })); Route.park(b, place); const p = place.bus, wild = new M.Parts(); let hit = 0, all = 0;
    for (let t = 0; t < 400; t += 0.8) { wild.clear(); V.life(wild, place, t); for (const [n, q] of wild.batches) if (n !== 'dot' && n !== 'flake') for (let i = 0; i < q.n; i++) { const m = q.data.subarray(i * 36, i * 36 + 12); all++; if (Math.hypot(m[3] - p.x, m[11] - p.z) < 0.9 && m[7] > p.y + 0.1 && m[7] < p.y + 1.5) hit++; } }
    assert.equal(hit, 0, l.id + ': ' + hit + ' of ' + all + ' parts inside the bus');
  }
  const skies = Route.skies(); assert.equal(skies.length, 8); for (const s of skies) assert.ok(s.parts.count > 40);
});
test('every shape on the map faces outwards, because the map does not draw back sides', () => {
  const { Drive: D, Route } = globalThis.MSC, land = new M.Parts(), wild = new M.Parts(), bus = new M.Parts(); Route.build(land); Route.life(wild, 1, 0, 0, 99); Route.signs(wild, 1, () => 1, 0);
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
