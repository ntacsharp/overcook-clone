'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Data, Rules, Bot, custom, start, run, press, face, find, DT } = require('./helpers');

const ROOM = [
  '##t#f#C#M#O##',
  '#...........P',
  '#..1.....2..R',
  '#...........W',
  '##E#D#T#k#h##'];
const at = (g, ch) => find(g, t => t.ch === ch);
/* hold Use until the aim is this far, then let go */
const toss = (g, i, far) => { const q = [{}, {}]; q[i] = { use: true }; for (let k = 0; k < 200 && (k < 1 || g.players[i].range < far); k++) g.step(DT, q); g.step(DT, [{}, {}]); };
const ing = (type, extra) => ({ kind: 'ing', type, ...extra });

test('chop: raw food on a board becomes chopped, and stops when the chef leaves', () => {
  const g = custom(ROOM), b = at(g, 'C');
  face(g, 0, at(g, 't')); press(g, 0, 'grab');
  assert.equal(g.players[0].held.type, 'tomato');
  face(g, 0, b); press(g, 0, 'grab'); press(g, 0, 'use'); run(g, 0.8);
  assert.ok(b.prog > 0.3 && !b.item.chopped);
  g.players[0].y += 2; run(g, 1);
  const half = b.prog; run(g, 1);
  assert.equal(b.prog, half);
  face(g, 0, b); press(g, 0, 'use'); run(g, 1.8);
  assert.equal(b.item.chopped, true);
});
test('mixer: flour and milk make dough, an egg on top makes cake batter, and it never burns', () => {
  const g = custom(ROOM), m = at(g, 'M'), p = g.players[0], add = type => { p.held = ing(type); press(g, 0, 'grab'); return p.held === null; };
  face(g, 0, m); press(g, 0, 'grab'); assert.equal(p.held, null, 'an empty bowl stays where it is');
  assert.ok(add('flour')); run(g, 10); assert.equal(m.item.state, 'cooking', 'flour alone is nothing');
  assert.ok(!add('cheese'), 'cheese is refused'); assert.ok(!add('flour'), 'twice is refused'); p.held = null;
  assert.ok(add('milk')); run(g, 2); assert.equal(m.item.state, 'done');
  assert.ok(add('egg')); assert.equal(m.item.state, 'cooking'); run(g, 60); assert.equal(m.item.state, 'done'); assert.equal(m.fire, 0);
  press(g, 0, 'grab'); assert.deepEqual([p.held.kind, p.held.type], ['ing', 'batter']); assert.equal(m.item.state, 'empty');
});
test('a wrong mix goes from the bowl into the bin, and the bowl goes back', () => {
  const g = custom(ROOM), m = at(g, 'M'), p = g.players[0];
  face(g, 0, m); p.held = ing('milk'); press(g, 0, 'grab'); press(g, 0, 'grab'); assert.equal(p.held.kind, 'bowl');
  face(g, 0, at(g, 'O')); press(g, 0, 'grab'); assert.equal(p.held.kind, 'bowl', 'a bowl does not go in the oven');
  face(g, 0, at(g, 'T')); press(g, 0, 'grab'); assert.deepEqual(p.held.contents, []);
  face(g, 0, m); press(g, 0, 'grab'); assert.equal(p.held, null); assert.equal(m.item.kind, 'bowl');
});
test('oven: dough is a loaf as it is, and a pizza crust when rolled on the board first', () => {
  for (const [rolled, out] of [[false, 'loaf'], [true, 'crust']]) {
    const g = custom(ROOM), o = at(g, 'O'), b = at(g, 'C'), p = g.players[0]; p.held = ing('dough');
    if (rolled) { face(g, 0, b); press(g, 0, 'grab'); press(g, 0, 'use'); run(g, 1.9); assert.ok(b.item.chopped); press(g, 0, 'grab'); }
    face(g, 0, o); press(g, 0, 'grab'); assert.equal(p.held, null);
    p.held = ing('dough'); press(g, 0, 'grab'); assert.ok(p.held, 'one at a time');
    run(g, 7.2); assert.equal(o.item.state, 'done');
    p.held = { kind: 'plate', parts: [] }; press(g, 0, 'grab'); assert.deepEqual(p.held.parts, [out]); assert.equal(o.item.state, 'empty');
  }
});
test('oven and board refuse what nobody ordered', () => {
  const g = custom(ROOM, { menu: ['baguette'], weights: [1] }), b = at(g, 'C'), p = g.players[0];
  face(g, 0, b); b.item = ing('dough'); press(g, 0, 'use'); run(g, 2); assert.ok(!b.item.chopped, 'no pizza on the menu');
  face(g, 0, at(g, 'O')); p.held = ing('dough', { chopped: true }); press(g, 0, 'grab'); assert.ok(p.held);
  p.held = ing('flour'); press(g, 0, 'grab'); assert.ok(p.held, 'flour does not bake');
});
test('a forgotten tray burns, starts a fire and is saved by the extinguisher', () => {
  const g = custom(ROOM), o = at(g, 'O'), p = g.players[0];
  face(g, 0, o); p.held = ing('pastry'); press(g, 0, 'grab');
  run(g, 19.5); assert.equal(o.item.state, 'burnt'); assert.ok(o.fire > 0);
  press(g, 0, 'grab'); assert.equal(p.held, null, 'a burning tray cannot be taken');
  p.held = { kind: 'ext', home: at(g, 'E') };
  run(g, 1.5, [{ use: true }, {}]); assert.equal(o.fire, 0);
  p.held = null; press(g, 0, 'grab'); assert.equal(p.held.kind, 'tray');
  face(g, 0, at(g, 'T')); press(g, 0, 'grab');
  assert.equal(p.held.kind, 'tray'); assert.equal(p.held.state, 'empty');
});
test('every bake left in the oven warns, then burns on every level, and goes to waste', () => {
  for (const type of ['dough', 'pastry']) {
    const g = custom(ROOM), o = at(g, 'O'), p = g.players[0]; face(g, 0, o); p.held = ing(type); press(g, 0, 'grab');
    run(g, 7.1); assert.equal(o.item.state, 'done'); assert.equal(o.item.danger, 0);
    run(g, 6); assert.equal(o.item.state, 'done'); assert.ok(o.item.danger > 0.3, 'it warns first'); run(g, 4); assert.equal(o.item.state, 'burnt');
    o.fire = 0; p.held = { kind: 'plate', parts: [] }; press(g, 0, 'grab'); assert.deepEqual(p.held.parts, [], 'nobody is served a burnt one');
  }
});
test('fire spreads when ignored', () => {
  const g = custom(ROOM), s = at(g, 'O');
  s.fire = 1; s.spread = 1; run(g, 25);
  assert.ok(g.tiles.filter(t => t.fire > 0).length > 1);
});
test('plates refuse parts that lead nowhere', () => {
  const g = custom(ROOM, { menu: ['creamPuff'], weights: [1] }), p = g.players[0], d = at(g, 'D');
  face(g, 0, d);
  p.held = ing('tomato', { chopped: true }); press(g, 0, 'grab'); assert.ok(p.held);
  p.held = ing('cream'); press(g, 0, 'grab'); assert.equal(p.held, null);
  assert.deepEqual(d.item.parts, ['cream']);
});
test('throw: a partner catches it; over a board it lands there; walls stop it', () => {
  let g = custom(ROOM);
  let [a, b] = g.players;
  Object.assign(a, { x: 3.5, y: 2.5, fx: 1, fy: 0, held: ing('tomato') });
  Object.assign(b, { x: 7, y: 2.5 });
  toss(g, 0, 3.4); run(g, 0.6);
  assert.equal(b.held && b.held.type, 'tomato');
  g = custom(['#####C##', '#......#', '#1....2#', '########']); [a, b] = g.players;
  Object.assign(a, { x: 1.5, y: 1.5, fx: 1, fy: 0, held: ing('tomato') });
  const c = at(g, 'C'); a.x = 5.5; a.y = 2.6; a.fx = 0; a.fy = -1;
  toss(g, 0, 1.4); run(g, 0.8);
  assert.ok(c.item || g.floor.length, 'never vanishes on dry land');
  g = custom(['########', '#...X..#', '#1..X.2#', '########']); a = g.players[0];
  Object.assign(a, { x: 1.5, y: 1.5, fx: 1, fy: 0, held: ing('tomato') });
  toss(g, 0, 5); run(g, 0.8);
  assert.equal(g.floor.length, 1); assert.ok(g.floor[0].x < 4);
});
test('only loose ingredients can be thrown', () => {
  const g = custom(ROOM), p = g.players[0];
  p.held = { kind: 'plate', parts: [] }; press(g, 0, 'use'); run(g, 0.5);
  assert.equal(p.held.kind, 'plate'); assert.equal(g.flying.length, 0);
});
test('serving pays base + tip x combo, and the plate comes back dirty', () => {
  const g = custom(ROOM, { menu: ['tomatoToast'], weights: [1] }), p = g.players[0];
  for (const n of [1, 2]) {
    p.held = { kind: 'plate', parts: ['loaf', 'tomato:chop'] };
    face(g, 0, at(g, 'P')); press(g, 0, 'grab'); assert.equal(g.combo, n);
  }
  assert.equal(g.score, 32 + 8 + 32 + 16);
  run(g, 5.2); assert.equal(at(g, 'R').dirty, 2);
  face(g, 0, at(g, 'R')); press(g, 0, 'grab'); assert.equal(p.held.n, 2);
  face(g, 0, at(g, 'W')); press(g, 0, 'grab'); press(g, 0, 'use'); run(g, 3.8);
  assert.equal(at(g, 'W').clean, 2);
});
test('wrong dish breaks the combo but returns the plate; expired orders cost points', () => {
  const g = custom(ROOM, { menu: ['tomatoToast', 'pizza'], weights: [1, 0], patience: 6 }), p = g.players[0];
  g.combo = 3; g.score = 50;
  p.held = { kind: 'plate', parts: ['crust', 'tomato:chop', 'cheese'] };
  face(g, 0, at(g, 'P')); press(g, 0, 'grab');
  assert.equal(g.combo, 0); assert.equal(g.stats.wrong, 1); assert.equal(g.score, 50);
  run(g, 6.1); assert.equal(g.stats.expired, 2); assert.equal(g.score, 30);
  assert.ok(g.orders.length > 0, 'never an empty order list');
  assert.equal(at(g, 'R').dirty, 1);
});
test('falling: chef comes back, plate and tray are never lost', () => {
  const g = start('pond-1'), p = g.players[0];
  const pot = find(g, t => t.type === 'oven'), it = pot.item;
  pot.item = null; it.contents = ['croissant']; p.held = it;
  Object.assign(p, { x: 7.5, y: 1.5 }); run(g, 0.1);
  assert.ok(p.falling > 0); run(g, 4);
  assert.equal(p.dead, 0); assert.equal(pot.item, it); assert.deepEqual(it.contents, []);
  p.held = { kind: 'plate', parts: ['croissant'] };
  Object.assign(p, { x: 7.5, y: 1.5 }); run(g, 2.5);
  assert.equal(g.returnTile.dirty, 1);
});
test('belts carry food to the far side and stop at a full counter', () => {
  const g = start('attic-1');
  const first = find(g, t => t.type === 'belt'), end = g.tile(12, 4);
  first.item = ing('tomato'); run(g, 16); assert.equal(end.item && end.item.type, 'tomato');
  first.item = ing('cheese'); run(g, 16);
  assert.equal(end.item.type, 'tomato'); assert.equal(g.tile(11, 4).item.type, 'cheese');
});
test('platform carries a chef across the pond', () => {
  const g = start('pond-1'), p = g.players[0], pl = g.platforms[0];
  while (Math.abs(pl.x - 6) > 0.001) run(g, DT);
  Object.assign(p, { x: 6.8, y: 4.4 });
  for (let i = 0; i < 600 && pl.x < 7.39; i++) run(g, DT);
  assert.ok(!p.falling && p.x > 8.1, 'x=' + p.x);
});
test('portals move a chef once, without bouncing back', () => {
  const g = start('hollow-1'), p = g.players[0];
  Object.assign(p, { x: 3.5, y: 2.5 }); run(g, 1);
  assert.ok(p.x > 9);
});
test('ice is slippery, floor is not', () => {
  const slide = id => { const g = start(id), p = g.players[0]; Object.assign(p, { x: 2.5, y: 1.5 }); run(g, 0.5, [{ x: 1 }, {}]); const x = p.x; run(g, 0.6); return p.x - x; };
  assert.ok(slide('rink-1') > slide('treehouse-1') + 0.3);
});
test('chefs never end up inside furniture, even when dashing', () => {
  const g = start('treehouse-1');
  for (let i = 0; i < 2000; i++) {
    const a = i * 0.07;
    g.step(DT, [{ x: Math.cos(a), y: Math.sin(a), dash: i % 7 === 0 }, { x: Math.sin(a), y: Math.cos(a), dash: i % 5 === 0 }]);
    for (const p of g.players) assert.ok(!g.solid(g.tile(p.x, p.y)));
  }
});
test('grab on open floor puts things down and picks them up again', () => {
  const g = custom(ROOM), p = g.players[0];
  p.held = { kind: 'plate', parts: [] }; p.fx = 1; p.fy = 0;
  press(g, 0, 'grab'); assert.equal(g.floor.length, 1);
  press(g, 0, 'grab'); assert.equal(p.held.kind, 'plate'); assert.equal(g.floor.length, 0);
});
test('the round ends and gives stars', () => {
  const g = start('treehouse-1'); g.score = g.level.stars[1]; g.timeLeft = 0.5; g.orders.forEach(o => { o.t = 99; }); run(g, 1);
  assert.equal(g.phase, 'over'); assert.equal(g.stars(), 2);
});
test('hearts: alone is small, together and close is big', () => {
  const g = start('pumpkin-1'); const [a, b] = g.players;
  Object.assign(a, { x: 4, y: 3.5 }); Object.assign(b, { x: 5.1, y: 3.5 });
  press(g, 0, 'heart'); press(g, 1, 'heart');
  assert.deepEqual(g.events.filter(e => /heart/.test(e.type)).map(e => e.type), ['heart', 'bigheart']);
  assert.ok(a.heart > 0 && b.heart > 0);
});
test('cozy: a customer who leaves costs nothing', () => {
  const g = start('treehouse-1', { cozy: true }); g.score = 40; g.combo = 3; g.orders[0].t = 0.01; run(g, 0.1);
  assert.equal(g.stats.expired, 1); assert.equal(g.score, 40); assert.equal(g.combo, 3);
});
test('after a pause: aim is cancelled, held buttons do nothing until pressed again', () => {
  const g = custom(ROOM), p = g.players[0];
  p.held = ing('tomato'); run(g, 0.1, [{ use: true }, {}]); assert.ok(p.aiming);
  g.settleInput(); run(g, 0.5); assert.equal(p.held.type, 'tomato'); assert.equal(g.flying.length, 0);
  g.settleInput(); run(g, 0.2, [{ grab: true }, {}]); assert.equal(p.held.type, 'tomato');
  run(g, 0.1); press(g, 0, 'grab'); assert.equal(p.held, null);
});
test('throw: a tap lands close, a long hold lands far, and it never goes past the limit', () => {
  const room = ['#############', '#...........#', '#1.........2#', '#############'], land = hold => {
    const g = custom(room), a = g.players[0]; Object.assign(a, { x: 1.5, y: 1.5, fx: 1, fy: 0, held: ing('tomato') });
    run(g, hold, [{ use: true }, {}]); run(g, 1.2); assert.equal(g.floor.length, 1); return g.floor[0].x - a.x;
  };
  const near = land(DT), mid = land(0.5), far = land(1.2), more = land(4);
  assert.ok(Math.abs(near - Rules.THROW_NEAR) < 0.3, 'near ' + near); assert.ok(mid > near + 1.5 && mid < far - 1.5, 'mid ' + mid);
  assert.ok(Math.abs(far - Rules.THROW_FAR) < 0.3, 'far ' + far); assert.equal(more, far);
});
test('throw: food flies over a near counter and lands on the one it was aimed at', () => {
  const g = custom(['##########', '#1.##..C2#', '##########']), a = g.players[0]; Object.assign(a, { x: 1.5, y: 1.5, fx: 1, fy: 0, held: ing('tomato') });
  toss(g, 0, 6); run(g, 1); assert.equal(at(g, 'C').item && at(g, 'C').item.type, 'tomato');
});
test('serving belt: it runs straight out of the kitchen and carries the dish off', () => {
  for (const l of Data.LEVELS) {
    const g = start(l.id), belt = g.tiles.filter(t => t.type === 'hatch'); assert.equal(belt.length, 2, l.id);
    for (const t of belt) { assert.equal(Math.abs(t.dir[0]) + Math.abs(t.dir[1]), 1); assert.equal(g.tile(t.x + t.dir[0], t.y + t.dir[1]), null, l.id + ' does not lead outside'); assert.deepEqual(t.dir, belt[0].dir, l.id); }
    assert.equal(belt.flatMap(t => t.rail).filter(Boolean).length, 2, l.id + ': one rail on each side');
  }
  const g = custom(ROOM, { menu: ['baguette'], weights: [1] }), p = g.players[0]; p.held = { kind: 'plate', parts: ['loaf'] };
  face(g, 0, at(g, 'P')); press(g, 0, 'grab'); assert.equal(g.leaving.length, 1); assert.deepEqual(g.leaving[0].parts, ['loaf']); run(g, 2); assert.equal(g.leaving.length, 0);
});

