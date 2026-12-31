/* Midnight Snack Club - the rules. No DOM here: Node can run it. */
(function (root) {
  'use strict';
  const { INGREDIENTS, MIXES, MIX_TIME, BAKES, BAKE_TIME, RECIPES, CRATES, RUSH } = root.MSC.Data;

  const R = 0.31, SPEED = 4.3, DASH_SPEED = 10.5, DASH_TIME = 0.17, DASH_COOLDOWN = 0.55;
  const CHOP_TIME = 1.8, WASH_TIME = 1.8, BURN_TIME = 9, THROW_NEAR = 1.2, THROW_FAR = 7, THROW_GROW = 5.2, THROW_SPEED = 9.5;
  const RESPAWN = 3, AWAY = 1e9, RETURN_DELAY = 5, BELT_SPEED = 0.75, EMBER_FLY = 2.6, BELT_OUT = 1, MAX_ORDERS = 5;
  const HOLDS = new Set(['counter', 'board', 'belt']);          // take any item
  const FLAMMABLE = new Set(['counter', 'board', 'belt', 'oven']);
  const DIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
  const TYPES = { '.': 'floor', '1': 'floor', '2': 'floor', '~': 'ice', ' ': 'void', X: 'wall', '#': 'counter', C: 'board', M: 'mixer', O: 'oven', P: 'hatch', R: 'return', W: 'sink', T: 'bin', E: 'counter', D: 'counter', '>': 'belt', '<': 'belt', '^': 'belt', v: 'belt', '@': 'portal' };
  const WALKABLE = new Set(['floor', 'ice', 'portal']);

  function rngFrom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const sameParts = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  /* is multiset a contained in multiset b? */
  function within(a, b) {
    const left = [...b];
    return a.every(x => { const i = left.indexOf(x); if (i < 0) return false; left.splice(i, 1); return true; });
  }
  /* what a loose ingredient counts as on a plate */
  function partOf(it) {
    if (it.kind !== 'ing') return null;
    const d = INGREDIENTS[it.type];
    if (d.mix || d.made) return null;
    return d.work ? (it.chopped ? it.type + ':chop' : null) : it.type;
  }

  /* how high thrown food is after d tiles of a throw that is `range` long */
  const arc = (d, range) => { const k = Math.min(1, d / range); return 0.4 * (1 - k) + Math.sin(Math.PI * k) * (0.3 + 0.09 * range); };

  class Game {
    constructor(level, opts = {}) {
      this.level = level;
      this.cozy = !!opts.cozy;
      this.rng = rngFrom(opts.seed === undefined ? Date.now() : opts.seed);
      this.h = level.map.length;
      this.w = level.map[0].length;
      this.menu = level.menu.map(id => ({ id, ...RECIPES[id] }));
      this.menuParts = new Set(this.menu.flatMap(r => r.parts));
      this.mixes = Object.keys(MIXES).filter(m => [...this.menuParts].some(p => BAKES[p] && BAKES[p].from === m)).map(out => ({ out, need: MIXES[out] }));
      this.tiles = []; this.players = []; this.floor = []; this.flying = [];
      this.embers = []; this.nextEmber = level.lava ? level.lava.first : Infinity; /* lava on its way to a counter */
      this.limbo = []; this.returns = []; this.leaving = []; this.orders = []; this.events = []; this.bumped = new Set();
      this.phase = 'ready'; this.countdown = 3; this.t = 0;
      this.timeLeft = level.time + (this.cozy ? 60 : 0);
      this.score = 0; this.combo = 0; this.nextOrder = level.gap; this.orderId = 0;
      this.stats = { served: 0, expired: 0, wrong: 0, tips: 0, best: 0 };
      this.build(Math.max(2, Math.min(4, opts.chefs || 2))); this.rush = RUSH[this.players.length];
      this.platforms = (level.platforms || []).map(p => ({ ...p, bx: p.x, by: p.y }));
      this.movePlatforms(0);
      this.addOrder(); this.addOrder();
    }

    build(chefs) {
      const spawns = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const ch = this.level.map[y][x];
        const t = { x, y, ch, type: CRATES[ch] ? 'crate' : TYPES[ch], item: null, fire: 0, prog: 0, clean: 0, dirty: 0, beltT: 0 };
        if (!t.type) throw new Error('Unknown map tile "' + ch + '" in ' + this.level.id);
        if (CRATES[ch]) t.crate = CRATES[ch];
        if (DIRS[ch]) t.dir = DIRS[ch];
        const home = t;
        if (ch === 'M') t.item = { kind: 'bowl', contents: [], state: 'empty', prog: 0, over: 0, home };
        if (ch === 'O') t.item = { kind: 'tray', contents: [], state: 'empty', prog: 0, over: 0, home };
        if (ch === 'E') t.item = { kind: 'ext', home };
        if (ch === 'D') t.item = { kind: 'plate', parts: [] };
        if (ch === 'R') this.returnTile = t;
        if (ch === 'W') this.hasSink = true;
        if (ch === '1' || ch === '2') spawns[+ch - 1] = { x: x + 0.5, y: y + 0.5 };
        this.tiles.push(t);
      }
      this.portals = this.tiles.filter(t => t.type === 'portal');
      this.layBelt();
      while (spawns.length < chefs) spawns.push(this.spotBeside(spawns));
      this.players = spawns.map((s, i) => ({ i, x: s.x, y: s.y, spawn: s, vx: 0, vy: 0, fx: 0, fy: 1, held: null, work: null, aiming: false, range: THROW_NEAR, spraying: false, dashT: 0, dashCd: 0, falling: 0, dead: 0, moving: false, heart: 0, portalLock: false, away: false, prev: {} }));
    }
    /* where chef 3 or 4 starts: the nearest free floor on foot from chef 1 or 2, so each half of a kitchen gets one */
    spotBeside(taken) {
      const from = taken[taken.length % 2], todo = [this.tile(from.x, from.y)], seen = new Set(todo);
      for (const t of todo) {
        if (t.type !== 'portal' && !taken.some(s => this.tile(s.x, s.y) === t)) return { x: t.x + 0.5, y: t.y + 0.5 };
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.tile(t.x + 0.5 + dx, t.y + 0.5 + dy); if (n && WALKABLE.has(n.type) && !seen.has(n)) { seen.add(n); todo.push(n); } }
      }
      throw new Error('No room for another chef in ' + this.level.id);
    }
    /* star goals and the pace of orders grow with the number of chefs */
    get goals() { return this.rush === 1 ? this.level.stars : this.level.stars.map(s => Math.round(s * this.rush / 10) * 10); }
    /* a player is gone: their chef puts everything down safely and waits outside until comeback() */
    leave(i) {
      const p = this.players[i]; if (p.away) return;
      if (p.held) { this.lose(p.held); p.held = null; }
      Object.assign(p, { away: true, dead: AWAY, falling: 0, vx: 0, vy: 0, dashT: 0, heart: 0, work: null, aiming: false, spraying: false, moving: false, prev: {} });
      this.rush = Math.min(this.rush, RUSH[Math.max(2, this.players.filter(q => !q.away).length)]);
      /* halves with a wall between them need a chef each: if one half is empty, chef 3 goes there */
      const [, b, c, d] = this.players;
      if (this.level.split && b.away && c && !c.away && (!d || d.away)) { if (c.held) { this.lose(c.held); c.held = null; } Object.assign(c, { spawn: b.spawn, falling: 0, work: null, aiming: false, dashT: 0 }); this.respawn(c); }
    }
    comeback(i) { const p = this.players[i]; if (!p.away) return; p.away = false; this.respawn(p); p.prev = { grab: true, use: true, dash: true, heart: true }; }

    /* the serving belt: every hatch tile runs straight out over the edge of the kitchen it stands on, and BELT_OUT
       tiles past it. `rail`: which of its long sides are the edge of the belt, not another lane */
    layBelt() {
      for (const t of this.tiles) if (t.type === 'hatch') {
        const [dx, dy] = t.dir = t.x === this.w - 1 ? [1, 0] : t.x === 0 ? [-1, 0] : t.y === 0 ? [0, -1] : [0, 1];
        t.rail = [-1, 1].map(s => this.at(t.x - dy * s, t.y + dx * s) !== 'hatch');
      }
    }
    /* left, top, right, bottom of the kitchen with its serving belt */
    get reach() { const r = [0, 0, this.w, this.h]; for (const t of this.tiles) if (t.type === 'hatch') { const [dx, dy] = t.dir; if (dx) r[dx > 0 ? 2 : 0] = dx > 0 ? this.w + BELT_OUT : -BELT_OUT; else r[dy > 0 ? 3 : 1] = dy > 0 ? this.h + BELT_OUT : -BELT_OUT; } return r; }
    at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.tiles[y * this.w + x].type; }
    tile(x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.tiles[y * this.w + x]; }
    solid(t) { return !!t && !WALKABLE.has(t.type) && t.type !== 'void'; }
    platformAt(x, y) { return this.platforms.find(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h); }
    standable(x, y) { const t = this.tile(x, y); return !!(t && WALKABLE.has(t.type)) || !!(this.platformAt(x, y) && !this.solid(t)); }
    emit(type, x, y, extra) { this.events.push({ type, x, y, ...extra }); }

    /* ---------- main step ---------- */
    step(dt, inputs) {
      this.t += dt;
      if (this.phase === 'over') return;
      if (this.phase === 'ready') {
        const before = Math.ceil(this.countdown);
        this.orders.forEach(o => { o.age += dt; });
        this.countdown -= dt;
        if (this.countdown <= 0) { this.phase = 'play'; this.emit('go'); }
        else if (Math.ceil(this.countdown) !== before) this.emit('tick');
        this.players.forEach((p, i) => { p.prev = { ...(inputs[i] || {}) }; });
        return;
      }
      this.movePlatforms(dt);
      this.players.forEach((p, i) => this.stepPlayer(p, inputs[i] || {}, dt));
      this.separate();
      this.stepFlying(dt);
      this.stepFloor();
      this.stepCookers(dt);
      this.stepBelts(dt);
      this.leaving = this.leaving.filter(d => (d.gone += dt * BELT_SPEED) < d.len);
      this.stepLava(dt);
      this.stepFire(dt);
      this.stepReturns(dt);
      this.stepOrders(dt);
      const before = Math.ceil(this.timeLeft);
      this.timeLeft -= dt;
      if (this.timeLeft <= 10 && Math.ceil(this.timeLeft) !== before && this.timeLeft > 0) this.emit('tick');
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.phase = 'over'; this.emit('over'); }
    }
    stars() { return this.goals.filter(s => this.score >= s).length; }

    /* after a pause or a chef swap: drop the aim, and ignore buttons until they are let go */
    settleInput() { for (const p of this.players) { p.aiming = false; p.prev = { grab: true, use: true, dash: true, heart: true }; } }

    /* ---------- moving platforms ---------- */
    movePlatforms(dt) {
      for (const p of this.platforms) {
        /* rest at both ends for part of the cycle, glide in between */
        const q = ((this.t / p.period + p.phase) % 1) * 2;
        const leg = q < 1 ? q : 2 - q;
        const k = Math.min(1, Math.max(0, (leg - 0.25) / 0.5)), e = k * k * (3 - 2 * k);
        const nx = p.bx + p.dx * e, ny = p.by + p.dy * e, mx = nx - p.x, my = ny - p.y;
        if (dt) {
          const rides = o => this.platformAt(o.x, o.y) === p && !WALKABLE.has((this.tile(o.x, o.y) || {}).type);
          for (const o of this.players) if (!o.dead && !o.falling && rides(o)) { o.x += mx; o.y += my; }
          for (const o of this.floor) if (rides(o)) { o.x += mx; o.y += my; }
        }
        p.x = nx; p.y = ny;
      }
    }

    /* ---------- chefs ---------- */
    /* dry: only walk, dash and aim, and leave the kitchen alone. A friend's computer moves its own chef this way ahead
       of the real game, which runs elsewhere */
    stepPlayer(p, inp, dt, dry) {
      if (p.away || (dry && (p.dead > 0 || p.falling > 0))) return;
      const hit = k => inp[k] && !p.prev[k], up = k => !inp[k] && p.prev[k];
      p.heart = Math.max(0, p.heart - dt);
      p.spraying = false;
      if (p.dead > 0) {
        p.dead -= dt;
        if (p.dead <= 0) this.respawn(p);
        p.prev = { ...inp };
        return;
      }
      if (p.falling > 0) {
        p.falling -= dt;
        if (p.falling <= 0) { p.falling = 0; p.dead = RESPAWN; }
        p.prev = { ...inp };
        return;
      }
      let ix = inp.x || 0, iy = inp.y || 0;
      const len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }
      if (len > 0.25) { p.fx = ix / Math.min(1, len); p.fy = iy / Math.min(1, len); }
      p.moving = len > 0.25 && !p.aiming;

      p.dashCd = Math.max(0, p.dashCd - dt);
      if (hit('dash') && p.dashCd <= 0 && !p.aiming) { p.dashT = DASH_TIME; p.dashCd = DASH_COOLDOWN; this.emit('dash', p.x, p.y, { fx: p.fx, fy: p.fy, by: p.i }); }
      if (hit('heart') && !dry) this.doHeart(p);
      if (hit('grab')) { p.aiming = false; if (!dry) this.grab(p); }

      /* Use: loose food -> aim and throw; extinguisher -> spray; empty hands -> work */
      const holdsFood = p.held && p.held.kind === 'ing';
      if (hit('use')) {
        if (holdsFood) { p.aiming = true; p.range = THROW_NEAR; }
        else if (!p.held && !dry) this.startWork(p);
      }
      if (p.aiming && !holdsFood) p.aiming = false;
      if (p.aiming && up('use')) { if (dry) p.aiming = false; else this.throwItem(p); }
      else if (p.aiming && !hit('use')) p.range = Math.min(THROW_FAR, p.range + THROW_GROW * dt); /* the longer the hold, the farther */
      if (p.held && p.held.kind === 'ext' && inp.use && !dry) this.spray(p, dt);

      /* movement */
      const here = this.tile(p.x, p.y), icy = here && here.type === 'ice';
      let tx = p.aiming ? 0 : ix * SPEED, ty = p.aiming ? 0 : iy * SPEED;
      if (p.dashT > 0) { p.dashT -= dt; p.vx = p.fx * DASH_SPEED; p.vy = p.fy * DASH_SPEED; }
      else {
        const grip = Math.min(1, dt * (icy ? 3.2 : 22));
        p.vx += (tx - p.vx) * grip; p.vy += (ty - p.vy) * grip;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      this.collide(p);

      /* portals */
      if (this.portals.length === 2) {
        const at = this.portals.findIndex(o => Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y) < 0.42);
        if (at < 0) p.portalLock = false;
        else if (!p.portalLock) {
          const to = this.portals[1 - at];
          this.emit('portal', p.x, p.y, { by: p.i });
          p.x = to.x + 0.5; p.y = to.y + 0.5; p.portalLock = true;
          this.emit('portal', p.x, p.y, { by: p.i });
        }
      }
      if (!dry) { if (!this.standable(p.x, p.y)) this.fall(p); else this.stepWork(p, dt); }
      p.prev = { ...inp };
    }
    collide(p) {
      for (let pass = 0; pass < 2; pass++)
        for (let y = Math.floor(p.y - R); y <= Math.floor(p.y + R); y++)
          for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
            if (!this.solid(this.tile(x, y))) continue;
            const nx = Math.max(x, Math.min(p.x, x + 1)), ny = Math.max(y, Math.min(p.y, y + 1));
            const dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
            if (d >= R) continue;
            if (d > 1e-6) { p.x = nx + dx / d * R; p.y = ny + dy / d * R; }
            else { /* centre inside a tile: leave by the nearest open side */
              const outs = [[-1, 0, p.x - x], [1, 0, x + 1 - p.x], [0, -1, p.y - y], [0, 1, y + 1 - p.y]].sort((a, b) => a[2] - b[2]);
              const o = outs.find(q => !this.solid(this.tile(x + q[0], y + q[1]))) || outs[0];
              p.x += o[0] * (o[2] + R); p.y += o[1] * (o[2] + R);
            }
          }
    }
    separate() { for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) this.part(this.players[i], this.players[j]); }
    part(a, b) {
      if (a.dead || b.dead || a.falling || b.falling) return;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
      if (d >= R * 2) return;
      const push = (R * 2 - d) / 2, ux = dx / d, uy = dy / d, pair = a.i * 4 + b.i, hard = a.dashT > 0 || b.dashT > 0;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      this.collide(a); this.collide(b);
      if (hard && !this.bumped.has(pair)) this.emit('bump', (a.x + b.x) / 2, (a.y + b.y) / 2);
      if (hard) this.bumped.add(pair); else this.bumped.delete(pair);
    }
    fall(p) {
      p.falling = 0.6; p.vx = p.vy = 0; p.dashT = 0; p.aiming = false; p.work = null; p.moving = false;
      if (p.held) { this.lose(p.held); p.held = null; }
      this.emit('fall', p.x, p.y);
    }
    respawn(p) {
      p.dead = 0; p.x = p.spawn.x; p.y = p.spawn.y; p.fx = 0; p.fy = 1; p.vx = p.vy = 0;
      this.emit('respawn', p.x, p.y);
    }
    doHeart(p) {
      p.heart = 1.4;
      const o = this.players.find(q => q !== p && q.heart > 0 && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 2);
      this.emit(o ? 'bigheart' : 'heart', o ? (o.x + p.x) / 2 : p.x, o ? (o.y + p.y) / 2 : p.y);
    }

    /* ---------- what is the chef facing ---------- */
    target(p) {
      let best = null, top = -Infinity;
      for (let y = Math.floor(p.y) - 1; y <= Math.floor(p.y) + 1; y++)
        for (let x = Math.floor(p.x) - 1; x <= Math.floor(p.x) + 1; x++) {
          const t = this.tile(x, y);
          if (!this.solid(t) || t.type === 'wall') continue;
          const nx = Math.max(x, Math.min(p.x, x + 1)), ny = Math.max(y, Math.min(p.y, y + 1));
          const near = Math.hypot(nx - p.x, ny - p.y);
          if (near > 0.72) continue;
          const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy);
          const dot = (dx * p.fx + dy * p.fy) / d;
          if (dot < 0.5) continue;
          const score = dot - d * 0.7;
          if (score > top) { top = score; best = t; }
        }
      return best;
    }
    floorNear(p) {
      let best = null, d = 0.8;
      for (const f of this.floor) {
        const q = Math.hypot(f.x - p.x - p.fx * 0.35, f.y - p.y - p.fy * 0.35);
        if (q < d) { d = q; best = f; }
      }
      return best;
    }

    /* ---------- grab / put ---------- */
    grab(p) {
      const t = this.target(p);
      if (!p.held) {
        const f = this.floorNear(p);
        const underfoot = f && Math.hypot(f.x - p.x, f.y - p.y) < 0.6;
        let got = underfoot ? null : t && this.take(t);
        if (!got && f) { got = f.item; this.floor.splice(this.floor.indexOf(f), 1); }
        if (got) { p.held = got; p.work = null; this.emit('pick', p.x, p.y); }
        else if (t && t.fire > 0) this.emit('nope', p.x, p.y);
        return;
      }
      if (t) {
        if (this.put(p, t)) this.emit('put', t.x + 0.5, t.y + 0.5);
        else this.emit('nope', p.x, p.y);
        return;
      }
      const x = p.x + p.fx * 0.45, y = p.y + p.fy * 0.45;
      const at = this.standable(x, y) ? [x, y] : [p.x, p.y];
      this.floor.push({ x: at[0], y: at[1], item: p.held });
      p.held = null;
      this.emit('put', at[0], at[1]);
    }
    take(t) {
      if (t.fire > 0 && !(t.item && t.item.kind === 'ext')) return null;
      if (t.type === 'crate') return { kind: 'ing', type: t.crate };
      if (t.type === 'sink' || t.type === 'return') {
        if (t.clean > 0) { t.clean--; return { kind: 'plate', parts: [] }; }
        if (t.type === 'return' && t.dirty > 0) { const n = t.dirty; t.dirty = 0; return { kind: 'dirty', n }; }
        return null;
      }
      const it = t.item;
      if (t.type === 'mixer' && it && !it.contents.length) return null; /* an empty bowl stays on its mixer */
      if (it && it.kind === 'bowl' && it.state === 'done') return this.scrape(it);
      if (it) { t.item = null; t.beltT = 0; t.prog = 0; if (it.hot) it.hot = false; }
      return it;
    }
    put(p, t) {
      const h = p.held;
      if (t.fire > 0) return false;
      if (t.item) {
        const r = this.combine(h, t.item);
        if (!r) return false;
        if (r.eatHeld) p.held = null;
        if (r.eatTarget) t.item = null;
        return true;
      }
      switch (t.type) {
        case 'bin':
          if (!this.trash(h)) return false;
          if (h.kind === 'ing') p.held = null;
          this.emit('trash', t.x + 0.5, t.y + 0.5);
          return true;
        case 'hatch':
          if (h.kind !== 'plate' || !h.parts.length) return false;
          this.deliver(h, t); p.held = null;
          return true;
        case 'sink':
          if (h.kind === 'dirty') { t.dirty += h.n; p.held = null; return true; }
          /* falls through */
        case 'return':
          if (h.kind === 'plate' && !h.parts.length) { t.clean++; p.held = null; return true; }
          return false;
        case 'crate':
          if (h.kind === 'ing') { if (h.type !== t.crate || h.chopped) return false; p.held = null; return true; }
          return !!this.combine(h, { kind: 'ing', type: t.crate });
        case 'mixer': case 'oven':
          if (h.kind !== (t.type === 'oven' ? 'tray' : 'bowl')) return false;
          t.item = h; p.held = null;
          return true;
        default:
          if (!HOLDS.has(t.type)) return false;
          t.item = h; t.prog = 0; t.beltT = 0; p.held = null;
          return true;
      }
    }
    trash(h) {
      if (h.kind === 'ing') return true;
      if (h.kind === 'plate' && h.parts.length) { h.parts = []; return true; }
      if ((h.kind === 'bowl' || h.kind === 'tray') && h.contents.length) { this.empty(h); return true; }
      return false;
    }
    empty(c) { c.contents = []; c.state = 'empty'; c.prog = 0; c.over = 0; c.danger = 0; }

    canPlate(parts, extra) { const all = [...parts, ...extra]; return this.menu.some(r => within(all, r.parts)); }
    /* the oven's result for a dough, or undefined when nobody ordered it */
    bakeOf(type, rolled) { return Object.keys(BAKES).find(b => BAKES[b].from === type && !!BAKES[b].rolled === !!rolled && this.menuParts.has(b)); }
    mixOf(c) { const m = this.mixes.find(q => sameParts(q.need, c.contents)); return m && m.out; }
    /* take the finished dough out of a bowl */
    scrape(c) { const type = this.mixOf(c); this.empty(c); return { kind: 'ing', type }; }
    addToCooker(c, ing) {
      if (c.state === 'burnt') return false;
      if (c.kind === 'tray') {
        const out = c.contents.length ? null : this.bakeOf(ing.type, ing.chopped);
        if (!out) return false;
        c.contents.push(out);
      } else {
        if (!this.mixes.some(m => within([...c.contents, ing.type], m.need))) return false;
        c.contents.push(ing.type);
      }
      c.state = 'cooking';
      return true;
    }
    cookerPart(c) { return c.state === 'done' && c.kind === 'tray' ? c.contents[0] : null; }
    /* Merge the held item with another one. Returns which of the two is used up, or null. */
    combine(h, o) {
      const plateAdd = (pl, parts) => { if (!parts.length || !this.canPlate(pl.parts, parts)) return false; pl.parts.push(...parts); return true; };
      const cooker = x => x.kind === 'bowl' || x.kind === 'tray';
      const pour = (tray, bowl) => { if (tray.kind !== 'tray' || bowl.kind !== 'bowl' || bowl.state !== 'done' || !this.addToCooker(tray, { type: this.mixOf(bowl) })) return null; this.empty(bowl); return {}; };
      const scoop = (pl, c) => { const q = this.cookerPart(c); if (!q || !plateAdd(pl, [q])) return false; this.empty(c); return true; };
      if (h.kind === 'dirty' && o.kind === 'dirty') { o.n += h.n; return { eatHeld: true }; }
      if (h.kind === 'ing' && o.kind === 'plate') { const q = partOf(h); return q && plateAdd(o, [q]) ? { eatHeld: true } : null; }
      if (h.kind === 'plate' && o.kind === 'ing') { const q = partOf(o); return q && plateAdd(h, [q]) ? { eatTarget: true } : null; }
      if (h.kind === 'ing' && cooker(o)) return this.addToCooker(o, h) ? { eatHeld: true } : null;
      if (cooker(h) && o.kind === 'ing') return this.addToCooker(h, o) ? { eatTarget: true } : null;
      if (cooker(h) && cooker(o)) return pour(h, o) || pour(o, h);
      if (h.kind === 'plate' && cooker(o)) return scoop(h, o) ? {} : null;
      if (cooker(h) && o.kind === 'plate') return scoop(o, h) ? {} : null;
      if (h.kind === 'plate' && o.kind === 'plate') {
        if (h.parts.length && plateAdd(o, h.parts)) { h.parts = []; return {}; }
        if (!h.parts.length && plateAdd(h, o.parts)) { o.parts = []; return {}; }
      }
      return null;
    }

    /* ---------- chopping and washing ---------- */
    workable(t) {
      if (!t || t.fire > 0) return null;
      if (t.type === 'board' && t.item && t.item.kind === 'ing' && !t.item.chopped) { const how = INGREDIENTS[t.item.type].work; if (how === 'chop' || (how === 'roll' && this.bakeOf(t.item.type, true))) return how; }
      if (t.type === 'sink' && t.dirty > 0) return 'wash';
      return null;
    }
    startWork(p) { const t = this.target(p); if (this.workable(t)) p.work = t; else if (t) this.emit('nope', p.x, p.y); }
    stepWork(p, dt) {
      const t = p.work;
      if (!t) return;
      const kind = this.workable(t);
      if (!kind || p.held || this.target(p) !== t) { p.work = null; return; }
      const before = Math.floor(t.prog * 7);
      t.prog += dt / (kind === 'wash' ? WASH_TIME : CHOP_TIME);
      if (Math.floor(t.prog * 7) !== before) this.emit(kind, t.x + 0.5, t.y + 0.5, { food: t.item && t.item.type });
      if (t.prog < 1) return;
      t.prog = 0;
      if (kind !== 'wash') { t.item.chopped = true; this.emit('chopped', t.x + 0.5, t.y + 0.5); p.work = null; }
      else { t.dirty--; t.clean++; this.emit('washed', t.x + 0.5, t.y + 0.5); if (!t.dirty) p.work = null; }
    }

    /* ---------- throwing ---------- */
    throwItem(p) {
      p.aiming = false;
      this.flying.push({ x: p.x, y: p.y, vx: p.fx * THROW_SPEED, vy: p.fy * THROW_SPEED, d: 0, range: p.range, by: p.i, item: p.held, z: 0.4 });
      p.held = null;
      this.emit('throw', p.x, p.y);
    }
    /* can this tile take flying food? does it if so */
    landOn(t, item) {
      if (!t || t.fire > 0) return false;
      if (t.type === 'bin') { this.emit('trash', t.x + 0.5, t.y + 0.5); return true; }
      if (t.item) return !!this.combine(item, t.item);
      if (!HOLDS.has(t.type)) return false;
      t.item = item; t.prog = 0; t.beltT = 0;
      return true;
    }
    stepFlying(dt) {
      this.flying = this.flying.filter(f => {
        const px = f.x, py = f.y;
        f.x += f.vx * dt; f.y += f.vy * dt; f.d += THROW_SPEED * dt;
        f.z = arc(f.d, f.range);
        for (const p of this.players) {
          if ((p.i === f.by && f.d < 1.5) || p.held || p.dead || p.falling) continue;
          if (Math.hypot(p.x - f.x, p.y - f.y) < 0.55) { p.held = f.item; p.work = null; this.emit('catch', p.x, p.y); return false; }
        }
        const t = this.tile(f.x, f.y);
        if (t && t.type === 'wall') { this.settle(px, py, f); return false; }
        const done = f.d >= f.range;
        const centred = t && Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) < 0.38;
        if (t && this.solid(t) && (done || (centred && f.d > f.range - 0.5)) && this.landOn(t, f.item)) { this.emit('land', f.x, f.y); return false; }
        if (!done) return true;
        this.settle(f.x, f.y, f);
        return false;
      });
    }
    /* food comes down here: on the floor, or back along its path to the first free spot */
    settle(x, y, f) {
      const ux = f.vx / THROW_SPEED, uy = f.vy / THROW_SPEED;
      for (let i = 0; i < 24 && this.solid(this.tile(x, y)); i++) { x -= ux * 0.25; y -= uy * 0.25; }
      if (this.standable(x, y)) { this.floor.push({ x, y, item: f.item }); this.emit('land', x, y); }
      else { this.emit('splash', x, y); this.lose(f.item); }
    }
    stepFloor() {
      this.floor = this.floor.filter(f => {
        if (this.standable(f.x, f.y)) return true;
        this.emit('splash', f.x, f.y); this.lose(f.item);
        return false;
      });
      while (this.floor.length > 24) {
        const i = this.floor.findIndex(f => f.item.kind === 'ing');
        if (i < 0) break;
        this.floor.splice(i, 1);
      }
    }

    /* ---------- nothing important is ever lost ---------- */
    lose(it) {
      if (it.kind === 'ing') return;
      if (it.kind === 'plate') this.returns.push({ t: 1.5, n: 1 });
      else if (it.kind === 'dirty') this.returns.push({ t: 1.5, n: it.n });
      else { if (it.contents) this.empty(it); it.hot = false; this.limbo.push(it); }
    }
    stepReturns(dt) {
      this.returns = this.returns.filter(r => {
        r.t -= dt;
        if (r.t > 0) return true;
        if (this.hasSink) this.returnTile.dirty += r.n; else this.returnTile.clean += r.n;
        this.emit('plate', this.returnTile.x + 0.5, this.returnTile.y + 0.5);
        return false;
      });
      this.limbo = this.limbo.filter(it => {
        const home = it.home;
        let to = !home.item && !home.fire ? home : null;
        if (!to) to = this.tiles.filter(t => t.type === 'counter' && !t.item && !t.fire)
          .sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0];
        if (!to) return true;
        to.item = it;
        this.emit('respawn', to.x + 0.5, to.y + 0.5);
        return false;
      });
    }

    /* ---------- mixing, baking, belts, fire ---------- */
    cookNeed(c) { return c.kind === 'tray' ? BAKE_TIME : MIX_TIME * c.contents.length; }
    stepCookers(dt) {
      for (const t of this.tiles) {
        const c = t.item;
        if ((t.type !== 'oven' && t.type !== 'mixer') || !c) continue;
        c.hot = c.contents.length > 0 && c.state !== 'burnt' && t.fire <= 0 && !(c.kind === 'bowl' && c.state === 'done');
        if (!c.hot) continue;
        if (c.state === 'cooking') {
          const need = this.cookNeed(c);
          c.prog = Math.min(need, c.prog + dt);
          if (c.prog >= need && (c.kind === 'tray' || this.mixOf(c))) { c.state = 'done'; c.over = 0; c.danger = 0; this.emit('ding', t.x + 0.5, t.y + 0.5); }
        } else if (c.state === 'done') { /* only trays burn */
          const limit = BURN_TIME * (this.cozy ? 2 : 1) * (this.level.burn || 1), before = Math.floor(c.over * 2);
          c.over += dt;
          c.danger = Math.max(0, (c.over / limit - 0.4) / 0.6);
          if (c.danger > 0 && Math.floor(c.over * 2) !== before) this.emit('warn', t.x + 0.5, t.y + 0.5);
          if (c.over >= limit) { c.state = 'burnt'; c.hot = false; t.fire = 1; t.spread = 5; this.emit('fire', t.x + 0.5, t.y + 0.5); }
        }
      }
    }
    stepBelts(dt) {
      for (const t of this.tiles) {
        if (t.type !== 'belt' || !t.item || t.fire > 0) continue;
        const n = this.tile(t.x + t.dir[0], t.y + t.dir[1]);
        if (!n || !HOLDS.has(n.type) || n.item || n.fire > 0) continue;
        t.beltT += dt * BELT_SPEED;
        if (t.beltT >= 1) { n.item = t.item; n.beltT = 0; n.prog = 0; t.item = null; t.beltT = 0; }
      }
    }
    /* A volcano nearby spits lava at the kitchen. A ring shows where it comes down, EMBER_FLY seconds ahead. Never while
       something burns already, and never at the extinguisher */
    stepLava(dt) {
      const l = this.level.lava; if (!l) return;
      this.embers = this.embers.filter(e => {
        if ((e.t += dt) < EMBER_FLY) return true;
        const t = this.tile(e.x, e.y); if (t.fire <= 0) { t.fire = 0.5; t.spread = 7; } this.emit('fire', t.x + 0.5, t.y + 0.5, { lava: true }); return false;
      });
      if ((this.nextEmber -= dt) > 0) return;
      if (this.timeLeft < 15 || this.tiles.some(t => t.fire > 0)) { this.nextEmber = 5; return; }
      this.nextEmber = l.every * (this.cozy ? 1.8 : 1) * (0.8 + this.rng() * 0.4);
      const list = this.tiles.filter(t => (t.type === 'counter' || t.type === 'board') && !(t.item && t.item.kind === 'ext') && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => this.standable(t.x + d[0] + 0.5, t.y + d[1] + 0.5))), t = list[Math.floor(this.rng() * list.length)];
      this.embers.push({ x: t.x, y: t.y, t: 0 }); this.emit('ember', t.x + 0.5, t.y + 0.5);
    }
    stepFire(dt) {
      const burning = this.tiles.filter(t => t.fire > 0);
      for (const t of burning) {
        t.fire = Math.min(1, t.fire + dt * 0.08);
        t.spread -= dt * (this.cozy ? 0.5 : 1);
        if (t.spread > 0) continue;
        t.spread = 5 + this.rng() * 3;
        if (burning.length >= 7) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => this.tile(t.x + d[0], t.y + d[1])).filter(n => n && FLAMMABLE.has(n.type) && n.fire <= 0);
        if (near.length) { const n = near[Math.floor(this.rng() * near.length)]; n.fire = 0.5; n.spread = 6; this.emit('fire', n.x + 0.5, n.y + 0.5); }
      }
    }
    spray(p, dt) {
      p.spraying = true;
      for (const t of this.tiles) {
        if (t.fire <= 0) continue;
        const dx = t.x + 0.5 - p.x, dy = t.y + 0.5 - p.y, d = Math.hypot(dx, dy);
        if (d > 2.6 || (dx * p.fx + dy * p.fy) / d < 0.6) continue;
        t.fire -= dt * 1.1;
        if (t.fire <= 0) { t.fire = 0; this.emit('fireout', t.x + 0.5, t.y + 0.5); }
      }
    }

    /* ---------- orders ---------- */
    addOrder() {
      if (this.orders.length >= MAX_ORDERS) return;
      const w = this.level.weights, sum = w.reduce((a, b) => a + b, 0);
      let r = this.rng() * sum, i = 0;
      while (i < w.length - 1 && (r -= w[i]) > 0) i++;
      const max = this.level.patience * (this.cozy ? 1.6 : 1);
      this.orders.push({ id: ++this.orderId, recipe: this.menu[i], t: max, max, age: 0 });
      this.emit('order');
    }
    stepOrders(dt) {
      this.orders = this.orders.filter(o => {
        o.t -= dt; o.age += dt;
        if (o.t > 0) return true;
        this.stats.expired++; if (!this.cozy) this.combo = 0;
        const fine = this.cozy ? 0 : Math.min(10, this.score);
        this.score -= fine;
        this.emit('expired', undefined, undefined, { fine });
        return false;
      });
      this.nextOrder -= dt;
      if (this.nextOrder <= 0 || !this.orders.length) { this.addOrder(); this.nextOrder = this.level.gap / this.rush; }
    }
    deliver(plate, t) {
      this.returns.push({ t: RETURN_DELAY, n: 1 });
      this.leaving.push({ parts: plate.parts, x: t.x + 0.5, y: t.y + 0.5, dir: t.dir, gone: 0, len: 0.45 + BELT_OUT });
      const i = this.orders.findIndex(o => sameParts(o.recipe.parts, plate.parts));
      const x = t.x + 0.5, y = t.y + 0.5;
      if (i < 0) { this.combo = 0; this.stats.wrong++; this.emit('wrong', x, y); return; }
      const o = this.orders[i], left = o.t / o.max;
      this.combo = i === 0 ? Math.min(4, this.combo + 1) : 1;
      const tip = (left > 0.66 ? 8 : left > 0.33 ? 5 : 3) * this.combo;
      this.score += o.recipe.score + tip;
      this.stats.served++; this.stats.tips += tip; this.stats.best = Math.max(this.stats.best, this.combo);
      this.orders.splice(i, 1);
      this.emit('served', x, y, { score: o.recipe.score, tip, combo: this.combo });
    }
  }

  root.MSC.Game = Game;
  root.MSC.Rules = { partOf, within, sameParts, WALKABLE, THROW_NEAR, THROW_FAR, BELT_OUT, BELT_SPEED, EMBER_FLY, arc, R };
})(typeof window !== 'undefined' ? window : globalThis);
