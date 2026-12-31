/* Midnight Snack Club - the 3D stage: moods, camera, what stands where, icons. */
(function (root) {
  'use strict';
  const { Art, Models: M, Scenery: V, Engine: E, Drive: D, Route, Data, Game, Render } = root.MSC;
  const { CH } = M, TEAM = Render.TEAM, TAU = Math.PI * 2;
  const unit = a => { const l = Math.hypot(...a); return a.map(q => q / l); };
  const dir = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, lerp = (a, b, k) => a + (b - a) * k;

  /* ---------- light and air of each place ----------
     light: where shadows come from. sun: the sun or moon in the sky table. air: Rayleigh and Mie amount. fog: density, start, low haze, glow */
  const NIGHT = { light: unit([-0.72, 1, 0.5]), sunlight: [1.75, 1.8, 2.25], ambient: [0.19, 0.18, 0.31], sun: dir(2.6, 0.32), tint: [1.4, 1.5, 2.4], zenith: [0.03, 0.03, 0.12], horizon: [0.2, 0.13, 0.32], ground: [0.12, 0.09, 0.24], air: [1, 0.6], disc: [3.4, 3, 2.1, 1], fog: [0.02, 26, 0.055, 0.015], lamp: [9, 4.4, 1.5], exposure: 1.0, saturation: 1.2 };
  const MOODS = {
    treehouse: { ...NIGHT, sunlight: [2.0, 1.75, 1.8], ambient: [0.2, 0.19, 0.27], horizon: [0.26, 0.17, 0.27], ground: [0.09, 0.12, 0.17], tint: [2, 1.4, 1.6], sun: dir(2.6, 0.14), air: [1, 1] },
    pumpkin: { ...NIGHT, sunlight: [2.3, 1.55, 1.35], ambient: [0.22, 0.17, 0.27], horizon: [0.4, 0.17, 0.2], zenith: [0.1, 0.05, 0.2], ground: [0.17, 0.1, 0.15], tint: [3.4, 1.7, 1.3], sun: dir(2.5, 0.07), air: [1, 1.6] },
    pond: { ...NIGHT, sunlight: [1.7, 1.95, 2.0], ambient: [0.17, 0.23, 0.29], horizon: [0.12, 0.28, 0.36], zenith: [0.03, 0.08, 0.2], ground: [0.04, 0.14, 0.2], tint: [1.6, 2, 2.4] },
    attic: { ...NIGHT, sunlight: [2.05, 1.75, 2.05], horizon: [0.34, 0.17, 0.36], ground: [0.17, 0.1, 0.22] },
    clouds: { ...NIGHT, sunlight: [2.3, 1.75, 1.75], ambient: [0.22, 0.21, 0.38], zenith: [0.08, 0.1, 0.38], horizon: [0.42, 0.22, 0.36], ground: [0.26, 0.18, 0.4], tint: [3.6, 2.3, 2.2], sun: dir(2.5, 0.16), air: [1, 1.3], disc: [6, 4.2, 2.6, 0], fog: [0.018, 26, 0.05, 0.02], exposure: 0.88 },
    hollow: { ...NIGHT, sunlight: [1.6, 1.8, 2.3], ambient: [0.19, 0.21, 0.38], horizon: [0.15, 0.18, 0.44], ground: [0.08, 0.12, 0.28] },
    rink: { ...NIGHT, sunlight: [1.65, 1.75, 2.1], ambient: [0.19, 0.24, 0.4], horizon: [0.18, 0.26, 0.5], zenith: [0.03, 0.07, 0.26], ground: [0.14, 0.2, 0.4], tint: [2, 2.2, 2.6], exposure: 0.9 },
    comet: { ...NIGHT, sunlight: [1.95, 1.8, 2.25], horizon: [0.28, 0.15, 0.42], ground: [0.11, 0.08, 0.25], fog: [0.022, 26, 0.06, 0.015] },
    ember: { ...NIGHT, sunlight: [2.35, 1.6, 1.35], ambient: [0.3, 0.19, 0.24], horizon: [0.62, 0.2, 0.12], zenith: [0.12, 0.04, 0.12], ground: [0.42, 0.13, 0.05], tint: [3.4, 1.4, 1.0], sun: dir(2.6, 0.08), air: [1, 1.5], fog: [0.02, 24, 0.045, 0.02] },
    title: { ...NIGHT, light: unit([-0.5, 0.75, 0.62]), sunlight: [2.1, 1.85, 2.15], ambient: [0.2, 0.18, 0.32], sun: dir(2.82, 0.13), horizon: [0.3, 0.14, 0.34], zenith: [0.03, 0.025, 0.13], ground: [0.16, 0.1, 0.27], tint: [1.9, 1.2, 1.6], air: [1, 1], disc: [6, 4.5, 2, 1], fog: [0.02, 16, 0.02, 0.03] },
    route: { ...NIGHT, light: unit([-0.6, 1, 0.35]), sunlight: [2.5, 2.3, 2.45], ambient: [0.36, 0.35, 0.46], horizon: [0.34, 0.2, 0.38], zenith: [0.08, 0.07, 0.24], ground: [0.12, 0.12, 0.22], tint: [2.2, 1.5, 1.8], sun: dir(2.75, 0.2), air: [1, 1], fog: [0, 999, 0, 0] },
    icon: { ...NIGHT, light: unit([-0.45, 1, 0.7]), sunlight: [3, 2.8, 2.6], ambient: [0.62, 0.6, 0.66] }
  };

  /* what flies off a thing the bus drives through */
  const RUSTLE = { 'tree forest': ['#6fb24e', '#93b04a', '#4f9e54'], 'tree farm': ['#d98a3c', '#d8b04a'], 'tree pond': ['#5aa869', '#7fbf6a'], 'tree clouds': ['#f7c0d8', '#ffffff'], fir: ['#5a9a8c', '#dcebff'], pumpkin: ['#ff9d3a', '#6fae72'], hay: ['#e0b85c', '#fff0a0'], corn: ['#8fa845', '#f2c14a'], reeds: ['#6f9a4c', '#c9a27c'], snowman: ['#ffffff', '#dcebff'], puff: ['#ffffff', '#f3e6ff'], planter: ['#6fae72', '#ff9dbb'], char: ['#ffe9cf', '#6b4336'], ember: ['#ff7a24', '#4a2f34'], vent: ['#ff7a24', '#8d7484'], cart: ['#fff4e2', '#ff8a6a'], laundry: ['#ff9dbb', '#ffffff'], parasol: ['#ffd35c', '#fff4e2'] };
  /* what flies off a chef doing their own move: [when, from 0 to 1, how high, how many, colours, how] */
  const RAIN = { g: 5, up: 0.1, v: 0.35, r: 0.045, life: 0.6 }, FLASH = { shape: 'star', glow: 1.7, r: 0.07, up: 1.6, g: 2 };
  const SPARKS = {
    flan: [0.1, 0.25, 0.4].map(k => [k, 0.55, 4, ['#c8691f', '#ffcf6a'], { up: 1.8, g: 6, r: 0.045 }]), pip: [0.15, 0.3, 0.45, 0.6, 0.75].map(k => [k, 0.75, 3, ['#7fd07f', '#58b35c', '#d6f0a0'], { up: 0.8, g: 1.5, v: 1.5, r: 0.06, life: 0.9 }]),
    mochi: [[0.2, 0.05, 6, ['#ffffff'], { up: 0.6, g: 1, r: 0.07, life: 0.45 }], [0.68, 0.4, 9, ['#ff7ea6', '#ffd0e0'], { shape: 'heart', up: 1.7, g: 0.5, r: 0.09, life: 1 }]], nimbus: [...[0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72].map(k => [k, 0.35, 4, ['#8fd0ff', '#cfeaff'], RAIN]), [0.8, 0.7, 7, ['#ff8fae', '#ffd35c', '#7fe3d0', '#9fb8ff'], FLASH]],
    bao: [[0.46, 0.7, 9, ['#ffffff', '#f4efff'], { up: 1.5, g: -0.6, r: 0.13, v: 1, life: 1 }], ...[0.58, 0.7, 0.82].map(k => [k, 0.4, 4, ['#ffffff'], { up: 0.8, g: -0.4, r: 0.1, life: 0.7 }])], cinna: [0.12, 0.26, 0.4, 0.62, 0.76, 0.9].map(k => [k, 0.1, 4, ['#a8622e', '#fff8ec', '#e8ab66'], { up: 1.3, g: 6, r: 0.045 }]),
    ginger: [0, 1, 2, 3, 4, 5, 6].map(i => [i / 8 + 0.03, 0.05, 3, ['#ffffff', '#ff6a6a', '#5fd08a'], { up: 1.3, g: 6, r: 0.04 }]), dottie: [0.1, 0.25, 0.4, 0.55, 0.7].map(k => [k, 0.6, 5, ['#ffffff', '#ffd35c', '#ff8fae', '#7fe3d0'], { up: 1.6, g: 5, v: 1.9, r: 0.045 }]),
    toasty: [[0.29, 0.1, 10, ['#ffb347', '#ffe08f'], { ...FLASH, up: 2.4, g: 7 }], [0.75, 0.05, 6, ['#c98440', '#ffe3a8'], { up: 1.2, g: 6, r: 0.045 }]], minty: [...[0.1, 0.24, 0.38, 0.52].map(k => [k, 0.6, 4, ['#a9f0d2', '#ffffff'], { up: 1.4, g: 4, v: 1.4, r: 0.055 }]), [0.8, 0.8, 7, ['#ffe27a', '#ffffff'], FLASH]],
    miette: [[0.3, 0.1, 6, ['#d98a3e', '#ffe6c4'], { up: 1.1, g: 6, r: 0.04 }], [0.62, 0.75, 8, ['#ff8fae', '#ffd35c'], { shape: 'heart', up: 1.5, g: 0.6, r: 0.08, life: 1 }], [0.9, 0.05, 6, ['#d98a3e', '#ffe6c4'], { up: 1.2, g: 6, r: 0.045 }]]
  };
  const CONFETTI = ['#ffd35c', '#ff8fae', '#7fe3d0', '#8fc1ff'];
  class World {
    constructor(canvas) {
      this.canvas = canvas; this.engine = new E.Engine(canvas); this.parts = new M.Parts(); this.wild = new M.Parts(); this.iconParts = new M.Parts(); this.skies = {}; this.ids = new WeakMap(); this.nextId = 1; this.last = new WeakMap();
      this.bits = []; this.bitId = 1; this.time = 0; this.key = null; this.static = null; this.blur = true; this.cinematic = true; this.shake = 0; this.people = TEAM.map(() => ({})); this.icons = null; this.cut = true; this.overT = 0; this.mode = '';
    }
    /* High draws every frame whole, so its camera may move. The others keep the camera still and reuse what never moves */
    get held() { return this.engine.quality === 'medium' || this.engine.quality === 'low'; }
    get lost() { return this.engine.lost; }
    ready() { if (!this.engine.ready()) return false; if (!this.icons) this.makeIcons(); return true; }
    sky(name) { return this.skies[name] || (this.skies[name] = this.engine.bakeSky(MOODS[name])); }
    id(o) { let i = this.ids.get(o); if (!i) this.ids.set(o, i = this.nextId++); return i; }

    /* ---------- pictures for order cards ---------- */
    picture(size, aim, height, build, pitch = 0.62) {
      const b = this.iconParts; b.clear(); build(b);
      const d = 9, at = [0, aim, 0], eye = [0, aim + Math.sin(pitch) * d, Math.cos(pitch) * d];
      this.engine.render({ w: size * 2, h: size * 2, dpr: 1, near: [], parts: b, cam: { eye, at, fov: 2 * Math.atan(height / 2 / d) }, mood: MOODS.icon, sky: this.sky('icon'), center: [0, 0.2, 0], radius: 1.5, lights: [], time: 0, dt: 0, icon: true });
      const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(this.canvas, 0, 0, size, size); return cv;
    }
    makeIcons() {
      this.icons = {};
      for (const type of Object.keys(Data.INGREDIENTS)) this.icons[type] = this.picture(112, 0.17, 0.62, b => M.ingredient(b, { type }), 0.45);
      for (const [id, r] of Object.entries(Data.RECIPES)) this.icons['dish ' + id] = this.picture(176, 0.12, 0.78, b => M.plate(b, r.parts), 0.68);
      for (const id of M.SPIRITS) this.icons['chef ' + id] = this.picture(104, 0.45, 1.06, b => M.chef(b, id, { t: 1 }), 0.12);
      this.cut = true;
    }
    thumb(level, w, h) {
      const g = new Game(level, { seed: 1 }), a = new M.Parts(), far = new M.Parts(), wild = new M.Parts(); M.kitchen(a, g); const place = V.build(far, g); Route.park(far, place); V.life(wild, place, 4); g.players = [];
      const near = [this.engine.freeze(a)], back = [this.engine.freezeWide(far)], cam = this.fit(g, w, h, 0, 0, 0.86); this.parts.clear(); this.furnish(g, this.parts, []);
      this.engine.render({ w, h, dpr: 1, near, far: back, wild, scene: place.look, parts: this.parts, cam: this.pose(cam), mood: MOODS[level.stage], sky: this.sky(level.stage), ...this.volume(g), lights: this.lamps(g), time: 1, dt: 0, cut: true });
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(this.canvas, 0, 0); for (const l of [...near, ...back]) this.engine.thaw(l); this.cut = true; this.parts.clear(); return cv;
    }

    /* ---------- camera ---------- */
    pose(c) { const y = c.yaw || 0, p = c.pitch; return { eye: [c.at[0] + Math.sin(y) * Math.cos(p) * c.d, c.at[1] + Math.sin(p) * c.d, c.at[2] + Math.cos(y) * Math.cos(p) * c.d], at: c.at, fov: c.fov, sx: c.sx || 0, sy: c.sy || 0 }; }
    /* the closest view that still holds the whole kitchen between the order cards and the score */
    fit(g, W, H, top, bottom, room = 0.96) {
      const c = { at: [g.w / 2, 0.1, g.h / 2], pitch: 1.0, yaw: 0, fov: 0.46, d: 20 }, pts = [], [x0, z0, x1, z1] = g.reach; c.at[0] = (x0 + x1) / 2;
      for (const x of [x0 - 0.05, x1 + 0.05]) for (const z of [z0 - 0.05, z1 + 0.05]) for (const y of [-0.15, 0.95]) pts.push([x, y, z]);
      const hi = 1 - 2 * top / H, lo = -1 + 2 * bottom / H; let a = 5, b = 90, box;
      for (let i = 0; i < 22; i++) {
        c.d = (a + b) / 2; const s = this.pose(c), vp = E.mul4(E.perspective(c.fov, W / H, 1, 200), E.look(s.eye, s.at)); box = [9, -9, 9, -9];
        for (const p of pts) { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15], x = (vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w, y = (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w; box = [Math.min(box[0], x), Math.max(box[1], x), Math.min(box[2], y), Math.max(box[3], y)]; }
        if (box[1] - box[0] > 2 * room || box[3] - box[2] > (hi - lo) * room) a = c.d; else b = c.d;
      }
      c.sy = (hi + lo) / 2 - (box[2] + box[3]) / 2; return c;
    }
    volume(g) { return { center: [g.w / 2, 0, g.h / 2], radius: Math.hypot(g.w, g.h) / 2 + 0.8 }; }
    project(x, y, z) { const m = this.engine.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * this.W, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * this.H]; }
    gameCamera(g, W, H, dt, o) {
      const v = Render.view(g, W, H), base = this.fit(g, W, H, v.top * 0.92, Math.min(66, H * 0.095)), live = g.players.filter(p => !p.dead && !p.falling), q = live.length ? live : g.players;
      const mid = [q.reduce((s, p) => s + p.x, 0) / q.length, 0.4, q.reduce((s, p) => s + p.y, 0) / q.length], m = this.mid || (this.mid = [...mid]), e = 1 - Math.exp(-dt * 1.6);
      for (let i = 0; i < 3; i++) m[i] += (mid[i] - m[i]) * e;
      let cam = base, k = 1; this.dof = null; this.hud = 1;
      if (this.held) {
        /* still shots with clean cuts: a low view while the count starts, the whole kitchen, a close one at the end */
        this.steady = true; this.shake = 0; this.soon = null; if (g.phase !== 'over') this.shot = null;
        if (this.cinematic && g.phase === 'ready' && g.countdown > 1.9) { this.steady = false; this.hud = 0; this.soon = this.pose(base); return this.pose(this.shot = this.opening(g, this.first || (this.first = [...mid]))); }
        this.first = null;
        if (this.cinematic && g.phase === 'over' && (this.overT += dt) > 0.9) { this.steady = false; this.hud = 0; return this.pose(this.shot || (this.shot = { at: [mid[0], 0.45, mid[2]], pitch: 0.36, yaw: 0.35, d: 6.4, fov: 0.55, sx: 0, sy: 0.1 })); }
        if (g.phase === 'over') this.hud = o.results ? 0 : 1;
        return this.pose(base);
      }
      if (this.cinematic) {
        const lean = 0.045; cam = { ...base, at: [base.at[0] + (m[0] - base.at[0]) * lean, base.at[1], base.at[2] + (m[2] - base.at[2]) * lean], yaw: Math.sin(this.time * 0.17) * 0.012 + (m[0] - base.at[0]) * -0.0022, d: base.d * 1.012 };
        if (g.phase === 'ready') { /* sweep in, and be still before the count reaches one */
          k = smooth((3 - g.countdown) / 1.9); const from = this.opening(g, m);
          cam = this.blend(from, cam, k); if (k < 0.98) this.dof = [Math.max(3, cam.d), lerp(0.8, 6, k), 2.4 * (1 - k)]; this.hud = smooth((k - 0.7) / 0.3);
        } else if (g.phase === 'over') {
          this.overT += dt; k = smooth((this.overT - 0.9) / 2.4);
          const to = { at: [m[0], 0.45, m[2]], pitch: 0.36, yaw: this.overT * 0.16, d: 6.4, fov: 0.55, sx: 0, sy: o.results ? 0.1 : 0 };
          cam = this.blend(cam, to, k); if (k > 0.02) this.dof = [cam.d, 1.2, 2.2 * k]; this.hud = 1 - k; k = 1 - k;
        }
      } else if (g.phase === 'over') this.hud = o.results ? 0 : 1;
      this.steady = k > 0.985 || !this.cinematic;
      this.shake = Math.max(0, this.shake - dt); const p = this.pose(cam), s = this.shake * 0.35; p.eye[0] += Math.sin(this.time * 71) * s; p.eye[1] += Math.cos(this.time * 63) * s; return p;
    }
    opening(g, m) { return { at: [m[0], 0.75, m[2]], pitch: 0.17, yaw: (g.level.stage.length % 2 ? 1 : -1) * 0.85, d: 8, fov: 0.72, sx: 0, sy: -0.3 }; }
    blend(a, b, k) { const o = {}; for (const q of ['pitch', 'yaw', 'fov', 'sx', 'sy']) o[q] = lerp(a[q] || 0, b[q] || 0, k); o.d = Math.exp(lerp(Math.log(a.d), Math.log(b.d), k)); o.at = a.at.map((v, i) => lerp(v, b.at[i], k)); return o; }

    /* ---------- particles: little solid shapes that shrink away ---------- */
    burst(x, y, z, n, cols, o = {}) { for (let i = 0; i < n && this.bits.length < 160; i++) { const a = Math.random() * TAU, v = (o.v || 1.4) * (0.4 + Math.random()); this.bits.push({ id: this.bitId++, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up === undefined ? 1.6 : o.up) * (0.5 + Math.random()), g: o.g === undefined ? 4 : o.g, r: (o.r || 0.07) * (0.6 + Math.random() * 0.7), t: 0, life: (o.life || 0.7) * (0.7 + Math.random() * 0.6), mat: o.glow ? M.glow(cols[i % cols.length], o.glow) : M.paint(cols[i % cols.length], { rough: 0.5, coat: 0.6, soft: 0.5 }), shape: o.shape || 'dot', a }); } }
    event(e, g) {
      const x = e.x, z = e.y, up = CH + 0.15, st = { shape: 'star', glow: 1.7 };
      switch (e.type) {
        case 'chop': case 'roll': this.burst(x, up, z, 3, [{ dough: '#fbe6bd', pastry: '#ffe59a', tomato: '#ff6a55', apple: '#cfe88a', choc: '#83492c', berry: '#ff6a8c' }[e.food] || '#ffffff'], { v: 1.3, up: 2.2, g: 9, r: 0.045 }); break;
        case 'chopped': case 'ding': this.burst(x, up + 0.2, z, 7, ['#ffe27a', '#fff6cf'], { ...st, r: 0.08 }); break;
        case 'wash': this.burst(x - 0.2, up, z, 2, ['#ffffff', '#bdf0ff'], { up: 1.6, r: 0.06 }); break;
        case 'washed': this.burst(x + 0.25, up, z, 5, ['#ffffff'], st); break;
        case 'dash': this.burst(x, 0.08, z, 7, ['#ffffff'], { v: 0.8, up: 0.7, g: 1, r: 0.1, life: 0.45 }); break;
        case 'rustle': this.burst(x, 0.5, z, 7, RUSTLE[e.kind === 'tree' ? 'tree ' + e.land : e.kind] || ['#ffe9c0', '#ffffff'], { v: 1.5, up: 2.2, g: 5, r: 0.11, life: 0.7 }); break;
        case 'afloat': this.burst(x, D.level(x, z).y + 0.45, z, 16, ['#ffffff', '#d2f4ff'], { v: 2, up: 3.2, g: 8, r: 0.13, life: 0.7 }); break;
        case 'ashore': this.burst(x, 0.2, z, 8, ['#ffffff', '#d2f4ff'], { v: 1.4, up: 1.8, g: 7, r: 0.09, life: 0.5 }); break;
        case 'bump': this.burst(x, 0.7, z, 6, ['#ffe27a'], { ...st, v: 2 }); break;
        case 'catch': this.burst(x, 1, z, 7, ['#ffe27a'], { ...st, v: 1.8 }); break;
        case 'land': this.burst(x, 0.1, z, 5, ['#ffffff'], { v: 0.8, up: 0.8 }); break;
        case 'splash': this.burst(x, -0.2, z, 12, ['#c6f3ff', '#ffffff'], { up: 3.4, g: 8, r: 0.08 }); break;
        case 'fall': this.burst(x, 0, z, 9, ['#ffffff', '#d9e7ff'], { r: 0.12, up: 1 }); break;
        case 'respawn': case 'plate': this.burst(x, 0.6, z, 9, ['#ffe27a', '#ff9dbb', '#8fc1ff'], st); break;
        case 'portal': this.burst(x, 0.2, z, 14, ['#c98bff', '#7cf0dc'], { glow: 2.4, v: 1.8, up: 2.6, g: 2 }); break;
        case 'ember': this.shake = 0.22; break;
        case 'fire': if (e.lava) this.burst(x, up, z, 22, ['#ff6a1a', '#ffc548', '#ff3a12'], { glow: 3.2, v: 2.4, up: 4, g: 9, r: 0.13, life: 0.9 }); this.shake = 0.3; this.burst(x, up, z, 14, ['#ff6a2a', '#ffc13a'], { glow: 4, up: 3, r: 0.08 }); break;
        case 'fireout': this.burst(x, up, z, 10, ['#ffffff', '#dcdcf0'], { r: 0.15, up: 1.4, g: 0.5, life: 0.9 }); break;
        case 'trash': this.burst(x, up, z, 5, ['#8d7bb5'], { up: 1.8 }); break;
        case 'heart': this.burst(x, 1, z, 5, ['#ff5c86', '#ff9dbb'], { shape: 'heart', up: 1.6, g: -0.4, r: 0.1, life: 1.1, v: 0.6 }); break;
        case 'bigheart': this.burst(x, 0.9, z, 26, ['#ff3f74', '#ff85a8', '#ffc4d6'], { shape: 'heart', up: 2.6, g: 0.4, r: 0.17, v: 1.5, life: 1.6, glow: 0.9 }); break;
        case 'served': this.people.forEach(p => { p.cheer = 1.2; }); this.burst(x, up, z, 24, ['#ffe27a', '#ff9dbb', '#9ff08a', '#8fc1ff'], { ...st, v: 2.4, up: 3.6, r: 0.11, life: 1 }); break;
        case 'expired': this.shake = 0.15; break;
      }
    }

    /* ---------- the moving part of the scene ---------- */
    /* remember positions before each rules step, so drawing can glide between steps */
    snapshot(g) { for (const o of [...g.players, ...g.flying, ...g.platforms, ...g.floor]) this.last.set(o, [o.x, o.y, o.z || 0]); }
    ease(o, k) { const l = this.last.get(o); return !l || Math.hypot(o.x - l[0], o.y - l[1]) > 0.8 ? [o.x, o.y, o.z || 0] : [lerp(l[0], o.x, k), lerp(l[1], o.y, k), lerp(l[2], o.z || 0, k)]; }
    put(b, it, x, y, z, ry = 0, s = 1) { b.object('i' + this.id(it) + M.itemState(it)); b.push(x, y, z, 0, ry, 0, s); M.item(b, it, this.time); b.pop(); }
    lamps(g) { return M.lanterns(g).map(([x, z]) => [x, 1.5, z, 7, ...MOODS[g.level.stage].lamp]); }
    chops(g) { return [...g.menuParts].some(p => p.endsWith(':chop')); }
    rolls(g) { return g.bakeOf('dough', true) || g.bakeOf('pastry', true); }
    furnish(g, b, lights) {
      const t = this.time;
      /* lava on its way: a ring closes on the counter it will hit, and the blob comes over in a high arc from the volcano */
      g.embers.forEach((e, i) => {
        const u = Math.min(1, e.t / root.MSC.Rules.EMBER_FLY), x = e.x + 0.5, z = e.y + 0.5, c = this.static && this.static.place && this.static.place.L.crater, [cx, cy, cz] = c ? c[0] : [x + 3, 3, z - 9], q = Math.max(0, (u - 0.3) / 0.7), at = k => [lerp(cx, x, k), lerp(cy, CH, k) + Math.sin(k * Math.PI) * 5.5, lerp(cz, z, k)], r = 0.95 - u * 0.5, hot = M.glow('#ff2f12', 2.4 + Math.sin(t * 18) * 1.4);
        b.object('ember' + i); b.add('ring', hot, x, CH + 0.09, z, r, 0.55, r).add('ring', M.glow('#ffd35c', 2.6), x, CH + 0.1, z, 0.3, 0.4, 0.3);
        if (q > 0) { b.object('blob' + i); const p = at(q); b.add('ball', M.glow('#ff7a1f', 2.4), ...p, 0.24, 0.26, 0.24).add('ball', M.glow('#ffd35c', 3), p[0], p[1] + 0.06, p[2], 0.16, 0.2, 0.17); for (let k = 1; k < 7; k++) { const s = at(Math.max(0, q - k * 0.022)); b.add('ball', M.glow(k % 2 ? '#ffb02e' : '#ff5a1c', 2.2), s[0] + Math.sin(k * 5 + t * 9) * 0.04, s[1], s[2], 0.2 - k * 0.026); } lights.push([...p, 5, 9, 3.6, 0.9]); }
      });
      for (const s of g.tiles) {
        if (!g.solid(s) && s.type !== 'portal') continue;
        const x = s.x + 0.5, z = s.y + 0.5; b.object('t' + s.x + ',' + s.y);
        if (s.type === 'board' && !s.item) { /* the tools this menu needs: a big knife lying flat, a rolling pin */
          const pin = this.rolls(g), cut = !pin || this.chops(g); if (cut) b.push(x + (pin ? 0.18 : 0.02), CH + 0.07, z - 0.02, 0, 0.5 - (pin ? 0.35 : 0), Math.PI / 2, pin ? 1.25 : 1.45).push(0, 0, -0.17).call(M.knife).pop().pop(); if (pin) b.push(x - (cut ? 0.18 : 0), CH + 0.11, z, 0, cut ? 1.4 : 0.35, 0, 1.1).call(M.pin).pop();
        }
        if (s.type === 'mixer') { const on = s.item && s.item.hot && s.item.state === 'cooking', a = on ? t * 14 : 0.4; b.push(x + (on ? Math.sin(t * 5) * 0.05 : 0), CH + 0.24, z + (on ? Math.cos(t * 5) * 0.05 : 0), 0, a).add('post', M.metal('#dfe6f5'), 0, 0.1, 0, 0.022, 0.13, 0.022); for (let i = 0; i < 2; i++) b.add('ring', M.metal('#eef3ff'), 0, 0.02, 0, 0.085, 0.1, 0.11, Math.PI / 2, 0, i * Math.PI / 2); b.pop(); }
        if (s.type === 'oven') { const hot = s.item && s.item.hot; for (let i = 0; i < 3; i++) b.add('pill', hot ? M.glow('#ff5a1e', 5) : M.metal('#8a8294'), x, CH + 0.13 + i * 0.11, z - 0.385, 0.03, 0.34, 0.03, 0, 0, Math.PI / 2); b.add(M.box(0.84, 0.44, 0.02, 0.006), hot ? M.glow('#ff8a3a', 1.7 + Math.sin(t * 9 + x) * 0.2) : M.paint('#5a3a44', { rough: 0.8 }), x, CH + 0.23, z - 0.42); if (hot) { lights.push([x, CH + 0.25, z, 1.8, 2.2, 0.85, 0.22]); for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i / 3) % 1, r = Math.sin(q * Math.PI) * 0.09; b.add('dot', M.paint('#fff4e6', { rough: 1, soft: 1 }), x + 0.28 + Math.sin(q * 4 + i) * 0.05, CH + 0.66 + q * 0.5, z - 0.4, r); } } }
        if (s.type === 'sink') {
          const bx = x - 0.15, bz = z + 0.065, busy = s.dirty > 0 && g.players.some(p => p.work && p.work.x === s.x && p.work.y === s.y);
          if (s.dirty > 0) { /* water, foam and the plates still to wash; without them the basin is dry */
            b.add(M.box(0.55, 0.02, 0.69, 0.004), M.paint('#58c4f0', { rough: 0.08, coat: 1, kind: 'water' }), bx, CH - 0.14, bz);
            for (let i = 0; i < Math.min(4, s.dirty); i++) b.push(bx + (i % 2) * 0.03 - 0.01, CH - 0.15 + i * 0.05, bz + 0.01, 0.16 - (i % 2) * 0.22, i, 0.1, 0.62).call(M.plate, null, true).pop();
            for (let i = 0; i < 13; i++) { const a = i * 2.4, e = 0.86 + (i % 3) * 0.07; b.add('dot', M.paint('#ffffff', { rough: 0.2, coat: 1, soft: 0.8 }), bx + Math.max(-0.21, Math.min(0.21, Math.sin(a) * 0.3 * e)), CH - 0.12 + Math.sin(t * 2 + i) * 0.006, bz + Math.max(-0.28, Math.min(0.28, Math.cos(a) * 0.36 * e)), (0.045 + (i % 4) * 0.012) * (busy ? 1.15 + Math.sin(t * 9 + i) * 0.12 : 1)); }
          }
          if (busy) b.add('post', M.paint('#9fe2ff', { rough: 0.08, coat: 1 }), bx, CH - 0.14, z - 0.08, 0.02 + Math.sin(t * 30) * 0.002, 0.45, 0.02);
          for (let i = 0; i < Math.min(5, s.clean); i++) b.push(x + 0.31, CH + 0.045 + i * 0.045, z + 0.05, 0, 0, 0, 0.6).call(M.plate, []).pop();
        }
        if (s.type === 'return') { for (let i = 0; i < Math.min(5, s.dirty); i++) b.push(x + (i % 2) * 0.02, CH - 0.085 + i * 0.055, z, 0, i).call(M.plate, null, true).pop(); for (let i = 0; i < Math.min(5, s.clean); i++) b.push(x, CH - 0.085 + i * 0.055, z).call(M.plate, []).pop(); }
        if (s.type === 'portal') { lights.push([x, 0.5, z, 2.2, 1.6, 0.7, 2.8]); for (let i = 0; i < 3; i++) b.add('ring', M.glow(['#7a3cff', '#a868ff', '#e0b8ff'][i], 1.6 + i), x, 0.02 + i * 0.012, z, 0.43 - i * 0.13, 0.3, 0.43 - i * 0.13); b.add('disc', M.glow('#5a22c8', 0.8), x, 0, z, 0.42, 0.015, 0.42); for (let i = 0; i < 5; i++) { const a = t * 2 + i / 5 * TAU, h = (t * 0.6 + i * 0.2) % 1; b.add('star', M.glow('#fff0b0', 2.5), x + Math.cos(a) * 0.36, 0.05 + h * 0.6, z + Math.sin(a) * 0.36, 0.05 * Math.sin(h * Math.PI), undefined, undefined, 0, a); } }
        if (s.type === 'belt' || s.type === 'hatch') { /* one plain white belt; pale arrows ride on it, and grow and shrink where it begins and ends */
          const ph = t * root.MSC.Rules.BELT_SPEED / 0.5, serve = s.type === 'hatch', L = serve ? 1 + root.MSC.Rules.BELT_OUT : 1, from = g.tile(s.x - s.dir[0], s.y - s.dir[1]), to = g.tile(s.x + s.dir[0], s.y + s.dir[1]), joins = n => !serve && n && n.type === 'belt' && n.dir[0] === s.dir[0] && n.dir[1] === s.dir[1], a = joins(from), z1 = joins(to);
          b.object('b' + s.x + ',' + s.y + ',' + Math.floor(ph)); b.push(x, 0, z, 0, Math.atan2(-s.dir[1], s.dir[0])); for (let i = 0; i < L * 2; i++) { const q = (i + ph % 1) * 0.5, k = Math.max(0.01, Math.min(1, a ? 1 : q / 0.2, z1 ? 1 : (L - q) / 0.2)); b.add('arrow', M.paint('#cfcdda', { rough: 0.6 }), q - 0.5, CH - 0.011, 0, 0.11 * k, 0.012, 0.17 * k); } b.pop(); b.object('t' + s.x + ',' + s.y);
        }
        if (s.item) { let ox = 0, oz = 0; if (s.type === 'belt') { ox = s.dir[0] * s.beltT; oz = s.dir[1] * s.beltT; } const it = s.item, h = CH + (s.type === 'board' ? 0.05 : s.type === 'mixer' ? 0.045 : s.type === 'oven' ? 0.035 : 0), w = it.hot && it.danger > 0 ? Math.sin(t * 40) * 0.05 * it.danger : 0; this.put(b, it, x + ox, h, z + oz, w, it.kind === 'ing' ? 1.2 : 1.12); }
        if (s.fire > 0) { b.object('f' + s.x + ',' + s.y); b.push(x, CH + (s.item && s.item.contents ? 0.12 : 0), z).call(M.flame, t, 0.75 + s.fire * 0.6, s.x + s.y).pop(); lights.push([x, CH + 0.7, z, 3.4, 5.5 + Math.sin(t * 17 + x) * 1.2, 1.9, 0.4]); }
      }
      g.platforms.forEach((p, i) => { const q = this.ease(p, this.k === undefined ? 1 : this.k); b.object('p' + i); M.platform(b, { ...p, x: q[0], y: q[1] }, g.level.theme.voidKind, t); });
    }
    actors(g, b, dt, o) {
      const t = this.time;
      g.players.forEach((p, i) => {
        const me = this.people[i]; if (p.dead > 0) { me.gone = true; return; }
        const over = g.phase === 'over', party = over && g.stars() > 0, q = this.ease(p, this.k), want = party ? 0 : Math.atan2(p.fx, p.fy); me.dance = party ? (me.dance || 0) + dt : 0; if (me.yaw === undefined || me.gone) me.yaw = want;
        let d = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; me.yaw += d * (1 - Math.exp(-dt * 18)); if (p.moving) me.walk = (me.walk || 0) + dt * 13; me.cheer = Math.max(0, (me.cheer || 0) - dt);
        const jump = Math.hypot(q[0] - (me.x || 0), q[1] - (me.y || 0)) > 1.2; me.x = q[0]; me.y = q[1];
        const f = p.falling > 0 ? 1 - p.falling / 0.6 : 0, yaw = me.yaw, s = M.BIG * (1 - f * 0.45), dash = p.dashT > 0 ? 1.12 : 1;
        const id = o.chefs[i], move = f || p.dead ? null : party ? Art.dance(id, me.dance, i) : p.held ? null : Art.hooray(me.cheer); if (party && move) move.x *= 0.6; /* the counters are close */
        if (party && dt && !f) this.party(id, q, me.dance, dt, i, g.stars());
        b.object('c' + i, jump || me.gone); me.gone = false;
        b.push(q[0], -f * f * 3.4, q[1], f * 2, yaw + f * 5, 0, s, s / dash, s * dash);
        M.chef(b, id, { move, walk: me.walk || 0, moving: p.moving && !party, carry: !!p.held && !party, work: p.work ? (g.workable(p.work) || 'chop') : '', t: t + i * 1.3, scarf: TEAM[i], cheer: me.cheer > 0 || p.heart > 0 || party }); b.pop();
        if (!f) b.object('r' + i, jump), b.add('ring', M.glow(TEAM[i], 0.95), q[0], 0.012, q[1], 0.44, 0.16, 0.44);
        if (p.held && !party) { const it = p.held; b.object('h' + this.id(it) + M.itemState(it), jump); const hop = p.moving ? Math.abs(Math.sin(me.walk)) * 0.055 : 0; b.push(q[0] + Math.sin(me.yaw) * 0.08, M.HOLD[id] + hop, q[1] + Math.cos(me.yaw) * 0.08, 0, me.yaw).call(M.item, it, t).pop(); }
        if (p.spraying && dt) for (let k = 0; k < 3; k++) { const a = Math.atan2(p.fx, p.fy) + (Math.random() - 0.5) * 0.6; if (this.bits.length < 200) this.bits.push({ id: this.bitId++, x: p.x + p.fx * 0.35, y: 0.95, z: p.y + p.fy * 0.35, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, vy: -0.4, g: 0.6, r: 0.11 + Math.random() * 0.05, t: 0, life: 0.5, mat: M.paint('#ffffff', { rough: 1, soft: 1 }), shape: 'dot', a, grow: true }); }
      });
      for (const f of g.floor) { const q = this.ease(f, this.k); this.put(b, f.item, q[0], this.water ? 0 : 0.005, q[1], f.x * 5, 1.05); }
      for (const f of g.flying) { const q = this.ease(f, this.k); b.object('i' + this.id(f.item) + M.itemState(f.item)); b.push(q[0], q[2] + 0.35, q[1], f.d * 2.2, 0, f.d * 1.1, 1.15).push(0, -0.15, 0).call(M.item, f.item, t).pop().pop(); }
      /* served dishes ride the belt and go through the gate */
      for (const d of g.leaving) { const q = Math.min(1, (d.len - d.gone) / 0.3); b.object('l' + this.id(d)); b.push(d.x + d.dir[0] * d.gone, CH, d.y + d.dir[1] * d.gone, 0, 0, 0, 0.35 + 0.8 * Math.max(0, q)).call(M.plate, d.parts).pop(); }
      for (const s of g.tiles) if (s.item && s.item.state === 'burnt' && Math.random() < dt * 9) this.burst(s.x + 0.5, CH + 0.35, s.y + 0.5, 1, ['#4a3d4a'], { v: 0.15, up: 0.9, g: -0.5, r: 0.13, life: 1.2 });
        else if (s.item && s.item.hot && s.item.danger > 0 && Math.random() < dt * (3 + s.item.danger * 9)) this.burst(s.x + 0.5, CH + 0.4, s.y + 0.5, 1, [s.item.danger > 0.6 ? '#6b5d6b' : '#b9afb9'], { v: 0.15, up: 0.8, g: -0.5, r: 0.07 + s.item.danger * 0.05, life: 1 });
      this.sparkle(b, dt);
    }
    /* confetti over a dancing chef, and what flies off their own move. sec: how long they have danced */
    party(id, q, sec, dt, i, stars) {
      if (Math.random() < dt * (5 + stars * 4)) this.burst(q[0] + (Math.random() - 0.5) * 2.4, 2.5, q[1] + (Math.random() - 0.5) * 1.4, 3, [CONFETTI[Math.floor(Math.random() * 4)]], { shape: Math.random() < 0.4 ? 'star' : 'dot', up: 0.3, g: 1.7, v: 0.7, r: 0.065, life: 1.7 });
      const beat = Art.MOVE_TIME + 0.7, k = (((sec - 0.3 - i * 0.6) % beat) + beat) % beat / Art.MOVE_TIME, was = k - dt / Art.MOVE_TIME;
      if (sec > 0.3 + i * 0.6) for (const [at, up, n, cols, how] of SPARKS[id]) if (was < at && k >= at) this.burst(q[0], up, q[1] + 0.1, n, cols, how);
    }
    sparkle(b, dt) {
      this.bits = this.bits.filter(q => (q.t += dt) < q.life);
      for (const q of this.bits) { q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const d = Math.exp(-dt * 2); q.vx *= d; q.vz *= d; const u = q.t / q.life, s = q.r * (q.grow ? 0.6 + u * 1.3 : 1) * Math.min(1, (1 - u) * 2.2); b.object('q' + q.id); b.add(q.shape, q.mat, q.x, q.y, q.z, s, s, s, 0.5, q.a + q.t * 3, 0); }
    }

    load(key, build) {
      if (this.key === key) return; this.key = key;
      if (this.static) for (const l of [...this.static.near, ...this.static.far]) this.engine.thaw(l);
      this.static = build(); this.cut = true;
    }
    /* one frame of a round */
    play(g, W, H, dpr, dt, o) {
      this.W = W; this.H = H; this.time += dt; this.k = o.k;
      this.load(g.level.id, () => { const a = new M.Parts(), f = new M.Parts(); M.kitchen(a, g); const place = V.build(f, g); Route.park(f, place); return { place, near: [this.engine.freeze(a)], far: [this.engine.freezeWide(f)] }; });
      if (this.round !== g) { this.round = g; this.bits = []; this.people = TEAM.map(() => ({})); this.mid = this.first = this.shot = null; this.overT = 0; this.shake = 0; this.cut = true; }
      const b = this.parts, lights = this.lamps(g), extra = []; b.clear(); this.furnish(g, b, extra); this.actors(g, b, dt, o); this.wild.clear(); V.life(this.wild, this.static.place, this.time); extra.sort((p, q) => q[3] - p[3]);
      this.engine.render({ w: W, h: H, dpr, near: this.static.near, far: this.static.far, wild: this.wild, scene: this.static.place.look, parts: b, cam: this.gameCamera(g, W, H, dt, o), mood: MOODS[g.level.stage], sky: this.sky(g.level.stage), ...this.volume(g), lights: [...lights, ...extra], fixed: lights.length, hold: this.held, soon: this.soon, time: this.time, dt, blur: this.blur, dof: this.blur ? this.dof : null, cut: this.cut, vignette: 0.28 });
      this.cut = false;
    }
    /* ---------- the night map: picking a kitchen by driving to it ---------- */
    /* looking down at the board from the front, at a slant, always the same way. It slides along with the bus and stops
       at the board's edges. `wide` pulls it back until the whole board fits, as when the map is first unfolded */
    board(d, x, z, W, H, dt, wide) {
      const { w, h } = D.BOARD, a = W / H, first = this.cinematic && !this.toured, c = this.tail || (this.tail = { x, z, k: first ? 1 : 0, hold: first ? 0.7 : 0 });
      this.toured = true; if (c.hold > 0) c.hold -= dt; else c.k += ((wide ? 1 : 0) - c.k) * (this.cinematic ? 1 - Math.exp(-dt * 3.2) : 1); if (c.k < 0.002) c.k = 0;
      const far = Math.max(33, 66 / a), all = Math.max(86, 181 / a), dist = far + (all - far) * c.k, vx = Math.sin(d.yaw) * d.v * 0.28, vz = Math.cos(d.yaw) * d.v * 0.28, e = 1 - Math.exp(-dt * 4);
      c.x += (x + vx - c.x) * (this.cut ? 1 : e); c.z += (z + vz - c.z) * (this.cut ? 1 : e);
      const half = dist * 0.283 * a, mx = Math.max(0, w + 4 - half), at = [Math.max(-mx, Math.min(mx, c.x * (1 - c.k))), 0, Math.max(-h + dist * 0.3, Math.min(h + 1 - dist * 0.27, c.z)) * (1 - c.k) + 2 * c.k];
      this.sight = Math.max(160, dist + 70); /* a narrow window pulls the camera far back: it must still see the far edge */
      return { eye: [at[0], dist * 0.768, at[2] + dist * 0.64], at, fov: 0.55, far: this.sight, d: dist };
    }
    /* What the bus drives through, and what stands between it and the camera, turns see-through. While it does, it is
       taken out of the frozen map and drawn on its own; its shadow stays in the map */
    fade(x, z, dt) {
      const e = this.engine, { things, ghosts, land } = this.map, t = this.time, snap = this.fresh; ghosts.clear(); this.fresh = false;
      const ready = e.farKey === land[0]; /* the map's shadows are drawn once, with everything in place */
      for (const g of things) {
        const dx = Math.abs(x - g.x), dz = g.z - z; if (g.k === 1 && (dx > 6 || Math.abs(dz) > 8)) continue;
        const in_ = g.soft && Math.hypot(dx, dz) < g.w + D.BUS + 0.15, hides = g.h > 1.2 && dz > 0 && dx < g.w + 0.6 && dz < (g.h - 0.2) * D.HIDE + 0.4, want = !ready ? 1 : in_ ? 0.3 : hides ? 0.42 : 1, was = g.k;
        g.k = !ready || snap ? want : g.k + (want - g.k) * (1 - Math.exp(-dt * 11)); if (Math.abs(g.k - want) < 0.01) g.k = want;
        if (in_ && dt && this.trip.v > 1) g.shake = 1; g.shake = (g.shake || 0) * Math.exp(-dt * 3.2);
        if ((was < 1) !== (g.k < 1)) { e.hide(land[0], g.bits, g.k < 1); if (g.prop) g.prop.ghost = g.k < 1; }
        if ((was < 0.65) !== (g.k < 0.65)) for (const [i, bits] of g.wet) e.hide(this.map.sheets[i].list, bits, g.k < 0.65); /* what is hardly there has no reflection */
        if (in_ && !g.in && g.kind && this.trip.v > 1.5) { const q = { type: 'rustle', kind: g.kind, land: g.land, x: g.x }; this.event({ ...q, y: g.z }, null); this.trip.events.push({ ...q, z: g.z }); } g.in = in_; /* the bus itself only knows PROPS */
        if (g.k === 1) continue;
        const from = new Map([...ghosts.batches].map(([n, b]) => [n, b.n])), a = this.cinematic ? g.shake * 0.12 : 0; ghosts.push(g.x, g.y, g.z, Math.sin(t * 17 + g.x) * a, g.yaw || 0, Math.cos(t * 14 + g.z) * a); g.draw(ghosts); if (g.prop && Route.MOVES[g.prop.kind]) Route.MOVES[g.prop.kind](ghosts, g.prop, t); ghosts.pop();
        for (const [n, b] of ghosts.batches) for (let i = from.get(n) || 0; i < b.n; i++) b.data[i * M.STRIDE + 12] = g.k;
      }
    }
    /* one frame of driving. o: chefs, k (how far between two steps), state(i): 0 locked, 1 new, 2 done, wide: show it all, party: seconds left to cheer after a good round */
    drive(d, W, H, dpr, dt, o) {
      this.W = W; this.H = H; this.time += dt; this.round = null; const t = this.time, b = this.parts, e = this.engine;
      if (!this.map) { /* kept, so coming back from a kitchen is quick */
        const f = new M.Parts(), g = Route.tint(), { things, sheets } = Route.build(f); this.map = { things, sheets: sheets.map(({ b, ...s }) => ({ ...s, list: e.freezeWide(b, 12) })), ghosts: new M.Parts(), land: [e.freezeWide(f, 12)], ground: { t: e.paper(g.data, g.w, g.h), shore: e.paper(g.shore, g.w, g.h), at: g.at }, skies: Route.skies().map(s => ({ ball: s.ball, air: s.air, list: e.freezeWide(s.parts, 99) })) };
        const w = new M.Parts(); Route.life(w, 1, 0, 0, 0); for (const n of w.batches.keys()) M.mesh(n + '~'); /* model the animals now, not when a land first comes into view */
      }
      if (this.trip !== d) { this.trip = d; this.mode = ''; this.tail = null; this.tone = null; this.bits = []; this.cut = true; this.fresh = true; this.lie = null; this.spin = 0; this.lean = 0; }
      const x = lerp(d.px, d.x, o.k), z = lerp(d.pz, d.z, o.k), yaw = lerp(d.pyaw, d.yaw, o.k), fx = Math.sin(yaw), fz = Math.cos(yaw), dash = d.dashT > 0 ? 1 : 0, near = d.stop;
      /* The bus lies on what is under its nose, middle and tail. That changes all at once where planks meet water, so it is
         eased, quickly on land and softer on water. It rocks a little when it floats */
      const on = D.level(x, z), mid = on.y, probe = (u, v) => on.planks ? mid : D.level(x + u, z + v).y /* a plank bears the whole bus, also at its edge */, [ahead, tail] = [1.1, -1.1].map(k => probe(fx * k, fz * k)), [left, right] = [0.7, -0.7].map(k => probe(fz * k, -fx * k)), lie = [Math.max(mid, (ahead + tail) / 2), Math.max(-0.5, Math.min(0.5, Math.atan2(ahead - tail, 2.2))), Math.max(-0.35, Math.min(0.35, Math.atan2(left - right, 1.4)))];
      if (!this.lie || this.cut) this.lie = lie; const soft = 1 - Math.exp(-dt * (d.float > 0 || Math.abs(lie[0] - this.lie[0]) > 0.2 ? 13 : 45)); this.lie = this.lie.map((v, i) => v + (lie[i] - v) * soft);
      const sea = smooth(d.float), y = this.lie[0] + sea * Math.sin(t * 2.1) * 0.035, nose = this.lie[1] + sea * (Math.sin(t * 1.7) * 0.035 + Math.min(1, d.v / 8.5) * 0.06), roll = this.lie[2] + sea * Math.sin(t * 1.3 + 1) * 0.05;
      for (const q of d.events) this.event({ ...q, y: q.z }, null);
      this.spin += d.v * dt / 0.28; this.lean += ((dash ? 0.05 : 0) - this.lean) * (1 - Math.exp(-dt * 9));
      const cam = this.board(d, x, z, W, H, dt, o.wide), land = D.landAt(x, z);
      if (dash && dt) this.burst(x - fx * 1.5, y + 0.4, z - fz * 1.5, 2, ['#ffe27a', '#ff9dbb', '#8fc1ff'], { shape: 'star', glow: 1.8, r: 0.16, up: 1.2, v: 0.9 });
      else if (sea > 0.5) { if (dt && d.v > 2 && Math.random() < dt * 26) { const q = Math.random() < 0.5 ? 1 : -1; this.burst(x - fx * 1.2 + fz * q * 0.9, y + 0.3, z - fz * 1.2 - fx * q * 0.9, 1, ['#ffffff', '#d2f4ff'], { r: 0.12, v: 0.7, up: 1.3, g: 5, life: 0.5 }); } }
      else if (dt && d.v > 3 && Math.random() < dt * 12) this.burst(x - fx * 1.4, y + 0.15, z - fz * 1.4, 1, [Route.GROUND[land][1]], { r: 0.14, v: 0.4, up: 0.7, g: 0.3, life: 0.5 }); /* dust in the colour of the land */
      const joy = o.party > 0 ? Math.min(1, o.party) : 0; if (joy && dt && Math.random() < dt * 14) this.burst(x + (Math.random() - 0.5) * 3, y + 3.6, z + (Math.random() - 0.5) * 3, 4, CONFETTI, { shape: Math.random() < 0.4 ? 'star' : 'dot', up: 0.6, g: 2.2, v: 1.4, r: 0.13, life: 1.6 });
      b.clear(); b.object('bus'); b.push(x, y + joy * Math.abs(Math.sin(t * 6)) * 0.4, z, 0, yaw).push(0, 0, 0, -nose, 0, roll + joy * Math.sin(t * 6) * 0.09, 1.2); Route.bus(b, { t, float: d.float, v: d.v, steer: d.steer, spin: this.spin, lean: this.lean, dash, stop: Math.abs(d.v) < 0.3, chefs: o.chefs, team: TEAM, cheer: joy > 0 || (near >= 0 && o.state(near) > 0) }); b.pop().pop(); this.sparkle(b, dt);
      this.fade(x, z, dt);
      this.wild.clear(); Route.signs(this.wild, t, o.state, near, o.stars, [x, z], Route.inView(cam.at[0], cam.at[2], this.tail.k > 0.02 ? 0 : cam.d, W / H)); Route.life(this.wild, t, cam.at[0], cam.at[2], this.tail.k > 0.02 ? 0 : cam.d, W / H, [x, z, yaw]);
      /* lamps cost time on every pixel: the bus, then the four closest, fading out before they are swapped */
      const lamps = D.LAMPS.map(l => ({ l, d: Math.hypot(l.x - x - fx * 2, l.z - z - fz * 2) })).sort((p, q) => p.d - q.d).slice(0, 5), last = lamps[4].d, lights = [[x + fx * 2.3, y + 0.9, z + fz * 2.3, 5.5, 5, 3.6, 1.9], ...lamps.slice(0, 4).map(({ l, d: q }) => { const k = smooth((last - q) / 4); return [l.x, 1.9, l.z, 6.5, 8 * k, 4 * k, 1.4 * k]; })];
      /* the light takes on some of the colour of the kitchen whose land this is */
      const m = MOODS.route, home = MOODS[D.SITES[D.region(x, z).a].id], want = [0, 1, 2].flatMap(i => [lerp(m.sunlight[i], home.sunlight[i] * 1.18, 0.5), lerp(m.ambient[i], home.ambient[i] * 1.5, 0.5)]); if (!this.tone) this.tone = want; const q = 1 - Math.exp(-dt * 1.6); this.tone = this.tone.map((v, i) => v + (want[i] - v) * q); const n = this.tone, mood = { ...m, sunlight: [n[0], n[2], n[4]], ambient: [n[1], n[3], n[5]] };
      e.render({ w: W, h: H, dpr, near: [], far: this.map.land, ground: this.map.ground, skies: this.map.skies, sheets: this.map.sheets.map(s => ({ ...s, bus: s.r ? Math.hypot(s.x - x, s.z - z) < s.r + 3 : (D.coast(x, z) < 1.6 || D.coast(x, z + 2) < 1.2) && !D.POOLS.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 3) })) /* never in the sea and a pool at once: the two pictures would mix */, wild: this.wild, ghosts: this.map.ghosts, scene: Route.LOOK, parts: b, cam, mood, sky: this.sky('route'), center: [x, y + 0.7, z], wake: [x, z, yaw, sea * (1 + Math.min(1, d.v / 8.5))], radius: 3.6, landAt: [0, 0, 0], reach: 47, lights, time: t, dt, roam: true, blur: false, dof: null, cut: this.cut, vignette: 0.25 });
      this.cut = false;
    }
    /* where something on the map is on the screen, or null when it is behind the camera or far away */
    spot(x, y, z) { const m = this.engine.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w > 2 && w < (this.sight || 160) - 30 ? [...this.project(x, y, z), w] : null; }

    /* title and menus: the four spirits on a little island in the clouds.
       spots: screen boxes that should hold a chef, for the chef picker */
    menu(W, H, dpr, dt, spots) {
      this.W = W; this.H = H; this.time += dt; this.round = null; const t = this.time, b = this.parts, mode = spots ? 'pick' : 'menu';
      this.load('title', () => { const a = new M.Parts(), f = new M.Parts(); M.island(a); const scene = V.title(f); return { scene, near: [this.engine.freeze(a)], far: [this.engine.freezeWide(f)] }; });
      if (mode !== this.mode) { this.mode = mode; this.cut = true; }
      b.clear(); const sway = this.cinematic && !this.held ? 1 : 0;
      let cam, center = [0, 0.4, 0], radius = 6.4, dof = null;
      if (spots) {
        const fov = 0.5, d = 9, eye = [0, 26, 9], at = [0, 25, 0]; cam = { eye, at, fov }; const v = E.look(eye, at), h = 2 * Math.tan(fov / 2) * d; let sx = 0;
        spots.forEach((r, i) => {
          const nx = (r.x + r.w / 2) / W - 0.5, ny = 0.5 - (r.y + r.h * 0.9) / H, vx = nx * h * W / H, vy = ny * h, s = r.h / H * h / 1.6, /* room for the hat under the player's name */ p = [0, 1, 2].map(k => v[k * 4] * (vx - v[12]) + v[k * 4 + 1] * (vy - v[13]) + v[k * 4 + 2] * (-d - v[14])); sx += p[0] / 2;
          b.object('s' + i + r.id); b.push(p[0], p[1], p[2], 0, Math.sin(t * 0.8 + i * 2) * 0.5, 0, s).add('disc', M.enamel(TEAM[i]), 0, -0.07, 0, 0.42, 0.07, 0.42).call(M.chef, r.id, { t: t + i, scarf: TEAM[i], cheer: (t + i * 2) % 5 > 4, move: Art.move(r.id, r.move) }).pop();
          const k = r.move / Art.MOVE_TIME, was = k - dt / Art.MOVE_TIME; for (const [at, up, n, cols, how] of SPARKS[r.id]) if (was < at && k >= at) this.burst(p[0], p[1] + up * s, p[2] + 0.1, n, cols, { ...how, r: how.r * s, v: (how.v || 1.2) * s, up: how.up * s, g: how.g * s });
          center = [0, p[1], p[2]]; radius = Math.max(radius, Math.abs(p[0]) + s);
        });
      } else {
        const a = Math.sin(t * 0.12) * 0.16 * sway, d = Math.max(9.6, 14.5 * Math.min(1.6, H / W * 1.72)); cam = { eye: [Math.sin(a) * d, 2.5 + Math.sin(t * 0.21) * 0.15 * sway, Math.cos(a) * d], at: [0, 1.75, 0], fov: 0.5 }; dof = [d - 1, 2.5, 0.5];
        /* all of them, the back row on stools; one after another they show their move */
        [['flan', -4.5, 0, 0.9, 0.4], ['pip', -3.2, 0, 1.45, 0.25], ['mochi', 3.2, 0, 1.45, -0.25], ['nimbus', 4.5, 0, 0.9, -0.4], ['cinna', -5, 0.95, -0.5, 0.4], ['bao', -4, 1, -0.35, 0.3], ['ginger', -3, 0.8, -0.2, 0.2], ['dottie', 3, 0.8, -0.2, -0.2], ['toasty', 4, 1, -0.35, -0.3], ['minty', 5, 0.95, -0.5, -0.4], ['miette', -2.05, 0, 1.75, 0.2]].forEach(([id, x, y, z, ry], i) => {
          b.object('m' + i); if (y) b.add('post', M.paint('#b87843', { rough: 0.7, layer: 'wood' }), x, -0.05, z, 0.36, y + 0.02, 0.36).add('disc', M.cloth(TEAM[i % 2]), x, y - 0.05, z, 0.42, 0.06, 0.42);
          b.push(x, y, z, 0, ry, 0, 1.25).call(M.chef, id, { t: t + i, scarf: TEAM[i % 2], move: Art.move(id, (t + 20 - i * 2) % 22) }).pop();
        });
        Object.keys(M.raw).forEach((f, i) => { const u = ((i * 0.1 + t * 0.008) % 1) * TAU; b.object('o' + i); b.push(Math.sin(u) * 6.4, 3 + Math.sin(t * 0.6 + i * 2) * 0.35 + (i % 3) * 0.55, Math.cos(u) * 4.2 - 3, Math.sin(t * 0.5 + i) * 0.3, t * 0.4 + i, 0, 1.25).call(M.raw[f]).pop(); });
      }
      this.sparkle(b, dt); this.wild.clear(); if (!spots) V.titleLife(this.wild, t);
      this.engine.render({ w: W, h: H, dpr, near: this.static.near, far: spots ? [] : this.static.far, wild: this.wild, scene: this.static.scene, parts: b, cam, mood: MOODS.title, sky: this.sky('title'), center, radius, lights: [[-5.2, 1.6, 0.5, 7, 9, 4.4, 1.5], [5.2, 1.6, 0.5, 7, 9, 4.4, 1.5]], time: t, dt, blur: this.blur, dof: this.blur ? dof : null, hold: this.held, cut: this.cut, vignette: 0.3 });
      this.cut = false;
    }
  }
  root.MSC.World = World;
})(window);
