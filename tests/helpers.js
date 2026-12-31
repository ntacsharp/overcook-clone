'use strict';
const path = require('node:path');
for (const f of ['data', 'game']) require(path.join(__dirname, '..', 'src', f + '.js'));
const { Data, Game, Rules } = globalThis.MSC;
const DT = 1 / 60;

function start(id, opts) {
  const g = new Game(Data.LEVELS.find(l => l.id === id), { seed: 7, ...opts });
  run(g, 3.1);
  g.events.length = 0;
  return g;
}
function custom(map, extra) {
  const g = new Game({ id: 'test', map, time: 999, gap: 999, patience: 999, stars: [1, 2, 3], menu: Object.keys(Data.RECIPES), weights: Object.keys(Data.RECIPES).map(() => 1), ...extra }, { seed: 1 });
  run(g, 3.1);
  g.events.length = 0;
  return g;
}
function run(g, seconds, inputs = [{}, {}]) { for (let i = 0; i < Math.round(seconds / DT); i++) g.step(DT, inputs); }
/* press and release one button for one chef */
function press(g, i, key) {
  const inp = [{}, {}]; inp[i] = { [key]: true };
  g.step(DT, inp); g.step(DT, [{}, {}]);
}
/* stand next to a tile, facing it */
function face(g, i, t) {
  const p = g.players[i];
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const n = g.tile(t.x + dx, t.y + dy);
    if (!n || !Rules.WALKABLE.has(n.type)) continue;
    Object.assign(p, { x: t.x + 0.5 + dx * 0.85, y: t.y + 0.5 + dy * 0.85, fx: -dx, fy: -dy, vx: 0, vy: 0, dead: 0, falling: 0, work: null });
    return true;
  }
  throw new Error('nowhere to stand at ' + t.x + ',' + t.y + ' in ' + g.level.id);
}
const find = (g, f) => g.tiles.find(f);

