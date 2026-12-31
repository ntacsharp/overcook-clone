/* Midnight Snack Club - a round over the internet. The room creator's computer runs the only real game. It sends
   the whole state about 20 times a second (Packer); a friend's computer keeps a copy to draw (Mirror) and moves its own
   chef at once, ahead of the answer. No DOM here: Node can run it. */
(function (root) {
  'use strict';
  const { Game, Rules, Data } = root.MSC;
  const STEP = 1 / 60, KEYS = ['grab', 'use', 'dash', 'heart'], PHASES = ['ready', 'play', 'over'], STATES = ['empty', 'cooking', 'done', 'burnt'];
  const KINDS = ['ing', 'plate', 'dirty', 'ext', 'bowl', 'tray'], CLOSE = 1.2, SOFT = 12, STALE = 1;
  const r3 = v => Math.round(v * 1000) / 1000, r5 = v => Math.round(v * 1e5) / 1e5;

  /* ---------- buttons: [x, y, bits] ---------- */
  const lean = v => Math.round(Math.max(-1, Math.min(1, Number(v) || 0)) * 100) / 100;
  const bitsOf = i => KEYS.reduce((n, k, b) => n | (i[k] ? 1 << b : 0), 0);
  const packInput = i => [lean(i.x), lean(i.y), bitsOf(i)];
  const readInput = ([x, y, b]) => { const o = { x, y }; KEYS.forEach((k, i) => { o[k] = !!(b & 1 << i); }); return o; };
  /* what a friend sends is not to be trusted: null unless it is just what it should be */
  function cleanInputs(m) {
    if (!m || !Number.isSafeInteger(m.n) || m.n < 1 || !Array.isArray(m.b) || !m.b.length || m.b.length > 120) return null;
    const rows = []; for (const q of m.b) { if (!Array.isArray(q) || q.length !== 3 || !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || !Number.isInteger(q[2]) || q[2] < 0 || q[2] > 15) return null; rows.push([lean(q[0]), lean(q[1]), q[2]]); }
    return { n: m.n, rows };
  }

  /* One friend's buttons on the creator's side, one row for each step of the game. When a row is late, the last one is
     repeated in its place; the late row is then dropped, but a button it held still counts */
  class Queue {
    constructor() { this.list = []; this.ack = 0; this.newest = 0; this.last = null; this.missed = 0; this.carry = 0; }
    /* between rounds */
    calm() { this.list = []; this.ack = Math.max(this.ack, this.newest); this.last = null; this.missed = 0; this.carry = 0; }
    push(n, rows) { rows.forEach((row, i) => { const k = n + i; if (k <= this.newest) return; this.newest = k; if (k <= this.ack) this.carry |= row[2]; else this.list.push([k, row]); }); while (this.list.length > 240) this.skip(); /* nobody is asking for them just now */ }
    skip() { this.carry |= this.list.shift()[1][2]; }
    take() {
      if (this.list.length > 30) while (this.list.length > 3) this.skip(); else if (this.list.length > 8) this.skip(); /* piled up: catch up */
      let row;
      if (this.list.length) { [this.ack, row] = this.list.shift(); this.last = row; this.missed = 0; }
      else if (this.last && this.missed < 15) { this.missed++; this.ack++; row = this.last; }
      else row = [0, 0, this.last ? this.last[2] : 0]; /* silent for long: stand still, but do not let go of what is held */
      const bits = row[2] | this.carry; this.carry = 0; return readInput([row[0], row[1], bits]);
    }
  }

  /* ---------- the creator's side ---------- */
  class Packer {
    constructor(game) { this.g = game; this.ids = new WeakMap(); this.next = 1; }
    id(o) { let n = this.ids.get(o); if (!n) this.ids.set(o, n = this.next++); return n; }
    item(it) {
      if (!it) return 0;
      const row = [this.id(it), KINDS.indexOf(it.kind)];
      if (it.kind === 'ing') row.push(it.type, it.chopped ? 1 : 0); else if (it.kind === 'plate') row.push(it.parts); else if (it.kind === 'dirty') row.push(it.n);
      else if (it.contents) row.push(it.contents, STATES.indexOf(it.state), r3(it.prog), r3(it.over), r3(it.danger || 0), it.hot ? 1 : 0);
      return row;
    }
    /* only what is drawn, and what a friend's own chef needs to walk ahead */
    state() {
      const g = this.g, tiles = [];
      g.tiles.forEach((t, i) => { if (t.item || t.fire || t.prog || t.clean || t.dirty) tiles.push([i, this.item(t.item), r3(t.fire), r3(t.prog), t.clean, t.dirty, r3(t.beltT)]); });
      return {
        t: r5(g.t), h: PHASES.indexOf(g.phase), c: r3(g.countdown), l: r3(g.timeLeft), s: g.score, k: g.combo, r: g.rush, z: [g.stats.served, g.stats.expired, g.stats.wrong, g.stats.tips, g.stats.best],
        P: g.players.map(p => [r5(p.x), r5(p.y), r5(p.vx), r5(p.vy), r5(p.fx), r5(p.fy), this.item(p.held), p.work ? g.tiles.indexOf(p.work) : -1, (p.aiming ? 1 : 0) | (p.spraying ? 2 : 0) | (p.moving ? 4 : 0) | (p.portalLock ? 8 : 0) | (p.away ? 16 : 0), r3(p.range), r5(p.dashT), r5(p.dashCd), r3(p.falling), r3(p.dead), r3(p.heart), bitsOf(p.prev), p.spawn.x, p.spawn.y]),
        T: tiles, M: g.platforms.map(p => [r5(p.x), r5(p.y)]),
        F: g.floor.map(f => [this.id(f), r3(f.x), r3(f.y), this.item(f.item)]),
        Y: g.flying.map(f => [this.id(f), r3(f.x), r3(f.y), r3(f.vx), r3(f.vy), r3(f.d), r3(f.range), this.item(f.item)]),
        E: g.embers.map(e => [this.id(e), e.x, e.y, r3(e.t)]),
        L: g.leaving.map(d => [this.id(d), d.parts, d.x, d.y, d.dir, r3(d.gone), d.len]),
        O: g.orders.map(o => [o.id, g.menu.indexOf(o.recipe), r3(o.t), r3(o.max), r3(o.age)])
      };
    }
  }

  /* ---------- a friend's side ---------- */
  class Mirror {
    /* me: which chef is this player's own, -1 to only watch */
    constructor(level, o) {
      this.me = o.me; this.game = new Game(level, { cozy: o.cozy, chefs: o.chefs, seed: 1 }); this.game.orders = []; this.game.events = [];
      this.known = new Map(); this.off = new Map(); this.pending = []; this.seq = o.seq || 0; this.out = []; this.inbox = null; this.news = []; this.age = 0; this.heard = false;
    }
    /* a state from the creator, the last of our rows it has used, and what happened since the state before */
    receive(state, ack, events) { this.inbox = { state, ack }; for (const e of events) if (!(e.by === this.me && (e.type === 'dash' || e.type === 'portal'))) this.news.push(e); this.news.splice(0, this.news.length - 60); /* a hidden tab hears it all but plays nothing */ }
    /* the same number is the same object, from one state to the next: the drawing remembers things by object */
    same(id, make) { let o = this.known.get(id); if (!o) o = make(); this.seen.set(id, o); return o; }
    item(row) {
      if (!row) return null;
      const [id, k, a, b, prog, over, danger, hot] = row, kind = KINDS[k], it = this.same(id, () => ({ kind }));
      if (kind === 'ing') { it.type = a; it.chopped = !!b; } else if (kind === 'plate') it.parts = a; else if (kind === 'dirty') it.n = a;
      else if (kind !== 'ext') Object.assign(it, { contents: a, state: STATES[b], prog, over, danger, hot: !!hot });
      return it;
    }
    apply(s) {
      const g = this.game; this.seen = new Map();
      g.t = s.t; g.phase = PHASES[s.h]; g.countdown = s.c; g.timeLeft = s.l; g.score = s.s; g.combo = s.k; g.rush = s.r; [g.stats.served, g.stats.expired, g.stats.wrong, g.stats.tips, g.stats.best] = s.z;
      s.P.forEach((q, i) => { const p = g.players[i]; if (p) Object.assign(p, { x: q[0], y: q[1], vx: q[2], vy: q[3], fx: q[4], fy: q[5], held: this.item(q[6]), work: g.tiles[q[7]] || null, aiming: !!(q[8] & 1), spraying: !!(q[8] & 2), moving: !!(q[8] & 4), portalLock: !!(q[8] & 8), away: !!(q[8] & 16), range: q[9], dashT: q[10], dashCd: q[11], falling: q[12], dead: q[13], heart: q[14], prev: readInput([0, 0, q[15]]), spawn: { x: q[16], y: q[17] } }); });
      for (const t of g.tiles) { t.item = null; t.fire = t.prog = t.clean = t.dirty = t.beltT = 0; }
      for (const [i, item, fire, prog, clean, dirty, beltT] of s.T) if (g.tiles[i]) Object.assign(g.tiles[i], { item: this.item(item), fire, prog, clean, dirty, beltT });
      s.M.forEach((q, i) => { if (g.platforms[i]) [g.platforms[i].x, g.platforms[i].y] = q; });
      g.floor = s.F.map(([id, x, y, item]) => Object.assign(this.same(id, () => ({})), { x, y, item: this.item(item) }));
      g.flying = s.Y.map(([id, x, y, vx, vy, d, range, item]) => Object.assign(this.same(id, () => ({})), { x, y, vx, vy, d, range, z: Rules.arc(d, range), item: this.item(item) }));
      g.embers = s.E.map(([id, x, y, t]) => Object.assign(this.same(id, () => ({})), { x, y, t }));
      g.leaving = s.L.map(([id, parts, x, y, dir, gone, len]) => Object.assign(this.same(id, () => ({})), { parts, x, y, dir, gone, len }));
      g.orders = s.O.map(([id, k, t, max, age]) => ({ id, recipe: g.menu[k] || g.menu[0], t, max, age }));
      this.known = this.seen;
    }
    /* our own chef, one step ahead, and the platforms it may stand on */
    ahead(input) {
      const g = this.game, p = g.players[this.me]; g.t += STEP; if (g.phase !== 'play') { if (p) p.prev = { ...input }; return; }
      g.movePlatforms(STEP); if (p) g.stepPlayer(p, input, STEP, true);
    }
    /* one step of 1/60 s. What is on screen glides to where things really are */
    step(raw) {
      const g = this.game, row = packInput(raw), input = readInput(row), things = () => [...g.players, ...g.flying];
      const shown = new Map(things().map(o => [o, [o.x, o.y]])), live = this.age < STALE; this.age += STEP;
      for (const [o, q] of this.off) { o.x -= q[0]; o.y -= q[1]; }
      const news = this.inbox;
      if (this.heard && (live || news)) { this.pending.push([++this.seq, input]); this.out.push(row); }
      if (news) {
        this.inbox = null; this.heard = true; this.age = 0; this.apply(news.state); this.pending = this.pending.filter(q => q[0] > news.ack).slice(-90);
        const n = g.events.length; for (const [k, i] of this.pending) { if (k === this.seq) g.events.length = n; this.ahead(i); } /* only the newest step may be heard */
        this.off = new Map();
        for (const o of things()) { const was = shown.get(o); if (!was) continue; const dx = was[0] - o.x, dy = was[1] - o.y; if (!o.dead && Math.hypot(dx, dy) < CLOSE) this.off.set(o, [dx, dy]); }
      } else if (this.heard && live) {
        this.ahead(input);
        if (g.phase === 'play') {
          if (this.age < 0.2) for (const p of g.players) if (p.i !== this.me && !p.dead && !p.falling) { p.x += p.vx * STEP; p.y += p.vy * STEP; g.collide(p); }
          for (const f of g.flying) if (f.d < f.range) { f.x += f.vx * STEP; f.y += f.vy * STEP; f.d += Math.hypot(f.vx, f.vy) * STEP; f.z = Rules.arc(f.d, f.range); }
          for (const o of g.orders) { o.t = Math.max(0, o.t - STEP); o.age += STEP; } for (const e of g.embers) e.t += STEP;
          g.timeLeft = Math.max(0.001, g.timeLeft - STEP); g.leaving = g.leaving.filter(d => (d.gone += STEP * Rules.BELT_SPEED) < d.len);
        } else if (g.phase === 'ready') { g.countdown = Math.max(0.001, g.countdown - STEP); for (const o of g.orders) o.age += STEP; }
      }
      const fade = Math.exp(-STEP * SOFT); for (const [o, q] of this.off) { q[0] *= fade; q[1] *= fade; o.x += q[0]; o.y += q[1]; if (Math.hypot(q[0], q[1]) < 0.002) { o.x -= q[0]; o.y -= q[1]; this.off.delete(o); } }
      g.events.push(...this.news); this.news = [];
    }
    /* rows to send, or null */
    flush() { if (!this.out.length) return null; const b = this.out; this.out = []; return { n: this.seq - b.length + 1, b }; }
  }

  /* ---------- the snack bus on the map ---------- */
  const BUS = ['x', 'z', 'yaw', 'v', 'steer', 'side', 'dashT', 'rest', 'held', 'wet', 'sail', 'float', 'kept'];
  const packBus = (d, w) => ({ d: BUS.map(k => typeof d[k] === 'number' ? r3(d[k]) : d[k] ? 1 : 0), w: [r3(w.x), r3(w.z), w.dash ? 1 : 0] });
  class BusMirror {
    constructor(trip) { this.trip = trip; this.off = [0, 0, 0]; this.wheel = { x: 0, z: 0, dash: false }; this.inbox = null; this.age = 0; }
    receive(m) { this.inbox = m; }
    step() {
      const d = this.trip, was = [d.x, d.z, d.yaw], turn = a => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2; this.age += STEP;
      d.x -= this.off[0]; d.z -= this.off[1]; d.yaw -= this.off[2];
      if (this.inbox) { const m = this.inbox; this.inbox = null; this.age = 0; BUS.forEach((k, i) => { d[k] = typeof d[k] === 'boolean' ? !!m.d[i] : m.d[i]; }); this.wheel = { x: m.w[0], z: m.w[1], dash: !!m.w[2] }; this.off = [was[0] - d.x, was[1] - d.z, turn(was[2] - d.yaw)]; if (Math.hypot(this.off[0], this.off[1]) > 6) this.off = [0, 0, 0]; }
      if (this.age < 0.5) d.step(STEP, this.wheel);
      const fade = Math.exp(-STEP * 9); this.off = this.off.map(v => v * fade); d.x += this.off[0]; d.z += this.off[1]; d.yaw += this.off[2]; [d.px, d.pz, d.pyaw] = was;
    }
  }
  root.MSC.Sync = { STEP, packInput, readInput, cleanInputs, Queue, Packer, Mirror, packBus, BusMirror, levels: Data.LEVELS.length };
})(typeof window !== 'undefined' ? window : globalThis);
