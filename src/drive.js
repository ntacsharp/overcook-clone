/* Midnight Snack Club - the night map: an island with one land for each kitchen, the roads through them, what stands
   where, and how the bus drives. No drawing here, so Node can test it. x right, z towards the viewer; a yaw of 0
   looks towards +z. The camera always looks from the front (+z) and above, so tall things may not stand just in
   front of the road */
(function (root) {
  'use strict';
  const { Data } = root.MSC, TAU = Math.PI * 2;
  const rnd = n => { const v = Math.sin(n * 91.17 + 4.3) * 43758.5453; return v - Math.floor(v); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), h = (a, b) => rnd(a * 1.713 + b * 57.31); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };

  const WIDE = 0.55, DECK = 1.15, BUS = 0.95, PAD = 2.3, SEA = -0.5; /* half a road, half a bridge (wider than the bus; things stand clear of a lane by this much too), how big the bus is, how big a stop is, how high the water stands */
  const BOARD = { w: 42, h: 30 }; /* half the tray the sea lies in */

  /* ---------- the lands: patches of different sizes that run into each other. Each is a few circles [x, z, radius] ---------- */
  const EAST = 5; /* the lists below were drawn with their middle this far to the left of the tray's */
  const LANDS = {
    treehouse: { land: 'forest', at: [-25, 13], stops: [[-25, 13], [-18.5, 9.5], [-19, 17.5]], patch: [[-25, 12, 8.5], [-19, 17, 6.5], [-29, 6, 5], [-18, 10.5, 5.5]] }, pumpkin: { land: 'farm', at: [-12.5, 0.5], stops: [[-12.5, 0.5], [-14.4, -5.6], [-6.5, -3.5]], patch: [[-12, 0, 7.5], [-20, 0, 5.5], [-6, -1, 5.5], [-12, 7.5, 6], [-10, -7, 4.5], [-15, -5.5, 4.5]] },
    pond: { land: 'pond', at: [-3, 14], stops: [[-3, 14], [3.5, 12], [3.5, 20]], patch: [[-3, 14, 7.5], [-9, 19, 5.5], [3, 20.5, 6], [3.5, 13, 5], [-7, 11.5, 4.5], [-3, 22, 6]] }, attic: { land: 'toys', at: [2.5, -0.5], stops: [[8, 3.5], [2.5, -0.5], [0, -7]], patch: [[3, -1, 7], [11, -3.5, 5.5], [8.5, 7, 6], [-0.5, -6.5, 5]] },
    clouds: { land: 'clouds', at: [-26, -15.5], stops: [[-26, -15.5], [-31, -11.5], [-20, -20.5]], patch: [[-26, -16, 7.2], [-20, -20, 5.4], [-31, -11, 4]] }, hollow: { land: 'mushrooms', at: [18, 14], stops: [[18, 14], [24, 16.5], [25.5, 9.5]], patch: [[18.5, 14, 8], [25, 10.5, 6.5], [12, 20, 6.5], [13, 11, 5], [25, 15.5, 4.8]] },
    rink: { land: 'snow', at: [25.5, -7], stops: [[20.5, 0.5], [25.5, -7], [20.5, -14]], patch: [[25, -8, 8.5], [29, 0, 5.5], [20, -16, 6], [20, 2, 5], [15.5, 5.5, 4.5]] }, comet: { land: 'rooftops', at: [7, -17.5], stops: [[2, -13], [7, -17.5], [12, -13.2]], patch: [[6, -18, 7.5], [-2, -19, 5.5], [11, -12, 4.5], [1, -10, 4.5]] },
    ember: { land: 'lava', at: [36.8, 14.2], stops: [[36.8, 14.2], [36.4, 6], [37, 22]], patch: [[40.2, 13.5, 6], [40, 5.4, 5.8], [40.2, 21.6, 5.8], [36, 16, 3.6], [36.6, 9.6, 3.4], [35.8, 5.4, 3.6], [33.6, 10.4, 3.2], [33.2, 7, 3.2], [34, 19.6, 3.2]] }
  };
  for (const q of Object.values(LANDS)) for (const p of new Set([q.at, ...q.stops, ...q.patch])) p[0] -= EAST;
  const SITES = Data.STAGES.map(l => { const q = LANDS[l.id]; return { id: l.id, land: q.land, x: q.patch[0][0], z: q.patch[0][1], r: q.patch[0][2], patch: q.patch }; });
  const ISLETS = [[-9, -13, 1.9, 1], [15.5, -26, 1.9, 6], [-33, 25.5, 2, 0], [-9, -26, 2.2, 4], [33.5, -23, 1.7, 5], [-4, 5.2, 1.3, 2], [30, 26, 1.4, 8]].map(([x, ...o]) => [x - EAST, ...o]); /* too small to drive to; the last number says whose plants grow there */
  /* how far a point is from the shore: more than 0 on land. Bays and capes come from the noise */
  const shore = (x, z) => {
    let sum = 0; for (const s of SITES) for (const [a, b, r] of s.patch) sum += Math.exp((r - Math.hypot(a - x, b - z)) / 1.1); for (const [a, b, r] of ISLETS) sum += Math.exp((r - Math.hypot(a - x, b - z)) / 1.1);
    return 1.1 * Math.log(sum + 1e-30) + (noise((x + EAST) * 0.33 + 20, z * 0.33 + 8) - 0.5) * 2.2;
  };
  /* worked out once on a fine grid, because it is asked for very often */
  const CX = BOARD.w * 4 + 1, CZ = BOARD.h * 4 + 1, SHORE = new Float32Array(CX * CZ); for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) SHORE[j * CX + i] = shore(i / 2 - BOARD.w, j / 2 - BOARD.h);
  function coast(x, z) { const gx = clamp((x + BOARD.w) * 2, 0, CX - 1.001), gz = clamp((z + BOARD.h) * 2, 0, CZ - 1.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, q = j * CX + i; return (SHORE[q] * (1 - u) + SHORE[q + 1] * u) * (1 - v) + (SHORE[q + CX] * (1 - u) + SHORE[q + CX + 1] * u) * v; }
  /* a: which land, b: the next closest, k: 0 on the wavy border between them, 1 well inside */
  function region(x, z) {
    const e = x + EAST, u = x + 1.3 * Math.sin(z * 0.41 + 1) + 0.6 * Math.sin(z * 1.15 + e * 0.3), v = z + 1.3 * Math.sin(e * 0.37 + 2) + 0.6 * Math.sin(e * 1.05 - z * 0.4); let a = 0, b = 0, da = 1e9, db = 1e9;
    for (let i = 0; i < SITES.length; i++) { let d = 1e9; for (const [px, pz, r] of SITES[i].patch) d = Math.min(d, Math.hypot(px - u, pz - v) - r); if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } }
    return { a, b, k: smooth((db - da) / 1.4) };
  }
  const landAt = (x, z) => SITES[region(x, z).a].land;

  /* ---------- the roads: they wind from stop to stop, fork, cross water and come to dead ends ---------- */
  const at = id => LANDS[id].at, FORK = { west: [-12, 8.5], east: [9, 9], north: [0, -7] };
  const PATHS = [
    [at('treehouse'), [-18.5, 9.5], FORK.west, [-8, 11.5], at('pond'), [3.5, 12], FORK.east, [13, 11.5], at('hollow')],
    [FORK.west, at('pumpkin'), [-15, -6], [-20, -9.5], at('clouds')],
    [FORK.east, [8, 3.5], at('attic'), FORK.north, [2, -12.5], at('comet')],
    [FORK.east, [15, 5.5], [20.5, 0.5], at('rink')],
    [at('pumpkin'), [-6.5, -3.5], FORK.north],
    [at('hollow'), [24, 16.5], [30.5, 17.2], at('ember')], /* over a long bridge to the island of fire */
    /* side roads to the last stop of a land */
    [[-18.5, 9.5], [-17.6, 13.5], [-19, 17.5]], [[3.5, 12], [4.7, 16], [3.5, 20]],
    [at('clouds'), [-28.5, -12.6], [-31, -11.5]], [at('clouds'), [-23.5, -18.6], [-20, -20.5]], [[24, 16.5], [26.4, 13.4], [25.5, 9.5]], [at('rink'), [24, -11], [20.5, -14]], [at('comet'), [10.2, -16], [12, -13.2]], [at('ember'), [35.6, 10], [36.4, 6]], [at('ember'), [35.9, 18], [37, 22]]
  ].map(P => P.map(p => Object.values(LANDS).some(l => l.at === p) ? p : [p[0] - EAST, p[1]]));
  const ROAD = [], RUNS = [];
  for (const P of PATHS) {
    const raw = [], at = i => P[clamp(i, 0, P.length - 1)];
    for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 40; k++) { const t = k / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; raw.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
    raw.push(P[P.length - 1]);
    /* walk it again in even steps */
    const len = raw.slice(1).map((p, i) => Math.hypot(p[0] - raw[i][0], p[1] - raw[i][1])), all = len.reduce((s, v) => s + v, 0), n = Math.round(all / 0.6), from = ROAD.length; let i = 0, gone = 0;
    for (let k = 0; k <= n; k++) { const want = Math.min(all - 1e-6, all * k / n); while (gone + len[i] < want) gone += len[i++]; const u = (want - gone) / len[i], p = raw[i], q = raw[i + 1]; ROAD.push({ x: p[0] + (q[0] - p[0]) * u, z: p[1] + (q[1] - p[1]) * u, run: RUNS.length }); }
    const to = ROAD.length - 1; for (let k = from; k <= to; k++) { const a = ROAD[Math.max(from, k - 1)], b = ROAD[Math.min(to, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); ROAD[k].dx = (b.x - a.x) / l; ROAD[k].dz = (b.z - a.z) / l; }
    RUNS.push({ from, to, len: all });
  }
  /* how far the middle of the closest road is, and which point of it */
  const nearest = (x, z) => {
    let best = 1e9, at = 0; for (let i = 0; i < ROAD.length; i++) { const d = (ROAD[i].x - x) ** 2 + (ROAD[i].z - z) ** 2; if (d < best) { best = d; at = i; } }
    const run = RUNS[ROAD[at].run]; for (const i of [at - 1, at]) if (i >= run.from && i < run.to) { const a = ROAD[i], b = ROAD[i + 1], ex = b.x - a.x, ez = b.z - a.z, k = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1); best = Math.min(best, (a.x + ex * k - x) ** 2 + (a.z + ez * k - z) ** 2); }
    return { d: Math.sqrt(best), i: at };
  };
  /* where the road runs over water */
  const wet = p => coast(p.x, p.z) < 0.7 || [-1, 1].some(s => coast(p.x - p.dz * s * DECK, p.z + p.dx * s * DECK) < 0.8), BRIDGE = ROAD.map(wet);

  const HIDE = 0.84; /* the camera looks down at such a slant that something one unit tall covers this much behind it */
  /* how far a point is inside the part where things are placed. A strip along the shore is left for trees */
  const RIM = 1.5, dry = (x, z) => Math.max(coast(x, z) - RIM, DECK + 0.55 - nearest(x, z).d);
  /* the bus goes anywhere, out to sea too, up to the tray's edge: how far a point is from where its side would touch the wood */
  const inside = (x, z) => Math.min(BOARD.w - 0.8 - Math.abs(x), BOARD.h - 0.8 - Math.abs(z));

  /* ---------- the stops: one for each kitchen, on the road, three to a land ---------- */
  const STOPS = Data.LEVELS.map(l => { const i = nearest(...LANDS[l.stage].stops[l.part]).i; return { id: l.id, n: l.stageNo, at: i, x: ROAD[i].x, z: ROAD[i].z }; });
  /* each land has one landmark beside its main stop: clear of every road and stop, on its own land, and hiding as little as it can */
  const MARKS = SITES.map((site, n) => {
    const [sx, sz] = LANDS[site.id].at; let best = null; for (let k = 0; k < 48; k++) for (const far of [4.7, 5.2, 5.8, 6.4, 7]) {
      const a = k / 48 * TAU, x = sx + Math.sin(a) * far, z = sz + Math.cos(a) * far; if (nearest(x, z).d < DECK + 2.65 || coast(x, z) < 2.7 || region(x, z).a !== n || STOPS.some(s => Math.hypot(s.x - x, s.z - z) < PAD + 2.35)) continue;
      let hides = 0; for (let h = 0.5; h < 3.4; h += 0.5) for (const w of [-1.2, 0, 1.2]) { if (nearest(x + w, z - h).d < DECK) hides++; if (STOPS.some(s => Math.hypot(x + w - s.x, z - h - s.z) < PAD)) hides += 2; }
      if (STOPS.some(s => z - s.z > 0.5 && z - s.z < 6.1 && Math.abs(x - s.x) < 3.5)) hides += 6; const cost = hides * 0.5 + far * 0.25 + (z > sz ? 0.4 : 0); if (!best || cost < best.cost) best = { cost, x, z };
    }
    if (!best) throw new Error('no room for the landmark of ' + site.id); return { id: site.id, x: best.x, z: best.z, r: 2.5, yaw: (sx - best.x) * 0.06 };
  });

  /* each stop has a little cake stall at its edge, clear of roads and landmarks, best at the far side where it hides nothing */
  const STALL = 0.75; for (const s of STOPS) { let best = -9; for (let k = 0; k < 32; k++) { const a = k / 32 * TAU, x = s.x + Math.sin(a) * (PAD + 0.75), z = s.z + Math.cos(a) * (PAD + 0.75), d = Math.min(nearest(x, z).d - DECK - STALL, 1) + Math.min(0, coast(x, z) - 1.4) * 2 + Math.min(0, ...MARKS.map(m => Math.hypot(m.x - x, m.z - z) - m.r - STALL)) * 2 - Math.cos(a) * 0.5; if (d > best) { best = d; Object.assign(s, { cx: x, cz: z, room: d }); } } }

  /* ---------- lamps, then what stands about in each land ---------- */
  const POOLS = [], LAMPS = [];
  for (const run of RUNS) for (let k = run.from + 6, n = 0; k < run.to - 4; k += 7, n++) for (const s of n % 2 ? [1, -1] : [-1, 1]) {
    const p = ROAD[k], x = p.x - p.dz * s * (DECK + 0.75), z = p.z + p.dx * s * (DECK + 0.75); if (nearest(x, z).d < DECK + 0.7 || coast(x, z) < 0.9 || STOPS.some(q => Math.hypot(q.x - x, q.z - z) < PAD + 0.9 || Math.hypot(q.cx - x, q.cz - z) < STALL + 0.5) || MARKS.some(q => Math.hypot(q.x - x, q.z - z) < 4.4) || LAMPS.some(l => Math.hypot(l.x - x, l.z - z) < 5)) continue;
    LAMPS.push({ x, z, r: 0.16 }); break;
  }
  /* name, half width, height, smallest and biggest size. The first list stands there once, the second is spread about */
  const ONCE = { forest: [['owl', 0.5, 1.9, 1, 1]], farm: [['windmill', 1.2, 4.4, 1, 1], ['corn', 1.6, 1.5, 1, 1]], pond: [['pool', 2.3, 0, 1, 1], ['pool', 1.3, 0, 1, 1]], toys: [['train', 2.2, 0.9, 1, 1]], clouds: [['balloon', 0.6, 2.6, 1, 1]], mushrooms: [['pool', 1.8, 0, 1, 1]], snow: [['igloo', 1.5, 1.3, 1, 1], ['peak', 1.7, 3.4, 1, 1.2], ['snowman', 0.55, 1.5, 1, 1], ['peak', 1.7, 3.4, 0.7, 0.9]], rooftops: [['house', 1.6, 2.9, 1, 1], ['house', 1.6, 2.9, 1, 1]], lava: [['pool', 1.35, 0, 1, 1], ['pool', 1.2, 0, 1, 1]] };
  const MANY = {
    forest: [['tree', 0.36, 2.9, 1, 1.5], ['tree', 0.36, 2.9, 1, 1.5], ['fir', 0.36, 2.7, 1, 1.5], ['rock', 0.8, 0.8, 0.5, 0.9]], farm: [['tree', 0.36, 2.9, 0.9, 1.3], ['pumpkin', 0.36, 0.55, 1.4, 2.6], ['hay', 0.75, 1, 0.8, 1.1], ['pumpkin', 0.36, 0.55, 1.4, 2.6]],
    pond: [['tree', 0.36, 2.9, 0.9, 1.3], ['reeds', 0.5, 1.6, 0.9, 1.2], ['rock', 0.8, 0.8, 0.4, 0.8]], toys: [['block', 0.75, 1.2, 0.8, 1.2], ['rings', 0.8, 1, 0.9, 1.2], ['ball', 0.62, 1.2, 0.8, 1.3], ['crayon', 0.8, 0.3, 0.9, 1.2]],
    clouds: [['puff', 0.9, 1, 0.8, 1.3], ['tree', 0.36, 2.9, 0.9, 1.2], ['puff', 0.9, 1, 0.7, 1.1]], mushrooms: [['toadstool', 0.35, 1.7, 0.8, 1.7], ['toadstool', 0.35, 1.7, 0.8, 1.5], ['crystal', 0.5, 0.9, 0.9, 1.4], ['rock', 0.8, 0.8, 0.4, 0.8]],
    snow: [['fir', 0.36, 2.7, 1, 1.5], ['fir', 0.36, 2.7, 0.8, 1.3], ['rock', 0.8, 0.8, 0.4, 0.9]], rooftops: [['house', 1.6, 2.9, 0.85, 1], ['cart', 0.9, 1.9, 1, 1.1], ['laundry', 1.3, 1.5, 1, 1.1], ['parasol', 0.8, 1.5, 0.9, 1.1], ['planter', 0.6, 0.7, 0.9, 1.2], ['crates', 0.6, 0.9, 0.9, 1.2]],
    lava: [['ember', 0.5, 0.9, 0.9, 1.4], ['char', 0.36, 2.2, 0.8, 1.2], ['rock', 0.8, 0.8, 0.5, 0.9], ['vent', 0.7, 0.8, 0.9, 1.2]]
  };
  /* only big things stop the bus. It drives through all the others, and they turn see-through as it does */
  const HARD = new Set(['house', 'windmill', 'igloo', 'peak']);
  /* what is solid in a landmark, seen from its middle: [x, z, radius]. The others are soft altogether */
  const CORE = { treehouse: [0.2, 0.3, 1.4], pumpkin: [0, -0.2, 1.95], hollow: [0, -0.4, 0.8], comet: [0.35, -0.1, 1.9], ember: [0, 0, 2.1] };
  const PROPS = [], fits = 2 * BUS + 0.3; /* gaps are wide enough for the bus, so it cannot get wedged */
  /* room for something r wide and h tall: clear of the road, stops, landmarks and each other, and hiding none of the road */
  function room(x, z, r, h, gap = fits) {
    const edge = dry(x, z) - r; if ((edge < fits && edge > 0.4) || coast(x, z) < r + (h ? 0.5 : landAt(x, z) === 'lava' ? 1.4 : 2.1) || nearest(x, z).d < DECK + r + 1.1) return false; /* by the shore it stands right on the edge, leaving no gap */
    if (STOPS.some(s => Math.hypot(s.x - x, s.z - z) < PAD + r + 1 || Math.hypot(s.cx - x, s.cz - z) < STALL + r + 0.4) || MARKS.some(m => Math.hypot(m.x - x, m.z - z) < m.r + r + gap)) return false;
    for (const t of [...LAMPS, ...POOLS, ...PROPS]) if (Math.hypot(t.x - x, t.z - z) < t.r + r + gap) return false;
    for (let k = 0.6; k <= h * HIDE + 0.3; k += 0.6) if (nearest(x, z - k).d < DECK + r * 0.5 || STOPS.some(s => Math.hypot(s.x - x, s.z - z + k) < PAD + r * 0.5)) return false;
    return true;
  }
  SITES.forEach((site, n) => {
    const put = (list, i, tries, seed) => {
      for (let k = 0; k < tries; k++) {
        const [kind, r0, h0, lo, hi] = list[i % list.length], q = seed + n * 131 + i * 17 + k * 0.739, s = lo + (hi - lo) * rnd(q + 0.31), a = rnd(q) * TAU, [px, pz, pr] = site.patch[Math.floor(rnd(q + 0.83) * site.patch.length)], d = Math.sqrt(rnd(q + 0.57)) * (pr + 1.5), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d, w = region(x, z);
        if (w.a !== n || w.k < 0.75 || !room(x, z, r0 * s, h0 * s, site.land === 'rooftops' && !HARD.has(kind) ? 0.9 : fits) || list === MANY[site.land] && STOPS.some(s => s.n === n && Math.hypot(x - s.x, z - s.z) < (site.land === 'clouds' || site.land === 'rooftops' && !HARD.has(kind) ? 4 : 5))) continue; /* open ground round a stop, to drive off in any direction */
        const it = { kind, land: site.land, x, z, s, r: r0 * s, h: h0 * s, i: i + n * 20, soft: !HARD.has(kind) }; (kind === 'pool' ? POOLS : PROPS).push(it); return;
      }
    };
    ONCE[site.land].forEach((o, i) => put(ONCE[site.land], i, 1600, 11)); for (let i = 0; i < 12; i++) put(MANY[site.land], i, site.land === 'rooftops' || site.land === 'clouds' || site.land === 'farm' ? 300 : 90, 400);
  });
  for (const s of SITES) for (const [k] of ONCE[s.land]) if ([...PROPS, ...POOLS].filter(p => p.kind === k && p.land === s.land).length < ONCE[s.land].filter(o => o[0] === k).length) throw new Error('no room for the ' + k + ' in ' + s.land);
  const ALL = [...MARKS, ...POOLS, ...LAMPS, ...PROPS], SOLID = [...MARKS.filter(m => CORE[m.id]).map(m => { const [u, v, r] = CORE[m.id], c = Math.cos(m.yaw), n = Math.sin(m.yaw); return { x: m.x + u * c + v * n, z: m.z - u * n + v * c, r }; }), { x: ISLETS[4][0], z: ISLETS[4][1], r: 0.6 } /* the lighthouse */, ...PROPS.filter(p => !p.soft)], SOFT = PROPS.filter(p => p.soft);
  /* open spots in each land where animals can walk a small circle */
  const HOMES = SITES.map((site, n) => { const out = []; for (let k = 0; k < 900 && out.length < 4; k++) { const q = k + n * 77, a = rnd(q + 0.13) * TAU, [px, pz, pr] = site.patch[Math.floor(rnd(q + 0.37) * site.patch.length)], d = Math.sqrt(rnd(q + 0.71)) * pr, x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d; if (region(x, z).a === n && coast(x, z) > 1.6 && nearest(x, z).d > DECK + 1.5 && STOPS.every(s => Math.hypot(s.x - x, s.z - z) > PAD + 1.2 && Math.hypot(s.cx - x, s.cz - z) > STALL + 1.1) && ALL.every(s => Math.hypot(s.x - x, s.z - z) > s.r + 1.35) && out.every(o => Math.hypot(o.x - x, o.z - z) > 2.6)) out.push({ x, z }); } return out; });

  /* spots on the sand for crabs, one or two to a land: between water and grass, clear of roads and of everything that stands there */
  const BEACHES = SITES.map((site, n) => { const out = []; if (site.land === 'clouds' || site.land === 'snow') return out; for (let k = 0; k < 2500 && out.length < 2; k++) { const a = rnd(k + n * 91 + 0.21) * TAU, [px, pz, pr] = site.patch[k % site.patch.length], d = pr * (0.7 + 0.6 * rnd(k + n * 57 + 0.63)), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d, c = coast(x, z); if (region(x, z).a === n && c > 0.7 && c < 1.15 && inside(x, z) > 1.5 && nearest(x, z).d > DECK + 1.1 && STOPS.every(s => Math.hypot(s.x - x, s.z - z) > PAD + 1) && ALL.every(s => Math.hypot(s.x - x, s.z - z) > s.r + 0.9) && HOMES[n].every(o => Math.hypot(o.x - x, o.z - z) > 2) && out.every(o => Math.hypot(o.x - x, o.z - z) > 5)) out.push({ x, z }); } return out; });

  /* ---------- the lie of the land: one height for every unit. What is drawn and what is driven on read the same grid ---------- */
  const HILL = { forest: 1.25, farm: 0.5, pond: 0.55, toys: 0, clouds: 0.95, mushrooms: 0.9, snow: 1.35, rooftops: 0, lava: 0.8 }, NX = BOARD.w * 2 + 1, NZ = BOARD.h * 2 + 1, GRID = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = i - BOARD.w, z = j - BOARD.h, w = region(x, z), hill = HILL[SITES[w.a].land] * (0.5 + 0.5 * w.k) + HILL[SITES[w.b].land] * 0.5 * (1 - w.k);
    let flat = smooth((nearest(x, z).d - DECK - 1.3) / 2.6); for (const s of STOPS) flat = Math.min(flat, smooth((Math.hypot(s.x - x, s.z - z) - PAD - 1.6) / 2)); for (const m of MARKS) flat = Math.min(flat, smooth((Math.hypot(m.x - x, m.z - z) - m.r - 1.1) / 2)); for (const p of [...POOLS, ...PROPS.filter(p => p.r > 1)]) flat = Math.min(flat, smooth((Math.hypot(p.x - x, p.z - z) - p.r - 1.45) / 1.8));
    /* past the shore it drops under the sea */
    const up = smooth((coast(x, z) + 0.25) / 1.3); GRID[j * NX + i] = -1.5 * (1 - up) + up * flat * hill * (noise(x * 0.21 + 3, z * 0.21) * 0.65 + noise(x * 0.47, z * 0.47 + 5) * 0.35) * 1.3;
    if (coast(x, z) > -0.3 && [...STOPS.map(s => [s, PAD]), ...POOLS.map(p => [p, p.r])].some(([s, r]) => Math.hypot(s.x - x, s.z - z) < r + 1.5)) GRID[j * NX + i] = Math.max(0, GRID[j * NX + i]);
    const r = nearest(x, z); if (r.d < DECK + 1.5 && !BRIDGE[r.i] && coast(x, z) > -0.4) GRID[j * NX + i] = Math.max(0, GRID[j * NX + i]); /* a road by the shore lies on firm ground */
  }
  /* the same two triangles a tile is drawn with, so the wheels touch the ground */
  function bare(x, z) {
    const gx = clamp(x + BOARD.w, 0, NX - 1.001), gz = clamp(z + BOARD.h, 0, NZ - 1.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, q = j * NX + i, a = GRID[q], b = GRID[q + 1], c = GRID[q + NX], d = GRID[q + NX + 1];
    const y = u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); return y;
  }
  const ground = (x, z) => { const y = bare(x, z); return y < 0 && nearest(x, z).d < DECK + 0.9 ? 0 : y; };
  /* What carries the bus: planks, ground or water, in which its floats lie DRAFT deep. wet: water touches it there */
  const DRAFT = 0.24, WATERS = [...POOLS.map(p => ({ x: p.x, z: p.z, r: p.r - 0.35, y: 0.13 })), ...MARKS.filter(m => m.id === 'pond').map(m => ({ x: m.x, z: m.z, r: 2.3, y: 0.05 }))];
  function level(x, z) {
    for (const w of WATERS) if (Math.hypot(w.x - x, w.z - z) < w.r) return { y: w.y - DRAFT, wet: true };
    const y = bare(x, z); if (y < 0 && nearest(x, z).d < DECK + 0.25) return { y: 0, wet: false, planks: true }; if (y >= SEA) return { y, wet: false }; return { y: Math.max(y, SEA - DRAFT), wet: true };
  }

  const clear = (x, z) => inside(x, z) > BUS - 0.02 && SOLID.every(s => Math.hypot(x - s.x, z - s.z) > s.r + BUS - 0.02);

  /* ---------- the bus ---------- */
  const FAST = 8.5, DASH = 15, DASH_TIME = 0.45, REST = 1.1, TURN = 5.2;
  class Drive {
    /* begin on the road a little way from a stop and facing it, or standing in it */
    constructor(stop = 0, parked = false) {
      const s = STOPS[stop]; let p = { ...ROAD[s.at], x: s.x, z: s.z };
      if (!parked) { let best = 1e9; for (const q of ROAD) { const d = Math.abs(Math.hypot(q.x - s.x, q.z - s.z) - 6.5); if (d < best && STOPS.every(o => Math.hypot(o.x - q.x, o.z - q.z) > PAD + 1)) { best = d; const k = q.dx * (s.x - q.x) + q.dz * (s.z - q.z) < 0 ? -1 : 1; p = { x: q.x, z: q.z, dx: q.dx * k, dz: q.dz * k }; } } }
      Object.assign(this, { x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz), v: 0, steer: 0, side: 1, dashT: 0, rest: 0, held: true, events: [], inside: new Set(), wet: false, sail: false, float: 0, kept: 0, px: p.x, pz: p.z, pyaw: 0 }); this.pyaw = this.yaw;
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
      const grass = nearest(this.x, this.z).d > WIDE + 0.6 && this.stop < 0, want = go ? Math.min(1, push) * FAST * (this.wet ? 0.85 : grass ? 0.75 : 1) * (1 - 0.8 * smooth((Math.abs(off) - 0.5) / 1.2)) : 0;
      if (this.dashT) this.v = DASH; else { const change = (go ? (this.v > want ? 22 : 15) : 13) * (this.wet ? 0.55 : 1); /* on water it glides */ this.v += clamp(want - this.v, -change * dt, change * dt); }
      const turn = clamp(off, -TURN * dt * (this.dashT ? 0.4 : 1), TURN * dt * (this.dashT ? 0.4 : 1)); this.yaw += turn; this.steer += (clamp(-off * 1.4, -1, 1) - this.steer) * (1 - Math.exp(-dt * 11));
      this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
      for (let k = 0; k < 3; k++) { for (const s of SOLID) { const dx = this.x - s.x, dz = this.z - s.z, d = Math.hypot(dx, dz) || 1e-6, deep = s.r + BUS - d; if (deep > 0) this.push(dx / d, dz / d, deep, dt); } this.fence(dt); }
      if (!clear(this.x, this.z)) { this.x = this.px; this.z = this.pz; this.v = 0; this.dashT = 0; } /* squeezed between two things: stay where there was room */
      for (const s of SOFT) { const d = Math.hypot(this.x - s.x, this.z - s.z); if (d < s.r + BUS * 0.8) { if (!this.inside.has(s)) { this.inside.add(s); if (this.v > 1.5) this.events.push({ type: 'rustle', kind: s.kind, land: s.land, x: s.x, z: s.z }); } } else if (d > s.r + BUS + 0.3) this.inside.delete(s); }
      /* Tires give way to floats as soon as the nose touches water, and come back once all of the bus has left it. They stay a moment, so a puddle or a zigzag along the shore does not make them flicker */
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), at = k => level(this.x + fx * k, this.z + fz * k).wet; this.wet = at(0); this.kept = Math.max(0, this.kept - dt);
      const sail = this.wet || at(0.9) || (this.sail && at(-0.9)); if (sail !== this.sail && (sail || !this.kept)) { this.sail = sail; this.kept = 0.6; this.events.push({ type: sail ? 'afloat' : 'ashore', x: this.x + fx, z: this.z + fz }); }
      this.float = clamp(this.float + (this.sail ? dt : -dt) / 0.16, 0, 1);
    }
    fence(dt) { for (const [k, x, z] of [['x', 1, 0], ['z', 0, 1]]) { const far = (k === 'x' ? BOARD.w : BOARD.h) - 0.8 - BUS, over = Math.abs(this[k]) - far, q = -Math.sign(this[k]); if (over > 0) this.push(x * q, z * q, over, dt); } }
    /* out of what it ran into; a glancing touch only slows it, a straight one stops it */
    push(nx, nz, deep, dt) {
      this.x += nx * deep; this.z += nz * deep; const into = -(nx * Math.sin(this.yaw) + nz * Math.cos(this.yaw)) * Math.sign(this.v);
      if (into > 0.55) { if (Math.abs(this.v) > 3.5) this.events.push({ type: 'bump', x: this.x - nx * BUS, z: this.z - nz * BUS }); this.v *= -0.25; this.dashT = 0; } else if (into > 0) this.v *= Math.max(0, 1 - 4 * into * dt);
    }
  }
  root.MSC.Drive = { Drive, ROAD, RUNS, BRIDGE, STOPS, MARKS, LAMPS, PROPS, POOLS, HOMES, BEACHES, SITES, ISLETS, SOLID, SOFT, ALL, BOARD, GRID, SEA, WIDE, DECK, BUS, PAD, STALL, HIDE, RIM, DRAFT, WATERS, coast, dry, inside, nearest, region, landAt, ground, level, rnd, noise };
})(typeof window !== 'undefined' ? window : globalThis);
