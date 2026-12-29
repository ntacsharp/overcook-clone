/* Midnight Snack Club - the night map: a board with one land for each kitchen, the road through them, what stands
   where, and how the bus drives. No drawing here, so Node can test it. x right, z towards the viewer; a yaw of 0
   looks towards +z. The camera always looks from the front (+z) and above, so tall things may not stand just in
   front of the road */
(function (root) {
  'use strict';
  const { Data } = root.MSC, TAU = Math.PI * 2;
  const rnd = n => { const v = Math.sin(n * 91.17 + 4.3) * 43758.5453; return v - Math.floor(v); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), h = (a, b) => rnd(a * 1.713 + b * 57.31); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };

  /* ---------- the road: one closed loop ---------- */
  const BENDS = [[-3, 14.5], [-14, 15.5], [-22, 9], [-19.5, 0.5], [-22.5, -9], [-13, -15], [-2, -12], [9, -15.5], [20.5, -11.5], [19, -1.5], [22.5, 8], [11.5, 14]];
  const WIDE = 1.75, EDGE = { w: 33, h: 26, r: 13 }, BUS = 0.95, PAD = 2.3; /* half a road, the end of the map, how big the bus is, how big a stop is */
  const ROAD = (() => {
    const n = BENDS.length, raw = [], at = i => BENDS[(i + n) % n];
    for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const t = k / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; raw.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
    /* walk it again in even steps */
    const len = raw.map((p, i) => Math.hypot(raw[(i + 1) % raw.length][0] - p[0], raw[(i + 1) % raw.length][1] - p[1])), all = len.reduce((s, v) => s + v, 0), N = 240, out = [];
    let i = 0, gone = 0;
    for (let k = 0; k < N; k++) { const want = all * k / N; while (gone + len[i] < want) gone += len[i++]; const u = (want - gone) / len[i], p = raw[i], q = raw[(i + 1) % raw.length]; out.push({ x: p[0] + (q[0] - p[0]) * u, z: p[1] + (q[1] - p[1]) * u }); }
    out.forEach((p, k) => { const a = out[(k + N - 1) % N], b = out[(k + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); p.dx = (b.x - a.x) / l; p.dz = (b.z - a.z) / l; });
    out.length_ = all; return out;
  })();
  const nearest = (x, z) => { let best = 1e9, at = 0; for (let i = 0; i < ROAD.length; i++) { const d = (ROAD[i].x - x) ** 2 + (ROAD[i].z - z) ** 2; if (d < best) { best = d; at = i; } } return { d: Math.sqrt(best), i: at }; };

  /* ---------- the stops: one for each kitchen, in order, on the outside of the loop ---------- */
  const HIDE = 0.84; /* the camera looks down at such a slant that something one unit tall covers this much behind it */
  /* how far inside the part you can drive on; negative is outside. The board itself is a little bigger: BOARD */
  const inside = (x, z) => { const qx = Math.abs(x) - EDGE.w + EDGE.r, qz = Math.abs(z) - EDGE.h + EDGE.r; return EDGE.r - Math.hypot(Math.max(0, qx), Math.max(0, qz)) - Math.min(0, Math.max(qx, qz)); };
  const BOARD = { w: 36, h: 30 };
  const STOPS = Data.LEVELS.map((l, i) => {
    const at = Math.round((i + 0.5) * ROAD.length / Data.LEVELS.length) % ROAD.length, p = ROAD[at];
    let nx = -p.dz, nz = p.dx; if (nx * p.x + nz * p.z < 0) { nx = -nx; nz = -nz; }
    return { id: l.id, at, x: p.x + nx * 3.5, z: p.z + nz * 3.5, nx, nz };
  });
  /* its landmark stands behind it or beside it, never between it and the camera */
  for (const s of STOPS) {
    let best = null; for (let k = -10; k <= 10; k++) {
      const a = Math.atan2(s.nx, s.nz) + k * 0.16, x = s.x + Math.sin(a) * 4.9, z = s.z + Math.cos(a) * 4.9, room = nearest(x, z).d - WIDE - 2.6, over = z - s.z > 0.6 ? Math.max(0, 4.2 - Math.abs(x - s.x)) : 0;
      if (room < 0.15 || Math.abs(x) > EDGE.w - 1 || Math.abs(z) > EDGE.h - 1) continue; const cost = Math.abs(k) * 0.12 + over * 3; if (!best || cost < best.cost) best = { cost, x, z, r: 2.5 };
    }
    s.mark = { x: best.x, z: best.z, r: best.r };
  }

  /* ---------- the lands: each point belongs to the closest stop, with a wavy border ---------- */
  const LANDS = { treehouse: 'forest', pumpkin: 'farm', pond: 'pond', attic: 'toys', clouds: 'clouds', hollow: 'mushrooms', rink: 'snow', comet: 'rooftops' };
  const SITES = STOPS.map(s => ({ x: s.x + s.nx * 0.6, z: s.z + s.nz * 0.6, land: LANDS[s.id] }));
  /* a: which land, b: the next closest, k: 0 on the border between them, 1 well inside */
  function region(x, z) {
    const u = x + 1.5 * Math.sin(z * 0.41 + 1) + 0.6 * Math.sin(z * 1.15 + x * 0.3), v = z + 1.5 * Math.sin(x * 0.37 + 2) + 0.6 * Math.sin(x * 1.05 - z * 0.4); let a = 0, b = 0, da = 1e9, db = 1e9;
    for (let i = 0; i < SITES.length; i++) { const d = Math.hypot(SITES[i].x - u, SITES[i].z - v); if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } }
    return { a, b, k: smooth((db - da) / 1.4) };
  }
  const landAt = (x, z) => SITES[region(x, z).a].land;

  /* ---------- lamps, then what stands about in each land ---------- */
  const POOL = { x: 1.5, z: 1, r: 5.2 }, POOLS = [{ ...POOL, land: 'middle' }];
  const LAMPS = []; for (let i = 0; i < 16; i++) { const p = ROAD[Math.round((i + 0.5) * ROAD.length / 16)] /* beside the stops, never right at them */, s = -p.dz * p.x + p.dx * p.z < 0 ? 1 : -1, x = p.x - p.dz * s * (WIDE + 0.75), z = p.z + p.dx * s * (WIDE + 0.75); LAMPS.push({ x, z, r: 0.16 }); }
  /* name, half width, height, smallest and biggest size. The first list stands there once, the second is spread about */
  const ONCE = { forest: [['owl', 0.5, 1.9, 1, 1]], farm: [['windmill', 1.2, 4.4, 1, 1], ['corn', 1.6, 1.5, 1, 1]], pond: [['pool', 2.5, 0, 1, 1], ['pool', 1.8, 0, 1, 1]], toys: [['train', 2.2, 0.9, 1, 1]], clouds: [['balloon', 0.6, 2.6, 1, 1]], mushrooms: [['pool', 1.8, 0, 1, 1]], snow: [['igloo', 1.5, 1.3, 1, 1], ['snowman', 0.55, 1.5, 1, 1]], rooftops: [['house', 1.6, 2.9, 1, 1], ['house', 1.6, 2.9, 1, 1]] };
  const MANY = {
    forest: [['tree', 0.36, 2.9, 1, 1.5], ['tree', 0.36, 2.9, 1, 1.5], ['fir', 0.36, 2.7, 1, 1.5], ['rock', 0.8, 0.8, 0.5, 0.9]], farm: [['tree', 0.36, 2.9, 0.9, 1.3], ['pumpkin', 0.36, 0.55, 1.4, 2.6], ['hay', 0.75, 1, 0.8, 1.1], ['pumpkin', 0.36, 0.55, 1.4, 2.6]],
    pond: [['tree', 0.36, 2.9, 0.9, 1.3], ['reeds', 0.5, 1.6, 0.9, 1.2], ['rock', 0.8, 0.8, 0.4, 0.8]], toys: [['block', 0.75, 1.2, 0.8, 1.2], ['rings', 0.8, 1, 0.9, 1.2], ['ball', 0.62, 1.2, 0.8, 1.3], ['crayon', 0.8, 0.3, 0.9, 1.2]],
    clouds: [['puff', 0.9, 1, 0.8, 1.3], ['tree', 0.36, 2.9, 0.9, 1.2], ['puff', 0.9, 1, 0.7, 1.1]], mushrooms: [['toadstool', 0.35, 1.7, 0.8, 1.7], ['toadstool', 0.35, 1.7, 0.8, 1.5], ['crystal', 0.5, 0.9, 0.9, 1.4], ['rock', 0.8, 0.8, 0.4, 0.8]],
    snow: [['fir', 0.36, 2.7, 1, 1.5], ['fir', 0.36, 2.7, 0.8, 1.3], ['rock', 0.8, 0.8, 0.4, 0.9]], rooftops: [['house', 1.6, 2.5, 0.8, 1], ['planter', 0.6, 0.7, 0.9, 1.2], ['crates', 0.6, 0.9, 0.9, 1.2]]
  };
  const PROPS = [], fits = 2 * BUS + 0.3; /* gaps are wide enough for the bus, so it cannot get wedged */
  /* room for something r wide and h tall: clear of the road, stops, landmarks and each other, and hiding none of the road */
  function room(x, z, r, h, gap = fits) {
    if (inside(x, z) < r + fits || nearest(x, z).d < WIDE + r + 1.1) return false;
    for (const s of STOPS) if (Math.hypot(s.x - x, s.z - z) < PAD + r + 1 || Math.hypot(s.mark.x - x, s.mark.z - z) < s.mark.r + r + gap) return false;
    for (const t of [...LAMPS, ...POOLS, ...PROPS]) if (Math.hypot(t.x - x, t.z - z) < t.r + r + gap) return false;
    for (let k = 0.6; k <= h * HIDE + 0.3; k += 0.6) if (nearest(x, z - k).d < WIDE + r * 0.5 || STOPS.some(s => Math.hypot(s.x - x, s.z - z + k) < PAD + r * 0.5)) return false;
    return true;
  }
  SITES.forEach((site, n) => {
    const put = (list, i, tries, seed) => {
      for (let k = 0; k < tries; k++) {
        const [kind, r0, h0, lo, hi] = list[i % list.length], q = seed + n * 131 + i * 17 + k * 0.739, s = lo + (hi - lo) * rnd(q + 0.31), a = rnd(q) * TAU, d = Math.sqrt(rnd(q + 0.57)) * 17, x = site.x + Math.sin(a) * d, z = site.z + Math.cos(a) * d, w = region(x, z);
        if (w.a !== n || w.k < 0.75 || !room(x, z, r0 * s, h0 * s)) continue;
        const it = { kind, land: site.land, x, z, s, r: r0 * s, h: h0 * s, i: i + n * 20 }; (kind === 'pool' ? POOLS : PROPS).push(it); return;
      }
    };
    ONCE[site.land].forEach((o, i) => put(ONCE[site.land], i, 900, 11)); for (let i = 0; i < 15; i++) put(MANY[site.land], i, 60, 400);
  });
  const SOLID = [...STOPS.map(s => s.mark), ...POOLS, ...LAMPS, ...PROPS];
  /* open spots in each land where animals can walk a small circle */
  const HOMES = SITES.map((site, n) => { const out = []; for (let k = 0; k < 500 && out.length < 4; k++) { const a = rnd(k + n * 77 + 0.13) * TAU, d = 3 + rnd(k + n * 77 + 0.71) * 11, x = site.x + Math.sin(a) * d, z = site.z + Math.cos(a) * d; if (region(x, z).a === n && inside(x, z) > 1.4 && nearest(x, z).d > WIDE + 1.7 && STOPS.every(s => Math.hypot(s.x - x, s.z - z) > PAD + 1.2) && SOLID.every(s => Math.hypot(s.x - x, s.z - z) > s.r + 1.35) && out.every(o => Math.hypot(o.x - x, o.z - z) > 2.6)) out.push({ x, z }); } return out; });

  /* ---------- the lie of the land: one height for every unit. What is drawn and what is driven on read the same grid ---------- */
  const HILL = { forest: 1.25, farm: 0.5, pond: 0.55, toys: 0, clouds: 0.95, mushrooms: 0.9, snow: 1.35, rooftops: 0 }, NX = BOARD.w * 2 + 1, NZ = BOARD.h * 2 + 1, GRID = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = i - BOARD.w, z = j - BOARD.h, w = region(x, z), hill = HILL[SITES[w.a].land] * (0.5 + 0.5 * w.k) + HILL[SITES[w.b].land] * 0.5 * (1 - w.k);
    let flat = smooth((nearest(x, z).d - WIDE - 1.3) / 2.6); for (const s of STOPS) flat = Math.min(flat, smooth((Math.hypot(s.x - x, s.z - z) - PAD - 1.2) / 2), smooth((Math.hypot(s.mark.x - x, s.mark.z - z) - s.mark.r - 1.1) / 2)); for (const p of [...POOLS, ...PROPS.filter(p => p.r > 1)]) flat = Math.min(flat, smooth((Math.hypot(p.x - x, p.z - z) - p.r - 1.45) / 1.8));
    /* a ridge along the back and sides, where the bus cannot go */
    const out = Math.max(0, 1 - inside(x, z)), rim = smooth(out / 4) * (z < 0 ? 2.4 : 2.4 - 2.1 * smooth(z / 14)) * (hill > 0.2 ? 1 : 0.25) * (0.6 + 0.8 * noise(x * 0.4 + 9, z * 0.4));
    GRID[j * NX + i] = flat * hill * (noise(x * 0.21 + 3, z * 0.21) * 0.65 + noise(x * 0.47, z * 0.47 + 5) * 0.35) * 1.3 + rim;
  }
  /* the same two triangles a tile is drawn with, so the wheels touch the ground */
  function ground(x, z) {
    const gx = clamp(x + BOARD.w, 0, NX - 1.001), gz = clamp(z + BOARD.h, 0, NZ - 1.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, q = j * NX + i, a = GRID[q], b = GRID[q + 1], c = GRID[q + NX], d = GRID[q + NX + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  const clear = (x, z) => inside(x, z) > BUS - 0.02 && SOLID.every(s => Math.hypot(x - s.x, z - s.z) > s.r + BUS - 0.02);

  /* ---------- the bus ---------- */
  const FAST = 8.5, DASH = 15, DASH_TIME = 0.45, REST = 1.1, TURN = 5.2;
  class Drive {
    /* begin on the road a little before a stop, or standing in it */
    constructor(stop = 0, parked = false) {
      const s = STOPS[stop], p = parked ? { ...ROAD[s.at], x: s.x, z: s.z } : ROAD[(s.at - 16 + ROAD.length) % ROAD.length];
      Object.assign(this, { x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz), v: 0, steer: 0, side: 1, dashT: 0, rest: 0, held: true, events: [], px: p.x, pz: p.z, pyaw: 0 }); this.pyaw = this.yaw;
    }
    get stop() { let best = -1, d = PAD; STOPS.forEach((s, i) => { const q = Math.hypot(s.x - this.x, s.z - this.z); if (q < d) { d = q; best = i; } }); return best; }
    /* both players push the bus over the board: what they press is added up, so pulling opposite ways cancels out */
    static wheel(list) { const x = list.reduce((s, i) => s + (i.x || 0), 0), z = list.reduce((s, i) => s + (i.y || 0), 0), l = Math.max(1, Math.hypot(x, z)); return { x: x / l, z: z / l, dash: list.some(i => i.dash) }; }
    step(dt, i) {
      this.px = this.x; this.pz = this.z; this.pyaw = this.yaw;
      this.rest = Math.max(0, this.rest - dt); this.dashT = Math.max(0, this.dashT - dt);
      const push = Math.hypot(i.x, i.z), go = push > 0.15; let off = 0;
      if (go) { off = Math.atan2(i.x, i.z) - this.yaw; off -= Math.round(off / TAU) * TAU; if (Math.abs(off) > 2.7) off = this.side * Math.abs(off); else if (Math.abs(off) > 0.05) this.side = Math.sign(off); } /* a full turn keeps to one side */
      if (i.dash && !this.held && !this.rest) { this.dashT = DASH_TIME; this.rest = REST; this.events.push({ type: 'dash', x: this.x, z: this.z }); }
      this.held = !!i.dash;
      const grass = nearest(this.x, this.z).d > WIDE + 0.6 && this.stop < 0, want = go ? Math.min(1, push) * FAST * (grass ? 0.75 : 1) * (1 - 0.8 * smooth((Math.abs(off) - 0.5) / 1.2)) : 0;
      if (this.dashT) this.v = DASH; else { const change = go ? (this.v > want ? 22 : 15) : 13; this.v += clamp(want - this.v, -change * dt, change * dt); }
      const turn = clamp(off, -TURN * dt * (this.dashT ? 0.4 : 1), TURN * dt * (this.dashT ? 0.4 : 1)); this.yaw += turn; this.steer += (clamp(-off * 1.4, -1, 1) - this.steer) * (1 - Math.exp(-dt * 11));
      this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
      for (let k = 0; k < 3; k++) { for (const s of SOLID) { const dx = this.x - s.x, dz = this.z - s.z, d = Math.hypot(dx, dz) || 1e-6, deep = s.r + BUS - d; if (deep > 0) this.push(dx / d, dz / d, deep, dt); } this.fence(dt); }
      if (!clear(this.x, this.z)) { this.x = this.px; this.z = this.pz; this.v = 0; this.dashT = 0; } /* squeezed between two things: stay where there was room */
    }
    fence(dt) { const d = inside(this.x, this.z) - BUS; if (d >= 0) return; const e = 0.01, gx = inside(this.x + e, this.z) - inside(this.x - e, this.z), gz = inside(this.x, this.z + e) - inside(this.x, this.z - e), l = Math.hypot(gx, gz) || 1; this.push(gx / l, gz / l, -d, dt); }
    /* out of what it ran into; a glancing touch only slows it, a straight one stops it */
    push(nx, nz, deep, dt) {
      this.x += nx * deep; this.z += nz * deep; const into = -(nx * Math.sin(this.yaw) + nz * Math.cos(this.yaw)) * Math.sign(this.v);
      if (into > 0.55) { if (Math.abs(this.v) > 3.5) this.events.push({ type: 'bump', x: this.x - nx * BUS, z: this.z - nz * BUS }); this.v *= -0.25; this.dashT = 0; } else if (into > 0) this.v *= Math.max(0, 1 - 4 * into * dt);
    }
  }
  root.MSC.Drive = { Drive, ROAD, STOPS, LAMPS, PROPS, POOL, POOLS, HOMES, SITES, SOLID, EDGE, BOARD, GRID, WIDE, BUS, PAD, HIDE, inside, nearest, region, landAt, ground, rnd, noise };
})(typeof window !== 'undefined' ? window : globalThis);