/* A bot that cooks alone. It hops between spots, but pays the walking time. */
class Bot {
  constructor(g, i = 0) { this.g = g; this.i = i; }
  get p() { return this.g.players[this.i]; }
  act(t, key) {
    const far = Math.hypot(this.p.x - t.x - 0.5, this.p.y - t.y - 0.5);
    run(this.g, 0.25 + far / 4.3);
    face(this.g, this.i, t);
    press(this.g, this.i, key);
  }
  drop() { /* get rid of anything in hand */
    const h = this.p.held;
    if (!h) return;
    const { g } = this;
    if (h.kind === 'ing') return this.act(this.near(t => t.type === 'bin'), 'grab');
    if (h.kind === 'dirty') return this.act(this.near(t => t.type === 'sink'), 'grab');
    if (h.kind === 'bowl' || h.kind === 'tray') { const s = this.near(t => t.type === (h.kind === 'bowl' ? 'mixer' : 'oven') && !t.item && !t.fire); if (s) return this.act(s, 'grab'); }
    const free = this.near(t => t.type === 'counter' && !t.item && !t.fire);
    if (free) return this.act(free, 'grab');
    g.floor.push({ x: this.p.spawn.x, y: this.p.spawn.y, item: h }); this.p.held = null;
  }
  near(f) {
    const ok = t => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(d => { const n = this.g.tile(t.x + d[0], t.y + d[1]); return n && Rules.WALKABLE.has(n.type); });
    return this.g.tiles.filter(t => ok(t) && f(t)).sort((a, b) => Math.hypot(a.x - this.p.x, a.y - this.p.y) - Math.hypot(b.x - this.p.x, b.y - this.p.y))[0];
  }
  chopped(type) {
    this.act(this.near(t => t.crate === type), 'grab');
    this.work();
  }
  /* what is in hand goes over the board: chopped or rolled */
  work() {
    const b = this.near(t => t.type === 'board' && !t.item && !t.fire);
    this.act(b, 'grab'); this.act(b, 'use'); run(this.g, 1.9);
    if (!b.item || !b.item.chopped) throw new Error('the board did nothing');
    this.act(b, 'grab');
  }
  prepared(type) { if (Data.INGREDIENTS[type].work) this.chopped(type); else this.act(this.near(t => t.crate === type), 'grab'); }
  plate() {
    for (let tries = 0; tries < 40; tries++) {
      const c = this.near(t => !t.fire && (t.clean > 0 || (t.item && t.item.kind === 'plate')));
      if (c) { this.act(c, 'grab'); if (this.p.held.parts.length) { this.act(this.near(t => t.type === 'bin'), 'grab'); } return; }
      const r = this.near(t => t.type === 'return' && t.dirty > 0);
      if (r) { this.act(r, 'grab'); this.act(this.near(t => t.type === 'sink'), 'grab'); }
      const s = this.near(t => t.type === 'sink' && t.dirty > 0);
      if (s) { this.act(s, 'use'); run(this.g, 1.9); } else run(this.g, 1);
    }
    throw new Error('no plate ever came back in ' + this.g.level.id);
  }
  cook(recipe) {
    const { g } = this;
    const hot = [], cold = [];
    for (const part of recipe.parts) {
      const bake = Data.BAKES[part];
      if (!bake) { cold.push(part.split(':')[0]); continue; }
      const m = this.near(t => t.type === 'mixer' && t.item && !t.item.contents.length && !t.fire);
      if (!m) throw new Error('no free mixer in ' + g.level.id);
      for (const n of Data.MIXES[bake.from]) { this.prepared(n); this.act(m, 'grab'); if (this.p.held) throw new Error('bowl refused ' + n); }
      for (let i = 0; i < 20 && m.item.state === 'cooking'; i++) run(g, 0.5);
      if (m.item.state !== 'done') throw new Error('not mixed: ' + m.item.state);
      this.act(m, 'grab'); if (this.p.held.type !== bake.from) throw new Error('got ' + JSON.stringify(this.p.held));
      if (bake.rolled) this.work();
      const o = this.near(t => t.type === 'oven' && t.item && !t.item.contents.length && !t.fire);
      if (!o) throw new Error('no free oven in ' + g.level.id);
      this.act(o, 'grab'); if (this.p.held) throw new Error('oven refused ' + bake.from);
      hot.push(o);
    }
    this.plate();
    for (const s of hot) {
      for (let i = 0; i < 20 && s.item.state === 'cooking'; i++) run(g, 0.5);
      if (s.item.state !== 'done') throw new Error('not cooked: ' + s.item.state);
      this.act(s, 'grab');
    }
    if (cold.length) {
      const spot = this.near(t => t.type === 'counter' && !t.item && !t.fire);
      this.act(spot, 'grab');
      for (const type of cold) { this.prepared(type); this.act(spot, 'grab'); if (this.p.held) throw new Error('plate refused ' + type); }
      this.act(spot, 'grab');
    }
    const before = g.stats.served + g.stats.wrong;
    this.act(this.near(t => t.type === 'hatch'), 'grab');
    if (g.stats.served + g.stats.wrong !== before + 1) throw new Error('hatch refused ' + recipe.id);
  }
  /* put out every fire */
  douse() {
    const { g } = this;
    this.drop();
    for (let i = 0; i < 60 && g.tiles.some(t => t.fire > 0); i++) {
      const ext = this.near(t => t.item && t.item.kind === 'ext');
      if (this.p.held && this.p.held.kind !== 'ext') this.drop(); /* it picked up something else on the way */
      if (!this.p.held && ext) this.act(ext, 'grab');
      const f = g.floor.find(q => q.item.kind === 'ext');
      if (!this.p.held && f) { this.p.held = f.item; g.floor.splice(g.floor.indexOf(f), 1); }
      const fire = this.near(t => t.fire > 0);
      if (fire) face(g, this.i, fire);
      else { /* in a corner: spray it slantwise from the closest floor */
        const c = g.tiles.find(t => t.fire > 0), d = t => Math.hypot(t.x - c.x, t.y - c.y), f = g.tiles.filter(t => Rules.WALKABLE.has(t.type)).sort((a, b) => d(a) - d(b))[0], l = d(f); if (l > 2) break;
        Object.assign(this.p, { x: f.x + 0.5, y: f.y + 0.5, fx: (c.x - f.x) / l, fy: (c.y - f.y) / l, vx: 0, vy: 0, dead: 0, falling: 0, work: null });
      }
      const inp = [{}, {}]; inp[this.i] = { use: true };
      run(g, 1.2, inp);
    }
    this.drop();
  }
  /* put the kitchen back in order the way a player would */
  recover() {
    const { g } = this;
    run(g, 5);
    this.douse();
    for (let i = 0; i < 150; i++) {
      /* loose food first: that is what frees up counters */
      const f = g.floor.find(q => q.item.kind === 'ing') || (this.near(t => t.item && t.item.kind === 'ing') ? null : g.floor[0]);
      if (f) { this.p.held = f.item; g.floor.splice(g.floor.indexOf(f), 1); this.drop(); continue; }
      const junk = this.near(t => t.item && (t.item.kind === 'ing' || (t.type === 'board' && this.near(q => q.type === 'counter' && !q.item && !q.fire)) || (t.item.contents && (t.item.contents.length || !['mixer', 'oven'].includes(t.type))) || t.item.kind === 'dirty'));
      if (!junk) break;
      const it = junk.item;
      this.act(junk, 'grab');
      if (it.contents && it.contents.length) this.act(this.near(t => t.type === 'bin'), 'grab');
      this.drop();
    }
  }
}
module.exports = { Data, Game, Rules, DT, start, custom, run, press, face, find, Bot };