test('lava: a ring warns first, then the counter it showed burns, and the extinguisher can put it out', () => {
  const { EMBER_FLY } = Rules, first = Data.LEVELS.find(l => l.id === 'ember-1').lava.first;
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = start('ember-1', { seed }); run(g, first - 0.5); assert.equal(g.embers.length, 0); assert.ok(!g.tiles.some(t => t.fire > 0));
    run(g, 1); assert.equal(g.embers.length, 1); const e = g.embers[0], t = g.tile(e.x, e.y); assert.ok(['counter', 'board'].includes(t.type)); assert.ok(!(t.item && t.item.kind === 'ext')); assert.equal(t.fire, 0, 'a warning before the fire');
    run(g, EMBER_FLY); assert.ok(t.fire > 0); assert.equal(g.embers.length, 0);
    const bot = new Bot(g); bot.douse(); assert.ok(!g.tiles.some(q => q.fire > 0), 'put out, seed ' + seed);
  }
});
test('lava never comes on top of a fire, comes less often in cozy mode, and only in the lava kitchens', () => {
  const g = start('ember-3'); g.nextEmber = 0.1; g.tiles.find(t => t.type === 'counter').fire = 0.5; run(g, 1); assert.equal(g.embers.length, 0);
  const count = cozy => { let n = 0; for (const seed of [1, 2, 3]) { const q = start('ember-3', { seed, cozy }); q.timeLeft = 9999; for (let i = 0; i < 60 * 400; i++) { q.step(DT, [{}, {}]); for (const t of q.tiles) t.fire = 0; n += q.events.filter(e => e.type === 'ember').length; q.events.length = 0; } } return n; };
  const a = count(false), b = count(true); assert.ok(a > 20 && b > 8 && b < a * 0.75, a + ' and ' + b);
  for (const l of Data.LEVELS) assert.equal(!!l.lava, l.stage === 'ember', l.id);
});
