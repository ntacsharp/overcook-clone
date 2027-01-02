/* Bakery Rush - the animals. Each one is also something from a bakery: a cream puff hen, a croissant crab, a brioche bird. Drawn in the
   manner of the chefs: soft round shapes, a big head, large shiny eyes, rosy cheeks. Bodies are modelled from lumps of clay
   (Models.sculpt) and jointed: body, head, legs and tail are pieces of their own that overlap where they meet. All look towards
   +z and stand on y 0; what flies or swims has its middle there. */
(function (root) {
  'use strict';
  const M = root.MSC.Models, { paint, glow, INK, WHITE, BLUSH, mix, sculpt, shape, clay, tube, coarse } = M, TAU = Math.PI * 2;
  const once = o => { const had = new Map(); return c => { let m = had.get(c); if (!m) had.set(c, m = paint(c, o)); return m; }; }; /* looked up by colour alone: this is asked a thousand times a frame */
  const fur = once({ rough: 0.55, coat: 0.45, soft: 0.6 }), PINK = fur('#ff9db4'), CREAM = '#fff4e4', BEAK = fur('#ffae42'), pair = [-1, 1];
  const baked = once({ rough: 0.7, coat: 0.3, soft: 0.5, layer: 'skin', scale: 2.2 }), fruit = once({ rough: 0.35, coat: 0.9, soft: 0.6 }), icing = once({ rough: 0.3, coat: 0.9, soft: 0.7 }), CREAMY = icing('#fff6ea'), CHERRY = fruit('#f0304e'), LEAF = fruit('#62b84f');
  const SPRINKLE = ['#ff6f91', '#ffd35c', '#5cd0c0', '#8f9bff', '#ffffff'].map(c => paint(c, { rough: 0.4, coat: 0.6, soft: 0.4 }));
  /* what an oven does: crumb, dough, golden, brown and dark crust */
  const CRUMB = baked('#ffe8bd'), DOUGH = baked('#f3cd8c'), GOLD = baked('#e3a04a'), BROWN = baked('#bd6c2a'), DARK = baked('#85441c'), CHOC = fruit('#4a2718'), EGGWASH = paint('#e59a3c', { rough: 0.38, coat: 0.8, soft: 0.55 }), SUGAR = paint('#fffaf4', { rough: 0.95, soft: 0.6, layer: 'snow', scale: 2 }), JAM = c => paint(c, { rough: 0.12, coat: 1, soft: 0.8 }), RED = JAM('#e0263f'), BLUE = JAM('#4a55b8');
  const COCOA = baked('#47291f'), MALLOW = fur('#fffaf3'), paper = once({ rough: 0.75, soft: 0.4 }), CUPS = ['#ff6f86', '#ffc23e', '#3cc4b4', '#9a7bf0', '#ff9dbb'];
  const lite = () => coarse(10) < 10;
  const twin = (x, ...r) => [[x, ...r], [-x, ...r]], smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, lerp = (a, b, k) => a + (b - a) * k, frac = v => v - Math.floor(v), bump = k => k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
  const hash = n => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453), { sin, cos, PI } = Math;

  /* ---------- how they get about. Everything is worked out from the time alone, so nothing has to be remembered ----------
     A pose says what an animal is doing. go: how fast, 0 to 1. step: how many strides it has walked. air, lift, crouch: in a
     hop, how high it is, whether it rises (1) or falls (-1), how low it ducks before. act: what it does while it rests, s:
     for how many seconds already, e: how much of it shows, 0 to 1 and back. turn: turning on the spot. face: where it looks */
  const STILL = { go: 0, step: 0, air: 0, lift: 0, crouch: 0, act: '', s: 0, e: 0, turn: 0, face: null, lie: 0, sleep: 0, glide: 0 }, TURN = 0.6, EASE = 0.3;
  /* How far a foot is ahead of its middle, and how high. A foot on the ground goes back just as fast as the body goes
     forward, so it stays where it stands; then it swings to the front. One stride is four times `a` long */
  function foot(p, off, a, h) { const g = Math.min(1, p.go * 2), u = frac(p.step + off); return u < 0.5 ? [a * g * (1 - 4 * u), 0] : [a * g * (2 * smooth(u * 2 - 1) - 1), sin((u - 0.5) * TAU) * h * g]; }
  /* one stretch of a walk of length L that began w seconds ago: how far along it is (0 to 1), and the pose */
  function stretch(w, L, o, n) {
    const p = { ...STILL }, G = o.hop ? Math.max(1, Math.round(L / o.hop)) * o.leap : L / o.pace + EASE; let d;
    if (w < TURN) { d = 0; p.turn = bump(w / TURN); if (!o.hop) { p.go = p.turn * 0.4; p.step = w * 2; } }
    else if ((w -= TURN) < G) {
      if (o.hop) { const c = w / o.leap, f = frac(c), g = 0.4, u = Math.max(0, (f - g) / (1 - g)); p.go = 1; p.air = 4 * u * (1 - u); p.lift = u ? 1 - 2 * u : 0; p.crouch = bump(f / g); d = (Math.floor(c) + u) / Math.round(G / o.leap); }
      else { p.go = smooth(Math.min(w, G - w) / EASE); const run = v => EASE * (v ** 3 - v ** 4 / 2), a = Math.min(1, w / EASE), z = Math.min(1, (G - w) / EASE); d = (run(a) + Math.max(0, Math.min(w, G - EASE) - EASE) + (z < 1 ? EASE / 2 - run(z) : 0)) / (G - EASE); p.step = d * L / o.gait; }
    } else { d = 1; const R = o.T - TURN - G; p.s = w - G; p.e = smooth(Math.min(p.s, R - p.s) / 0.35); p.act = o.acts[Math.floor(hash(n * 3.13 + 0.7) * o.acts.length)]; }
    return [d, p];
  }
  /* o: pace (units a second), gait (length of a stride) or hop and leap (length and seconds of a hop), rest (seconds), acts */
  const time = (o, L) => o.T = TURN + (o.hop ? Math.max(1, Math.round(L / o.hop)) * o.leap : L / o.pace + EASE) + o.rest;
  /* from one spot to the next within r of its home, or up and down a line of the length `line` */
  function wander(seed, t, o) {
    time(o, o.line || 1.95 * o.r); const q = t / o.T + hash(seed) * 9, n = Math.floor(q), at = i => { const a = i * 2.4 + seed * 1.7 + (hash(i + seed) - 0.5) * 0.8, r = o.r * (0.55 + 0.42 * hash(i * 1.7 + seed)); return o.line ? [0, o.line * ((i & 1) * 0.55 + 0.4 * hash(i + seed))] : [sin(a) * r, cos(a) * r]; };
    const [O, A, B] = [at(n - 1), at(n), at(n + 1)], y0 = Math.atan2(A[0] - O[0], A[1] - O[1]), y1 = Math.atan2(B[0] - A[0], B[1] - A[1]), w = (q - n) * o.T, [d, p] = stretch(w, Math.hypot(B[0] - A[0], B[1] - A[1]), o, n + seed * 7);
    return { x: lerp(A[0], B[0], d), z: lerp(A[1], B[1], d), yaw: y0 + Math.atan2(sin(y1 - y0), cos(y1 - y0)) * smooth(w / TURN), p };
  }
  /* a frog on its leaf: hops on the spot, a little round each time */
  function perch(seed, t, every, acts) { const q = t / every + hash(seed), n = Math.floor(q), s = (q - n) * every, p = { ...STILL }, u = s / 0.7; if (u < 1) { const v = Math.max(0, (u - 0.4) / 0.6); p.go = 1; p.air = 1.6 * v * (1 - v); p.lift = v ? 1 - 2 * v : 0; p.crouch = bump(u / 0.4); return { yaw: seed * 2 + (n + v) * 1.1, p }; } p.s = s - 0.7; p.e = smooth(Math.min(p.s, every - s) / 0.35); p.act = acts[Math.floor(hash(n * 3.1 + seed) * acts.length)]; return { yaw: seed * 2 + (n + 1) * 1.1, p }; }
  /* for those that swim or fly without a stop: now and then they do one of the acts, `long` seconds of every `every` */
  function now(seed, t, every, long, acts) { const q = t / every + hash(seed), n = Math.floor(q), s = (q - n) * every; return s < long ? { ...STILL, go: 1, s, e: smooth(Math.min(s, long - s) / 0.4), act: acts[Math.floor(hash(n * 2.7 + seed) * acts.length)] } : { ...STILL, go: 1 }; }
  /* where a head points: held for a while, then turned. quick: how much of the time the turn takes; birds snap round */
  const glance = (t, seed, hold, quick, far) => { const q = t / hold + seed, n = Math.floor(q); return lerp(hash(n - 1) - 0.5, hash(n) - 0.5, smooth((q - n) / quick)) * 2 * far; };
  const gaze = (p, g, far) => p.face === null ? g : lerp(g, Math.max(-far, Math.min(far, p.face[0])), p.face[1]), does = (p, act) => p.act === act ? p.e : 0;

  /* ---------- the clay ---------- */
  const CLAY = {
    muzzle: [...twin(0.028, 0, 0, 0.045, 0.036, 0.03, 0.02)],
    /* cupcake hen */
    henHead: [[0, 0, 0, 0.1, 0.1, 0.098]], toes: [-0.6, 0, 0.6, Math.PI].map(a => ({ a: [0, 0, 0], b: [sin(a) * 0.05, -0.004, cos(a) * (Math.abs(a) > 1 ? 0.03 : 0.055)], ra: 0.015, rb: 0.011, k: 0.02 })),
    sideWing: [[0, -0.06, -0.01, 0.034, 0.08, 0.115], { a: [0, -0.05, -0.07], b: [0, -0.02, -0.16], ra: 0.036, rb: 0.012, k: 0.05 }],
    beak: [{ a: [0, 0, 0], b: [0, -0.006, 0.055], ra: 0.036, rb: 0.01 }],
    /* fruit tart bunny */
    bunHead: [[0, 0.055, 0.05, 0.172, 0.15, 0.152], ...twin(0.075, -0.005, 0.12, 0.075, 0.065, 0.07, 0.05)], ear: [[0, 0.16, 0, 0.052, 0.17, 0.032]], earIn: [[0, 0.16, 0.014, 0.03, 0.125, 0.024]],
    /* doughnut duck */
    duckHead: [[0, 0, 0, 0.145, 0.135, 0.138]], bill: [[0, 0, 0.03, 0.062, 0.02, 0.05], [0, 0.014, 0, 0.045, 0.028, 0.04, 0.02]],
    /* cupcake penguin: chocolate cake, with marshmallow for its face (a heart) and its belly */
    penBody: [[0, 0.17, 0, 0.19, 0.165, 0.17], [0, 0.09, 0, 0.13, 0.07, 0.12, 0.05]], penBelly: [[0, 0.215, 0.046, 0.142, 0.1, 0.132]], penHead: [[0, 0, 0, 0.188, 0.165, 0.172]],
    penFace: [...twin(0.066, 0.016, 0.056, 0.086, 0.088, 0.126, 0.012), [0, -0.05, 0.054, 0.112, 0.072, 0.122, 0.035]], flipper: [[0, -0.1, 0, 0.032, 0.12, 0.066]],
    /* cinnamon roll snail */
    slug: [{ a: [0, 0.026, -0.27], b: [0, 0.045, -0.02], ra: 0.016, rb: 0.056 }, [0, 0.04, 0.06, 0.085, 0.044, 0.15, 0.05]], snailHead: [[0, 0, 0, 0.1, 0.095, 0.092]],
    /* pizza mouse */
    mouseBody: [[0, -0.02, -0.04, 0.11, 0.09, 0.12], [0, -0.02, 0.06, 0.085, 0.075, 0.09, 0.09]], mouseHead: [[0, 0, 0, 0.13, 0.115, 0.115], { a: [0, -0.025, 0.07], b: [0, -0.03, 0.135], ra: 0.05, rb: 0.024, k: 0.05 }], roundEar: [[0, 0.065, 0, 0.09, 0.09, 0.024]], roundIn: [[0, 0.062, 0.012, 0.062, 0.062, 0.02]],
    /* muffin owl */
    owlHead: [[0, 0.05, 0.01, 0.208, 0.155, 0.175], ...pair.map(s => ({ a: [s * 0.12, 0.13, 0.02], b: [s * 0.185, 0.245, 0.01], ra: 0.055, rb: 0.014, k: 0.05 }))], owlFace: twin(0.086, 0.04, 0.065, 0.1, 0.105, 0.122, 0.03),
    /* layer cake whale: the cake itself is made of discs */
    tail1: [{ a: [0, 0, 0.1], b: [0, 0.03, -0.58], ra: 0.6, rb: 0.34 }], tail2: [{ a: [0, 0, 0], b: [0, 0.04, -0.55], ra: 0.345, rb: 0.16 }], fluke: pair.map(s => ({ a: [0, 0, 0], b: [s * 0.6, 0.02, -0.36], ra: 0.17, rb: 0.13, k: 0.12 })), fin: [[0.38, 0, -0.08, 0.46, 0.085, 0.24], [0.62, 0, -0.18, 0.24, 0.07, 0.17, 0.1]],
    /* brioche bird: the head is a ball, only used to place its face */
    birdHead: [[0, 0, 0, 0.112, 0.105, 0.106]],
    plane: [{ a: [0, 0, 0.06], b: [0, 0.05, -0.34], ra: 0.125, rb: 0.04 }, { a: [0, 0.05, -0.3], b: [0, 0.17, -0.36], ra: 0.035, rb: 0.035, k: 0.04 }, ...pair.map(s => ({ a: [0, 0.05, -0.32], b: [s * 0.12, 0.055, -0.34], ra: 0.035, rb: 0.032, k: 0.03 }))], deck: [{ a: [-0.33, 0, 0], b: [0.33, 0, 0], ra: 0.075, rb: 0.075 }],
    /* chilli dragon */
    drBody: [[0, 0.27, 0.09, 0.118, 0.135, 0.15], [0, 0.245, -0.11, 0.1, 0.112, 0.17, 0.12], ...twin(0.085, 0.24, 0.11, 0.055, 0.09, 0.075, 0.05), ...twin(0.088, 0.2, -0.17, 0.056, 0.095, 0.085, 0.05)],
    drHead: [[0, 0, 0, 0.078, 0.068, 0.085], [0, -0.012, 0.115, 0.05, 0.034, 0.09, 0.05], ...twin(0.026, 0.004, 0.185, 0.02, 0.019, 0.02, 0.018), ...twin(0.044, 0.044, 0.05, 0.026, 0.017, 0.04, 0.022), ...twin(0.05, -0.025, 0.01, 0.03, 0.032, 0.04, 0.03)], drJaw: [[0, 0, 0.09, 0.043, 0.017, 0.095], [0, 0, 0.01, 0.055, 0.02, 0.05, 0.03]], drPaw: [[0, 0, 0.005, 0.046, 0.034, 0.055], ...[-1, 0, 1].map(k => [k * 0.03, -0.01, 0.06, 0.019, 0.018, 0.026, 0.012])]
  };
  /* a left fin: the right one, mirrored */
  CLAY['fin-'] = CLAY.fin.map(l => [-l[0], ...l.slice(1)]); const side = (k, q) => q < 0 ? k + '-' : k;
  const fine = { drHead: 18, drBody: 18, drJaw: 13, muzzle: 16, choux: 19, coat: 19, cream: 15, owlHead: 20, owlFace: 17, tail1: 15, tail2: 14, bunHead: 18, toes: 16 }, SMALL = new Set(['drPaw', 'deck', 'ear', 'earIn', 'flipper', 'beak', 'bill', 'sideWing', 'roundEar', 'roundIn', 'henHead', 'duckHead', 'snailHead', 'birdHead', 'mouseBody']);
  for (const k in CLAY) shape(k, () => sculpt(CLAY[k], fine[k] || (SMALL.has(k) ? 14 : 20), 1));
  /* a cinnamon roll, also a snail's shell: a tube wound up tighter and tighter, its middle standing out on both sides */
  shape('shell', () => { const n = coarse(46); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * TAU * 2.35 - 2.2, r = 0.125 * (1 - u) ** 1.15; return [0, cos(a) * r, -sin(a) * r]; }), t => 0.02 + 0.078 * (1 - t * 0.35), coarse(12)); });
  /* the line of icing in it, on its left and right side */
  for (const q of pair) shape(q > 0 ? 'swirl' : 'swirl-', () => { const n = coarse(40); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * TAU * 2.3 - 1.4, r = 0.165 * (1 - u) ** 1.05 + 0.004; return [q * (0.062 + 0.034 * u), cos(a) * r, -sin(a) * r]; }), t => 0.017 - t * 0.004, coarse(8)); });
  /* a jellyfish's bell with a frilled edge, and one of its arms */
  const turned = (P, seg, f, lying) => M.finish(...M.grid(P.length, seg, (i, j) => { const a = j / seg * TAU, [r, y] = f(P[i], a, i); return lying ? [r * sin(a), -r * cos(a), y] : [r * sin(a), y, r * cos(a)]; }, true));
  shape('bell', () => turned(M.spline([[0, 1], [0.45, 0.93], [0.82, 0.62], [1, 0.22], [1.02, 0], [0.9, -0.1], [0.6, 0.02], [0, 0.12]], coarse(4)).reverse(), coarse(40), ([r, y], a) => { const k = Math.max(0, 1 - Math.abs(y) / 0.4) * Math.min(1, r * 2); return [r * (1 + 0.06 * k * cos(a * 8)), y - 0.05 * k * cos(a * 8)]; }));
  shape('arm', () => tube(Array.from({ length: coarse(13) }, (_, k) => k / (coarse(13) - 1) * 12).map(i => [sin(i * 0.75) * 0.05 * (i / 12), -i / 12, cos(i * 0.75) * 0.03 * (i / 12)]), t => 0.075 * (1 - t * 0.75), coarse(7)));
  /* cream from a piping bag, a pleated paper cup, half a macaron with its frilled foot */
  shape('dollop', () => { const n = coarse(9); return turned(Array.from({ length: n + 1 }, (_, i) => [i / n, i / n]), coarse(24), ([u], a) => u === 0 ? [0, 0] : [(u >= 1 ? 0 : Math.min(1, u * 6) * (1 - u) ** 0.75) * (1 + 0.13 * cos(a * 6 + u * 8)), u - 0.02]); });
  shape('frost', () => turned(run([[0, 0.02], [0.8, 0], [1, 0.14], [0.9, 0.3], [0.7, 0.34], [0.76, 0.46], [0.66, 0.59], [0.47, 0.62], [0.5, 0.73], [0.38, 0.85], [0.14, 0.96], [0, 1]], lite() ? 1 : 2), coarse(26), q => q)); /* a swirl of three turns */
  shape('cup', () => turned([[0, 0], [0.62, 0], [0.7, 0.12], [0.86, 0.55], [1, 0.95], [0.97, 1], [0, 0.94]], coarse(48), ([r, y], a) => [r * (1 + (r > 0.65 ? 0.035 * cos(a * 12) : 0)), y]));
  /* ---------- from the oven ---------- */
  const wavy = (P, seg, k) => turned(P, seg, ([q, y], a, i) => [q * (1 + (q > 0.3 ? k(a, y, i) : 0)), y]), run = (P, n = 3) => M.spline(P, coarse(n));
  /* several shapes in one */
  const join = list => { const pos = [], nor = [], idx = []; for (const m of list) { const o = pos.length / 3; pos.push(...m.pos); nor.push(...m.nor); idx.push(...[...m.idx].map(i => i + o)); } return M.finish(pos, idx, nor); };
  /* a baguette, along z from -0.2 to 0.4, with its two knobs */
  shape('baguette', () => { const n = coarse(18); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [0, 0, -0.21 + u * 0.63]; }), t => 0.03 + 0.092 * sin(Math.min(1, Math.max(0, t)) * PI) ** 0.4, coarse(16)); });
  /* choux: an uneven bun that burst open; its lid; whipped cream between them */
  const burst = (a, y) => 0.05 * cos(a * 5 + 1) + 0.035 * cos(a * 9 + y * 5);
  shape('henBody', () => wavy(run([[0, -1], [0.6, -0.92], [0.95, -0.45], [1, 0], [0.9, 0.2], [0, 0.2]], 2), coarse(30), burst)); shape('lid2', () => wavy(run([[0, 0], [0.93, 0], [1.03, 0.2], [0.9, 0.62], [0.55, 0.92], [0, 1.02]], 2), coarse(30), (a, y) => 1.3 * burst(a, y)));
  shape('frill', () => wavy(run([[0, 0], [0.9, 0.03], [1.08, 0.5], [0.9, 0.97], [0, 1]], 2), coarse(46), a => 0.075 * cos(a * 10)));
  /* a pastry case with a fluted edge; a crimped rim */
  shape('tart', () => wavy([[0, 0], [0.8, 0], [0.86, 0.1], [1, 0.86], [1.05, 1], [0.95, 1.04], [0.88, 0.86], [0, 0.84]], coarse(50), a => 0.045 * cos(a * 12)));
  shape('crimp', () => { const n = coarse(8); return turned(Array.from({ length: n + 1 }, (_, i) => i / n * TAU), coarse(60), (v, a) => { const k = 0.13 * (1 + 0.28 * cos(a * 14)); return [1 + cos(v) * k, sin(v) * k]; }); });
  /* strips of dough over a dome, for pies, and the pattern on melon bread */
  shape('lattice', () => join([-0.55, 0, 0.55].flatMap(q => { const L = Math.sqrt(0.84 - q * q), n = coarse(12), P = Array.from({ length: n + 1 }, (_, i) => { const v = L * (i / n * 2 - 1); return [q, Math.sqrt(Math.max(0, 1 - Math.hypot(q, v) ** 2.6)), v]; }); return [P, P.map(([x, y, z]) => [z, y + 0.012, x])]; }).map(P => tube(P, 0.062, coarse(6)))));
  shape('bun', () => turned(run([[0, -0.02], [0.92, 0], [1.04, 0.12], [1, 0.42], [0.78, 0.75], [0.42, 0.95], [0, 1]], 2), coarse(26), q => q));
  /* icing on a doughnut, wavy at its edge; and on a cake, running down its side */
  shape('frosting', () => { const n = coarse(9); return turned([...Array.from({ length: n + 1 }, (_, i) => [i / n, 0.505]), [1, 0.4], [0, 0.4], [0, 0.505]], coarse(44), ([u, k], a) => { const e = 0.12 + 0.2 * cos(a * 7) + 0.08 * cos(a * 4 + 1), v = lerp(-e, PI + e, u); return [1 + cos(v) * k, sin(v) * k]; }); });
  shape('caketop', () => turned([[0, 1], [0.88, 1], [1, 0.9], [1.05, 0.66], [1.055, 0], [1, -0.07], [0.93, 0.1], [0, 0.3]], coarse(66), ([q, y], a, i) => [q, i > 3 && i < 7 ? y + 0.42 - (0.5 + 0.5 * cos(a * 11)) ** 0.8 * (0.5 + 0.3 * cos(a * 4 + 2) + 0.2 * cos(a * 7)) : y]));
  /* a brioche on its side, along z, tail end first: fluted by its tin, more so towards the tail. Icing that covers the top of a ball */
  shape('brioche', () => { const P = run([[0, -0.165], [0.05, -0.158], [0.105, -0.115], [0.136, -0.04], [0.136, 0.035], [0.105, 0.1], [0, 0.135]], 2); return turned(P, coarse(36), ([q, y], a) => [q * (1 + 0.085 * cos(a * 9) * smooth((0.02 - y) / 0.1) * Math.min(1, q * 12)), y], true); });
  shape('icecap', () => turned(run([[0, 1.0], [0.5, 0.88], [0.87, 0.52], [1.02, 0.22], [1.035, 0.1], [0.96, 0.06], [0, 0.1]], 2).reverse(), coarse(26), ([q, y], a) => [q, y < 0.45 ? y - 0.13 * cos(a * 5) * smooth((0.45 - y) / 0.3) * Math.min(1, q * 2) : y]));
  /* a flat, plump piece with any outline: O(a) is its edge at the angle a, going from +z over +x to -z, C a point well inside */
  const slab = (C, O, seg, P) => M.finish(...M.grid(P.length, seg, (i, j) => { const e = O(j / seg), [r, y] = P[i]; return [C[0] + (e[0] - C[0]) * r, y, C[1] + (e[1] - C[1]) * r]; }, true));
  const PLUMP = [[0, -1], [0.7, -0.95], [0.93, -0.55], [1, 0], [0.93, 0.55], [0.7, 0.95], [0, 1]], FLAT = PLUMP.filter((_, i) => i % 6 === 0 || i === 1 || i === 3 || i === 5);
  /* One wing in one piece, from the shoulder at x 0 to its tip at x 1: a round front edge, and five long feathers along the back edge.
     `wing-` is the left one */
  const feather = u => { if (u < 0.4) { const k = u / 0.4; return [k * 0.98 - 0.03, 0.13 + 0.15 * sin(k * PI) - 0.3 * k ** 2.2]; } const k = (u - 0.4) / 0.6, lobe = Math.abs(sin(k * PI * 5)); return [0.95 - 0.97 * k + 0.05 * lobe * (1 - k), lerp(-0.17, -0.12, k) - (0.3 * sin(Math.min(1, k * 1.12 + 0.04) * PI) ** 0.75) - 0.075 * lobe * (1 - k * 0.5)]; };
  for (const q of pair) shape(q > 0 ? 'wing' : 'wing-', () => slab([q * 0.48, -0.08], u => { const [x, z] = feather(q > 0 ? u : 1 - u); return [q * x, z]; }, lite() ? 31 : 51, (lite() ? FLAT : PLUMP).map(([r, y]) => [r, y * 0.075])));
  /* a tail of three broad feathers, from x 0 to x 1 */
  shape('fan', () => slab([0.6, 0], u => { const a = u * TAU, x = sin(a), z = cos(a), back = Math.max(0, x); return [0.55 + 0.45 * x * (1 - 0.0 * back) + 0.09 * back * Math.abs(cos(a * 2.4 + 0.77)), z * (0.4 + 0.16 * x)]; }, lite() ? 21 : 33, (lite() ? FLAT : PLUMP).map(([r, y]) => [r, y * 0.11])));
  /* dragon: a wing like a tortilla chip with a scalloped back edge, a spike, the green cap of a chilli in five points, and its stem */
  const bat = u => { if (u < 0.36) { const k = u / 0.36; return [k, 0.12 + 0.2 * sin(k * PI) ** 0.8 - 0.16 * k]; } const k = (u - 0.36) / 0.64, dip = Math.abs(sin(k * PI * 3)); return [lerp(1, -0.02, k), -0.04 * (1 - k) - 0.62 * sin(Math.min(1, 0.12 + k * 0.9) * PI) + 0.13 * dip]; };
  for (const q of pair) shape(q > 0 ? 'chip' : 'chip-', () => slab([q * 0.42, 0], u => { const [x, z] = bat(q > 0 ? u : 1 - u); return [q * x, z]; }, lite() ? 29 : 47, (lite() ? FLAT : PLUMP).map(([r, y]) => [r, y * 0.06])));
  shape('spike', () => turned(run([[0, -0.12], [0.8, -0.06], [1, 0.08], [0.62, 0.5], [0.2, 0.93], [0, 1]], lite() ? 1 : 2), coarse(9), q => q));
  /* a jalapeno: thick at the root, swept back to a blunt point */
  shape('horn', () => { const n = coarse(11); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [0, u, -0.45 * u * u + 0.12 * u ** 4]; }), u => Math.max(0.02, 0.17 * (1 - u * 0.75) * Math.sqrt(Math.max(0, 1 - u ** 6))), coarse(11)); });
  shape('sepal', () => turned(run([[0, 1], [0.5, 0.86], [0.85, 0.5], [1.05, 0.05], [0.96, -0.02], [0, 0.3]], 2).reverse(), coarse(30), ([q, y], a) => [q * (1 - 0.2 * smooth((q - 0.5) * 2) * (0.5 - 0.5 * cos(a * 5))), y - 0.42 * smooth((0.6 - y) * 1.6) * Math.max(0, cos(a * 5)) * Math.min(1, q * 1.5)]));
  shape('stem', () => { const n = coarse(9); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [0, u, -0.65 * u * u]; }), u => 0.17 - 0.05 * u + 0.05 * smooth(u * 6 - 5), coarse(9)); });
  /* flat things: a rounded wedge of pizza with its tip towards +z, the cheese running off it */
  const wedge = a => (0.5 / cos(((a % (TAU / 3)) + TAU / 3) % (TAU / 3) - PI / 3)) ** 0.88, SLAB = [[0, -1], [0.94, -1], [1, -0.4], [1, 0.4], [0.94, 1], [0, 1]];
  shape('pizza', () => turned(SLAB, coarse(36), ([q, y], a) => [q * wedge(a), y])); shape('melt', () => turned(SLAB, coarse(48), ([q, y], a) => [q * wedge(a), y < 0.5 && q > 0.5 ? y - 1.6 * Math.max(0, cos(a * 8 + 0.6)) ** 2 : y]));
  /* a palmier: puff pastry rolled up from both sides into a heart */
  shape('palmier', () => join(pair.map(q => { const n = coarse(26); return tube([[0, 0, -0.95], ...Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = -2.2 + u * TAU * 1.6, k = 0.52 * (1 - u) ** 0.8 + 0.03; return [q * (0.5 + k * cos(a) * 0.95), 0, 0.12 + k * 1.15 * sin(a)]; })], 0.168, coarse(6)); })));
  /* a croissant: a crescent rolled from one long strip, thick in the middle, its horns to the back */
  for (const [name, fine, seg] of [['croissant', 42, 13], ['claw', 22, 8]]) shape(name, () => { const n = coarse(fine), R = t => (0.12 + 0.36 * sin(t * PI) ** 0.9) * (0.8 + 0.26 * Math.abs(sin(t * PI * 7)) ** 0.6); return tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * 3.5; return [sin(a), 0, cos(a) * 0.85]; }), R, coarse(seg)); });
  /* a zigzag of icing down an eclair's back */
  /* a light stick with round ends, for legs; and a light ball, for paws and tails */
  const stick = (n, seg) => { const P = []; for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; P.push([sin(a) * 0.5, -0.5 - cos(a) * 0.5]); } for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; P.push([cos(a) * 0.5, 0.5 + sin(a) * 0.5]); } return turned(P, seg, q => q); };
  shape('bean', () => stick(coarse(4), coarse(12)));
  shape('twig', () => stick(coarse(2), coarse(8)));
  shape('paw', () => turned(Array.from({ length: coarse(7) + 1 }, (_, i) => { const a = i / coarse(7) * PI; return [sin(a), -cos(a)]; }), coarse(14), q => q));
  /* a sprinkle. The same shape as `flake`, but weaker settings leave out some of those */
  shape('sprinkle', () => M.finish([0, 1, 0, 0, -1, 0, 1, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, -1], [0, 4, 2, 0, 2, 5, 0, 5, 3, 0, 3, 4, 1, 2, 4, 1, 5, 2, 1, 3, 5, 1, 4, 3]));
  shape('butter', () => M.rbox(0.1, 0.045, 0.1, 0.012));

  /* ---------- where a point of the skin is, so eyes and cheeks sit on it whatever the shape ---------- */
  const spots = new Map(), FORM = { cake: (x, y, z) => (Math.hypot(x / 0.97, (z - 0.1) / 1.14) - 1) * 0.9 };
  function skin(name, x, y) {
    const key = name + x.toFixed(3) + y.toFixed(3); let s = spots.get(key); if (s) return s;
    const f = FORM[name] || clay(CLAY[name]); let z = 2; for (let k = 0; k < 90; k++) { const d = f(x, y, z); if (d < 5e-4) break; z -= Math.max(4e-4, d * 0.7); if (z < -2) { z = 0; break; } }
    const e = 2e-3, n = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...n) || 1; s = [z, Math.atan2(n[0], n[2]), -Math.asin(n[1] / l)]; spots.set(key, s); return s;
  }
  function on(b, name, x, y, f, turn = 1) { const [z, ry, rx] = skin(name, x, y); b.push(x, y, z, 0, ry * turn).push(0, 0, 0, rx * turn); f(b); b.pop().pop(); }
  /* y: how high the eyes are, gap: how far apart, s: how big. mouth: 0 for those with a beak */
  function look(b, name, y, gap, s, t, o = {}) {
    const shut = o.happy || (t * 0.27 + gap * 7) % 1 < 0.035;
    for (const q of pair) {
      on(b, name, q * gap, y, k => { if (shut) k.add('lid', INK, 0, -s * 0.2, s * 0.1, s * 0.8, s * 0.8, s * 0.6); else k.add('dome', INK, 0, 0, 0, s, s * 1.25, s * 0.5).add('dome', WHITE, s * 0.32, s * 0.48, s * 0.4, s * 0.36, s * 0.36, s * 0.2).add('dome', WHITE, -s * 0.3, -s * 0.42, s * 0.44, s * 0.17, s * 0.17, s * 0.1); }, 0.8);
      if (o.cheeks !== false) on(b, name, q * gap * (o.wide || 1.55), y - s * (o.low || 1.75), k => k.add('dome', BLUSH, 0, 0, 0, s * 0.95, s * 0.58, s * 0.24));
    }
    if (o.mouth !== 0) on(b, name, 0, y - s * (o.mouth || 1.5), k => k.add('smile', INK, 0, s * 0.3, s * 0.12, s * (o.grin || 0.62)));
  }
  /* a leg, an arm, a neck: a round stick from A to B, whatever moves at its ends */
  function limb(b, m, A, B, r, how = 'bean') { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2]; b.add(how, m, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, r * 2, Math.hypot(x, y, z) / 2 + r, r * 2, Math.atan2(Math.hypot(x, z), y), Math.atan2(x, z)); }
  /* a point of a body that is tilted by `pitch` (nose up) about H */
  const tilted = (H, pitch, y, z) => [H[0], H[1] + y * cos(pitch) + z * sin(pitch), H[2] + z * cos(pitch) - y * sin(pitch)], blend = (A, B, k) => A.map((v, i) => lerp(v, B[i], k));
  /* a tail in links, each turned a little against the one before. turn(i): up, sideways */
  function links(b, n, l, r, m, end, turn) { for (let i = 0; i < n; i++) { const [u, s] = turn(i), k = 1 - i * 0.1; b.push(0, 0, i ? -l : 0, u, s).add('paw', i === n - 1 ? end : m, 0, 0, -l * 0.5, r * k, r * k, l * 0.72); } for (let i = 0; i < n; i++) b.pop(); }
  /* small things strewn over a round body, at the angles a (round) and h (up) */
  function strew(b, list, C, R, s, mats, sy = 1) { list.forEach(([a, h], i) => { const x = sin(a) * cos(h), y = sin(h), z = cos(a) * cos(h); b.push(C[0] + x * R[0], C[1] + y * R[1], C[2] + z * R[2], 0, a).push(0, 0, 0, -h, 0, i * 1.3).add('sprinkle', mats[i % mats.length], 0, 0, 0, s, s * sy, s * 0.6).pop().pop(); }); }
  const cherry = (b, x, y, z, s) => b.add('ball', CHERRY, x, y, z, s).add('dot', WHITE, x + s * 0.35, y + s * 0.5, z + s * 0.62, s * 0.2).add('post', LEAF, x, y + s * 0.8, z, s * 0.12, s * 1.3, s * 0.12, -0.35, 0, 0.3);

  /* ---------- the animals ---------- */
  /* cream puff hen: two halves of choux with whipped cream between, dusted with sugar. i: vanilla, strawberry, matcha or chocolate */
  function hen(b, i, t, p = STILL) {
    const cream = icing(['#fff3da', '#ff9fbd', '#b9da86', '#9a6142'][i % 4]), dark = BROWN, g = p.go, a = p.step * TAU, peck = does(p, 'peck'), scr = does(p, 'scratch'), flap = does(p, 'flap'), prim = does(p, 'preen');
    const j = frac(p.s * 2.3), jab = peck * (frac(p.s * 0.42) < 0.72 ? bump(j / 0.4) : 0), down = Math.max(peck * 0.86, scr * 0.5), beat = sin(p.s * 26), hop = flap * Math.abs(sin(p.s * 6.5)) * 0.1;
    const H = [g * 0.012 * sin(a), 0.19 + hop + g * 0.01 * cos(a * 2), 0], pitch = -down * 0.55 + flap * 0.35 - jab * 0.1 + g * 0.04 * sin(a * 2);
    b.push(...H, -pitch, g * 0.08 * sin(a) + scr * sin(p.s * 8) * 0.06, g * 0.1 * sin(a) + prim * 0.08).add('henBody', GOLD, 0, 0.02, -0.005, 0.166, 0.12, 0.176).add('frill', cream, 0, 0.022, -0.005, 0.18, 0.108, 0.19).add('lid2', BROWN, 0, 0.112, -0.012, 0.158, 0.098, 0.166, -0.1).add('lid2', SUGAR, 0, 0.16, -0.022, 0.112, 0.062, 0.12, -0.1);
    b.add('dollop', cream, 0, 0.08, -0.13, 0.085, 0.2, 0.085, -0.85 - flap * 0.2 + sin(t * 3 + i) * 0.04 + g * 0.08 * sin(a * 2 - 1));
    for (const q of pair) b.push(q * 0.145, 0.12, -0.01, 0, q * 0.14, q * (0.12 + flap * (1.05 + beat * 0.75) + g * 0.05 * cos(a * 2) + bump(frac(t * 0.21 + i * 0.3) * 8) * 0.25)).add('sideWing', dark, 0.02, 0.015, -0.02, 0.8, 0.62, 0.72).pop(); b.pop();
    /* the head stays where it is while the body walks on under it, then snaps forward */
    const u = frac(p.step * 2), hold = g * 0.077 * (u < 0.3 ? smooth(u / 0.3) - 0.5 : 0.5 - (u - 0.3) / 0.7), N = tilted(H, pitch, 0.12, 0.085), back = prim * (0.8 + sin(p.s * 9) * 0.1);
    const E = blend(blend([H[0] * 0.3, 0.44 + hop + flap * 0.03, 0.12 + hold * 1.0], [0, 0.17 - jab * 0.085, 0.255 + jab * 0.02], down), [0.07, 0.37, 0.03], prim), turn = gaze(p, glance(t, i * 0.41, 0.85, 0.12, 0.95) * (1 - down) * (1 - g * 0.75), 1.2) * (1 - prim) + back * 2.2;
    limb(b, GOLD, N, E, 0.06); b.push(...blend(N, E, 0.72), down * 0.8).add('frill', cream, 0, -0.02, 0, 0.078, 0.045, 0.078).pop(); b.push(...E, down * 0.75 + jab * 0.35 + back * 0.5, turn, glance(t, i * 0.7 + 0.2, 1.3, 0.1, 0.3) * (1 - down)).add('henHead', GOLD).add('lid2', BROWN, 0, 0.032, -0.012, 0.09, 0.072, 0.09, -0.15).add('beak', BEAK, 0, -0.018, 0.088, 0.95).add('ball', CHERRY, 0, -0.075, 0.085, 0.02, 0.03, 0.018).add('dollop', cream, 0, 0.09, 0, 0.056, 0.055, 0.056);
    look(b, 'henHead', 0.018, 0.058, 0.027, t + i, { mouth: 0, wide: 1.35, happy: prim > 0.6 }); cherry(b, 0, 0.135, 0, 0.042); b.pop();
    for (const q of pair) { const f = foot(p, q > 0 ? 0 : 0.5, 0.055, 0.075), k = Math.floor(p.s * 1.15) % 2 * 2 - 1 === q ? scr * frac(p.s * 1.15) : 0, kick = k ? (k < 0.3 ? smooth(k / 0.3) * 0.05 : 0.05 - 0.14 * smooth((k - 0.3) / 0.35) + 0.09 * smooth((k - 0.7) / 0.3)) : 0, F = [q * 0.058, 0.016 + f[1] + hop * 0.7 + (k && k < 0.3 ? bump(k / 0.3) * 0.05 : 0), 0.01 + f[0] + kick]; limb(b, BEAK, [H[0] + q * 0.056, H[1] - 0.05, 0], [F[0], F[1] + 0.012, F[2]], 0.0135); b.add('toes', BEAK, ...F, 1, 1, 1, f[1] * 9 + hop * 6); }
  }
  /* fruit tart bunny: a pastry case full of custard and berries on its back. c: its head and ears */
  function hopper(b, c, t, p = STILL) {
    const k = fur(c), w = fur(CREAM), A = p.air, up = does(p, 'up'), wash = does(p, 'groom'), nib = does(p, 'nibble'), sit = Math.max(up, wash * 0.8), rub = p.s * 8, still = 1 - Math.min(1, A * 3);
    const y = A * 0.27, sq = 1 - p.crouch * 0.2 + A * 0.08, breath = 1 + sin(t * 4) * 0.012, H = [0, 0.15 * sq + y - sit * 0.01, -0.07], pitch = p.lift * 0.5 * Math.min(1, A * 4) + sit * 1.0 - nib * 0.12 - p.crouch * 0.1;
    b.push(...H, -pitch).push(0, 0, 0, 0, 0, 0, breath / Math.sqrt(sq), breath * sq, 1 + A * 0.1).add('paw', k, 0, -0.03, 0.03, 0.115, 0.1, 0.16).add('tart', GOLD, 0, -0.065, 0.02, 0.158, 0.13, 0.19).add('disc', JAM('#ffd257'), 0, 0.03, 0.02, 0.136, 0.022, 0.165);
    [[0, 0.1], [0.075, 0.03], [-0.075, 0.03], [0.05, -0.07], [-0.05, -0.07]].forEach(([x, z], i) => b.add('paw', RED, x, 0.07, z + 0.01, 0.046, 0.056, 0.046, z * 3, 0, -x * 3)); for (const [x, z] of [[0, 0.02], [0.105, -0.03], [-0.105, -0.03], [0, -0.115], [0.055, 0.115], [-0.055, 0.115]]) b.add('paw', BLUE, x, 0.066, z + 0.01, 0.026); b.add('leaf', LEAF, 0.012, 0.1, 0.0, 0.11, 0.09, 0.3, -0.9, 0.7).add('dollop', CREAMY, 0, -0.0, -0.165, 0.062, 0.09, 0.062, -1.35 + sin(t * 9) * 0.15 * still).pop().pop();
    const C = tilted(H, pitch, 0.02, 0.15), nod = nib * (0.42 + sin(p.s * 16) * 0.05) + wash * (0.3 + sin(rub) * 0.14) - up * 0.15, turn = gaze(p, glance(t, c.charCodeAt(2) * 0.13, 1.9, 0.16, 0.8) * still * (1 - wash) * (1 - nib) * (p.go ? 0.2 : 1), 1.1);
    b.push(0, C[1] + 0.115 - nib * 0.1 - p.crouch * 0.02, C[2] - 0.01 - sit * 0.01 + nib * 0.02, nod - p.lift * 0.2 * A, turn, sin(t * 1.1) * 0.05 + wash * sin(rub * 0.5) * 0.12).add('bunHead', k); look(b, 'bunHead', 0.07, 0.078, 0.034, t, { mouth: 0, happy: wash > 0.5 || A > 0.55 });
    on(b, 'bunHead', 0, 0.002, q => q.add('muzzle', w).add('ball', PINK, 0, 0.026 + sin(t * 13) * 0.0035 * still, 0.028, 0.021, 0.015, 0.014).add('smile', INK, 0, 0, 0.03, 0.018), 0.5);
    for (const q of pair) { const tw = bump(frac(t * 0.23 + q * 0.27) * 8); b.push(q * 0.068, 0.17, 0.02, -0.28 - p.lift * 0.75 * Math.min(1, A * 3) + p.crouch * 0.25 + up * 0.2 + sin(t * 3 + q) * 0.05, -q * 0.25 + tw * q * 0.7, -q * (0.2 + tw * 0.25)).add('ear', k).add('earIn', PINK).pop(); } b.pop();
    for (const q of pair) {
      const F = blend(blend([q * 0.062, 0.028, 0.125], [q * 0.055, y + 0.07, 0.16 + 0.1 * Math.max(0, -p.lift)], Math.min(1, A * 2.5)), [q * 0.055, C[1] + 0.03 + wash * (0.09 + sin(rub + q) * 0.035), C[2] + 0.11 + wash * 0.05], sit); limb(b, k, [q * 0.07, C[1] - 0.03, C[2] - 0.03], F, 0.032); b.add('paw', w, ...F, 0.04, 0.034, 0.045);
      const B = blend([q * 0.105, 0.028, -0.03], [q * 0.095, y + 0.02 + 0.05 * Math.max(0, -p.lift), -0.06 - 0.2 * Math.max(0, p.lift) + 0.2 * Math.max(0, -p.lift)], Math.min(1, A * 2.5)); limb(b, k, [q * 0.085, H[1] - 0.03, H[2] - 0.01], B, 0.045); b.add('paw', w, ...B, 0.046, 0.032, 0.088);
    }
  }
  /* doughnut duck, afloat like a swimming ring. c: its icing, s: its size */
  function duck(b, c, s, t, p = STILL) {
    const k = baked('#ffd879'), dough = GOLD, ice = icing(c), dab = does(p, 'dabble'), flap = does(p, 'flap'), wag = does(p, 'wag'), row = t * 5.5;
    b.push(0, sin(t * 2) * 0.014 - dab * 0.03, 0, sin(t * 1.7) * 0.05 + dab * (1.3 + sin(p.s * 5) * 0.08) - flap * 0.4, sin(row) * 0.05 + wag * sin(p.s * 21) * 0.12, sin(t * 2.3) * 0.05 + sin(row) * 0.04 + dab * sin(p.s * 4) * 0.12, s).add('donut', dough, 0, 0.06, -0.05, 0.168, 0.185, 0.18).add('frosting', ice, 0, 0.066, -0.05, 0.168, 0.185, 0.18);
    for (let i = 0; i < 13; i++) { const a = 0.45 + i / 13 * (TAU - 0.5), v = 1 + (i % 3 - 1) * 0.24; b.add('sprinkle', SPRINKLE[i % 5], sin(a) * 0.168 * v, 0.066 + 0.185 * Math.sqrt(0.255 - (v - 1) ** 2), -0.05 + cos(a) * 0.18 * v, 0.011, 0.028, 0.011, 1.35, i * 2.1); } b.add('dollop', k, 0, 0.1, -0.25, 0.06, 0.13, 0.06, -0.85 + wag * 0.3);
    b.push(0, 0.32, 0.12 + sin(row * 2) * 0.012 * (1 - dab), dab * 0.35 + wag * 0.15, gaze(p, glance(t, s, 1.6, 0.14, 0.8) * (1 - dab), 1.1) + wag * sin(p.s * 21 + 1) * 0.35, glance(t, s + 0.4, 2.1, 0.15, 0.22)); limb(b, k, [0, -0.2, 0.0], [0, 0, 0], 0.08);
    b.add('duckHead', k).add('bill', BEAK, 0, -0.028, 0.12, 1, 1 + flap * 0.6, 1).add('dollop', ice, 0, 0.105, 0, 0.07, 0.085, 0.07); look(b, 'duckHead', 0.03, 0.075, 0.031, t, { mouth: 0 }); b.pop();
    for (const q of pair) b.push(q * 0.243, 0.1, -0.04, 0.1, 0, q * (0.2 + flap * (1.2 + sin(p.s * 24) * 0.75) + wag * 0.3 + Math.abs(sin(row * 0.5)) * 0.06)).add('sideWing', k, 0, 0.02, 0, 0.8, 0.62, 0.8).pop();
    for (const q of pair) b.add('paw', BEAK, q * 0.07, -0.05, -0.06 + sin(row + (q > 0 ? PI : 0)) * 0.06, 0.04, 0.02, 0.06, dab * 1.2); b.pop();
  }
  /* cupcake penguin: it sits in a pleated paper cup of colour c, and wears a tall swirl of frosting with a cherry. slide: 0 to 1, on its belly */
  function penguin(b, t, p = STILL, slide = 0, c = '#ff6f86') {
    const g = p.go * (1 - slide), a = p.step * TAU, k = COCOA, flap = does(p, 'flap'), bow = does(p, 'bow'), call = does(p, 'call'), r = sin(a), cup = paper(c);
    const jump = flap * Math.abs(sin(p.s * 7)) * 0.07, lean = 0.2 * r * g;
    b.push(-lean * 0.16, slide * 0.17 + jump, -slide * 0.2, slide * 1.35 + bow * 0.4 - call * 0.16 - g * 0.04, g * 0.16 * cos(a), lean).push(0, 0, 0, 0, 0, 0, 1 / Math.sqrt(1 + jump), 1 + jump + sin(t * 2.2) * 0.012, 1).add('penBody', k).add('penBelly', MALLOW).add('cup', cup, 0, 0.012, 0, 0.228, 0.178, 0.212); for (let i = 0; i < 8; i++) { const q = (i + 0.5) / 8 * TAU, x = sin(q), z = cos(q); limb(b, MALLOW, [x * 0.158, 0.03, z * 0.147], [x * 0.226, 0.178, z * 0.21], 0.0075, 'twig'); } /* its pleats */
    b.push(0, 0.425, 0.012, bow * 0.3 - call * 0.3 - slide * 1.0, gaze(p, glance(t, 0.3, 1.7, 0.2, 0.55) * (1 - slide) * (1 - bow), 0.9), glance(t, 0.7, 2.3, 0.2, 0.14) * (1 - slide) - lean * 0.6).add('penHead', k).add('penFace', MALLOW); look(b, 'penFace', 0.012, 0.073, 0.034, t, { mouth: 0, happy: slide > 0.8 || call > 0.6 }); b.add('beak', BEAK, 0, -0.03, 0.162, 1.15, 0.85 + call * Math.abs(sin(p.s * 9)) * 0.8, 1);
    b.add('frost', CREAMY, 0, 0.1, -0.014, 0.152, 0.215, 0.152); b.add('paw', CHERRY, 0, 0.318, -0.014, 0.038).add('post', LEAF, 0, 0.35, -0.014, 0.005, 0.05, 0.005, -0.35, 0, 0.3); /* frosting, in three turns */
    for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i % 3, R = [0.15, 0.112, 0.074][q]; b.add('sprinkle', SPRINKLE[i % 5], sin(a) * R, [0.155, 0.204, 0.246][q], -0.014 + cos(a) * R, 0.0125, 0.03, 0.0125, 1.2, i * 1.9); } b.pop();
    for (const q of pair) b.push(q * 0.165, 0.265, -0.005, (slide * 0.5 + call * 0.6) + g * 0.25 * sin(a + q), 0, q * (0.38 + slide * (0.75 + sin(t * 9) * 0.25) + g * (0.45 + 0.2 * q * r) + flap * (0.9 + sin(p.s * 22) * 0.6) + call * 0.5)).add('flipper', k).pop();
    if (slide > 0.05) for (const q of pair) b.add('paw', BEAK, q * 0.08, 0, -0.06, 0.055 * slide, 0.035 * slide, 0.07 * slide, 1.2 + sin(t * 9 + q) * 0.4); b.pop().pop();
    if (slide < 0.95) for (const q of pair) { const f = foot({ ...p, go: g }, q > 0 ? 0 : 0.5, 0.045, 0.045); b.add('paw', BEAK, q * 0.085, 0.034 + f[1] + jump * 0.6, 0.075 + f[0], 0.064, 0.034, 0.088, f[1] * -6); }
  }
  /* cinnamon roll snail. c: its sugar icing */
  function snail(b, c, t, p = STILL) {
    const k = fur('#ffe6c8'), sugar = icing(mix(c, '#ffffff', 0.55)), roll = GOLD, spice = baked('#7a3a16'), g = p.go, a = p.step * TAU, e = sin(a), hide = does(p, 'hide'), peek = hide * smooth(1 - Math.abs(frac(p.s * 0.55) - 0.5) * 5) * 0.35, h = hide - peek, long = 1 + g * e * 0.16 - h * 0.42;
    b.push(0, 0, h * -0.02).add('slug', k, 0, 0, 0, 1, 1 - g * e * 0.12, long);
    const X = [0, 0.155 - h * 0.05, 0.05 + 0.135 * long - h * 0.1 + g * 0.02 * e], sway = gaze(p, sin(t * 0.8) * 0.4, 0.9) * (1 - h); limb(b, k, [0, 0.05, 0.09 * long], X, 0.055 * (1 - h * 0.4)); b.push(...X, 0.05 - g * 0.1 * e, sway, sin(t * 1.3) * 0.08, 1 - h * 0.45).add('snailHead', k); look(b, 'snailHead', 0.012, 0.045, 0.02, t, { grin: 0.8, wide: 1.5, happy: h > 0.5 });
    for (const q of pair) { const l = 0.1 * (1 - h * 0.85) * (1 - 0.35 * bump(frac(t * 0.17 + q * 0.21) * 6)); b.push(q * 0.04, 0.07, 0.005, 0.12 + sin(t * 1.7 + q) * 0.18, 0, -q * (0.34 + sin(t * 1.3 + q * 2) * 0.14)).add('post', k, 0, 0, 0, 0.012, l, 0.012).add('ball', roll, 0, l + 0.01, 0, 0.026).pop(); } b.pop();
    b.push(0, 0.245 - h * 0.075 + g * 0.012 * cos(a), -0.06 - g * 0.03 * sin(a + 0.9), -0.12 - g * 0.09 * cos(a) + h * 0.1, 0, sin(t * 1.4) * 0.03 + (h > 0.4 ? sin(t * 17) * 0.03 * (1 - peek * 2) : 0), 1.42, 1.24, 1.24).add('shell', roll).add('swirl', spice).add('swirl-', spice).add('caketop', sugar, 0, 0.1, 0, 0.092, 0.115, 0.145); strew(b, [[0.5, 1], [2.4, 1], [-0.8, 1.1], [3.6, 0.95]], [0, 0.132, 0], [0.07, 0.085, 0.11], 0.017, SPRINKLE, 0.4); b.pop().pop();
  }
  /* melon bread frog: a bun with a sugar crust in squares, cut open for cream. The cut is its mouth */
  function frog(b, t, p = STILL) {
    const shell = baked('#a9cf58'), line = baked('#e9f0b0'), k = fur('#8fc452'), A = p.air, croak = does(p, 'croak'), look_ = does(p, 'look'), open = croak * Math.max(0, sin(p.s * 6)) * 0.5 + A * 0.12, sq = 1 - p.crouch * 0.3 + A * 0.12, puff = 1 + sin(t * 6) * 0.03 + croak * Math.max(0, -sin(p.s * 6)) * 0.22, y = A * 0.62, pitch = p.lift * 0.6 * Math.min(1, A * 3);
    b.push(0, y + 0.02, 0, -pitch, gaze(p, look_ * sin(p.s * 1.9) * 0.6, 0.8)).push(0, 0, 0, 0, 0, 0, 1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)).add('bun', GOLD, 0, 0.09, 0, 0.172, 0.085, 0.167, PI).add('disc', CREAMY, 0, 0.075, 0, 0.17 * puff, 0.05, 0.165 * puff);
    b.push(0, 0.112, -0.13, -open - 0.03).add('bun', shell, 0, 0, 0.13, 0.178, 0.12, 0.172).add('lattice', line, 0, 0.002, 0.13, 0.183, 0.128, 0.177); strew(b, [[2.4, 0.9], [-2.2, 1.05], [3.1, 0.6], [1.7, 0.7], [-1.6, 0.65]], [0, 0, 0.13], [0.176, 0.12, 0.17], 0.013, [SUGAR]); for (const q of pair) { b.add('paw', k, q * 0.082, 0.1, 0.185, 0.06, 0.06, 0.058); b.push(q * 0.088, 0.108, 0.232, 0, q * 0.3); if ((t * 0.27 + 0.4) % 1 < 0.035 || croak > 0.7) b.add('lid', INK, 0, -0.008, 0.018, 0.03, 0.03, 0.022); else b.add('dome', INK, 0, 0, 0, 0.038, 0.042, 0.022).add('dome', WHITE, 0.012, 0.016, 0.017, 0.013).add('dome', WHITE, -0.011, -0.014, 0.019, 0.006); b.pop().add('ball', BLUSH, q * 0.118, 0.038, 0.24, 0.032, 0.02, 0.018); } b.add('smile', INK, 0, 0.045, 0.298, 0.034, 0.03, 0.02).pop().pop().pop();
    for (const q of pair) { const v = Math.min(1, A * 2.5), F = blend([q * 0.11, 0.024, 0.115], [q * 0.12, y + 0.06 + pitch * 0.1, 0.16], v), B = blend([q * 0.165, 0.024, 0.0], [q * 0.1, y - 0.02 - pitch * 0.18, -0.16 - 0.16 * Math.max(0, p.lift) + 0.14 * Math.max(0, -p.lift)], v); limb(b, k, [q * 0.09, y + 0.07, 0.07], F, 0.026); b.add('paw', k, ...F, 0.04, 0.024, 0.05); limb(b, k, [q * 0.12, y + 0.07, -0.06], B, 0.038); b.add('paw', k, q * lerp(0.15, 0.115, v), y + 0.07, -0.07, 0.05, 0.055, 0.08, -pitch).add('paw', k, ...B, 0.045, 0.024, 0.07); }
  }
  /* layer cake whale: sponge, cream, sponge, cream, and icing that runs down its side */
  /* What whales do: 'spout' a high fountain, 'breach' (leap out and turn head over heels), 'roll' along their length, 'slap' the
     tail, 'wave' with a fin while lying on one side, 'peek' (stand upright and look round), 'sing', 'dive'. Each takes ACT seconds */
  const ACT = 5, TRICKS = ['breach', 'spout', 'slap', 'wave', 'peek', 'roll', 'sing', 'dive', 'breach', 'spout'];
  const whaleNow = (seed, t, acts = TRICKS) => now(seed, t, 8.5, ACT, acts);
  function whale(b, t, p = STILL) {
    const u = Math.min(1, p.s / ACT), go = smooth((u - 0.12) / 0.62), breach = does(p, 'breach'), spout = does(p, 'spout'), slap = does(p, 'slap'), wave = does(p, 'wave'), peek = does(p, 'peek'), sing = does(p, 'sing'), dive = does(p, 'dive'), spin = does(p, 'roll'), hop = breach * bump((u - 0.06) / 0.74), dry = 1 - Math.min(1, breach + spin + peek + wave + dive + (slap + sing) * 2), thump = slap * sin(p.s * 5.5);
    b.push(0, hop * 1.9 + peek * 0.5 - dive * bump(u) * 1.7, 0, -(p.act === 'breach' ? go * TAU : 0) - peek * 1.15 + slap * 0.38 + dive * sin(u * TAU) * 0.75, peek * sin(p.s * 1.5) * 0.7, (p.act === 'roll' ? go * TAU : 0) - wave * 0.95 + sing * sin(p.s * 2.4) * 0.14);
    const blue = icing('#7db6f5'), sponge = baked('#eeb35c'), pink = baked('#f58fa6'), w = icing('#fff6e6'), s = i => sin(t * 1.5 - i * 0.85), D = (m, y, h, k = 1) => b.add('disc', m, 0, y, 0.1, 0.97 * k, h, 1.14 * k);
    b.push(0, s(-0.6) * 0.06, 0, -s(0) * 0.07, 0, sin(t * 0.7) * 0.09).add('ball', w, 0, -0.5, 0.1, 0.86, 0.24, 1.0); D(sponge, -0.6, 0.27); D(w, -0.34, 0.13, 1.025); D(pink, -0.22, 0.27); D(w, 0.04, 0.13, 1.025); D(sponge, 0.16, 0.25); b.add('caketop', blue, 0, 0.21, 0.1, 0.98, 0.4, 1.15);
    b.push(0, 0.0, -0.68, s(1) * 0.13 + 0.12 + thump * 0.22 - peek * 0.3).add('tail1', blue, 0, 0, 0, 0.85, 0.85, 1).add('ring', w, 0, 0.01, -0.36, 0.41, 0.6, 0.41, PI / 2).push(0, 0.03, -0.55, s(2) * 0.24 + 0.16 + thump * 0.34 - peek * 0.25 + dive * 0.3).add('tail2', blue).push(0, 0.05, -0.5, s(3) * 0.42 + 0.1 + thump * 0.4).add('fluke', blue).pop().pop().pop();
    for (const q of pair) b.push(q * 0.86, -0.25, 0.35, sin(t * 1.5 + 0.6) * 0.3, q * 0.15, -q * (0.35 + sin(t * 1.5) * 0.4 * (1 - wave) - breach * 0.9 - spin * 0.5) + (q > 0 ? wave * (0.95 + sin(p.s * 6) * 0.45) : 0)).add(side('fin', q), blue).pop();
    look(b, 'cake', -0.02, 0.4, 0.145, t, { mouth: 0, wide: 1.42, low: 1.5, happy: (breach > 0.5 && u > 0.2 && u < 0.7) || sing > 0.6 }); const sung = sing * (0.55 + 0.45 * sin(p.s * 4.8)); on(b, 'cake', 0, -0.16, q => { if (sung > 0.12) q.add('paw', JAM('#8a2440'), 0, 0, 0, 0.11 * sung + 0.03, 0.15 * sung, 0.05); else q.add('smile', INK, 0, 0.06, 0.02, 0.15, 0.12, 0.09); });
    if (sing > 0.02) for (let i = 0; i < 3; i++) { const v = frac(p.s * 0.42 + i / 3), x = (i % 2 ? 1 : -1) * (0.35 + v * 0.75) + sin(v * 7 + i) * 0.1, k = bump(v) ** 0.5 * sing, m = paint(['#ff6f91', '#ffd35c', '#5cd0c0', '#8f9bff'][i], { rough: 0.35, coat: 0.7, soft: 0.5 }); b.push(x, 0.1 + v * 1.3, 1.35 + v * 0.4, 0, 0, sin(v * 9) * 0.25, k).add('paw', m, 0, 0, 0, 0.1, 0.075, 0.06, 0, 0, 0.3).add('twig', m, 0.085, 0.16, 0, 0.036, 0.16, 0.036).add('paw', m, 0.14, 0.28, 0, 0.075, 0.03, 0.03, 0, 0, -0.5).pop(); } /* notes */
    /* cream and strawberries round the top, candles in the middle */
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39, x = sin(a) * 0.7, z = 0.1 + cos(a) * 0.84; b.add('dollop', w, x, 0.58, z, 0.19, 0.25, 0.19); if (i % 2) b.add('berry', RED, x, 0.72, z, 0.13, 0.13, 0.13); }
    const f = 1 + sin(t * 17) * 0.12; [[0, 0.02, '#ff8fae'], [0.24, -0.16, '#ffd35c'], [-0.24, -0.16, '#5cd0c0']].forEach(([x, z, c], i) => b.add('post', icing(c), x, 0.58, z, 0.05, 0.36, 0.05).add('drop', glow('#ffb347', 3.5), x, 0.97, z, 0.065 * f, 0.1 / f, 0.065 * f, 0, 0, sin(t * 5 + i) * 0.12)); for (let i = 0; i < 8; i++) b.add('sprinkle', SPRINKLE[i % 5], sin(i * 2.4) * 0.46, 0.615, 0.1 + cos(i * 2.4) * 0.55, 0.03, 0.075, 0.03, 1.4, i * 1.7);
    /* it blows cream and sprinkles */
const gush = Math.max(Math.min(1, Math.max(0, sin(t * 0.9) * 3 + 1.2)) * dry * (1 - spout), 0), jet = spout * smooth((p.s - 0.4) * 2), N = spout > 0.02 ? 15 : 9; if (gush + jet > 0.02) for (let i = 0; i < N; i++) { const v = frac(t * (spout > 0.02 ? 0.8 : 0.55) + i / N), a = i * 2.4, big = Math.max(gush, jet), r = v * (0.34 + jet * 0.5), y = 0.62 + sin(v * 2.5) * (0.85 + jet * 1.25); if (i % 3) b.add('sprinkle', SPRINKLE[i % 5], sin(a) * r, y, 0.5 + cos(a) * r, 0.05 * big, 0.09 * big, 0.05 * big, t * 3 + i, 0, i); else b.add('paw', w, sin(a) * r * 0.6, y, 0.5 + cos(a) * r * 0.6, (0.11 + jet * 0.05) * bump(v) * big); } b.pop().pop();
    /* crumbs of cream where it leaps, lands and slaps */
    const burst = (v, x, z, y) => { if (v > 0 && v < 1) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = 0.35 + v * 1.0, q = smooth(v * 8) * (1 - v); b.add(i % 2 ? 'paw' : 'sprinkle', i % 2 ? w : SPRINKLE[i % 5], x + sin(a) * r, y + bump(v) * 0.55, z + cos(a) * r, 0.13 * q, (i % 2 ? 0.13 : 0.2) * q, 0.13 * q, i, 0, i); } };
    if (breach) { burst(p.s / 1.1 - 0.15, 0, 0, -0.5); burst((p.s - 3.7) / 1.2, 0, 0, -0.5); } if (slap) { const q = (p.s * 5.5 - PI * 1.5) / TAU; if (q > 0) burst(frac(q) * 1.3, 0, -1.9, 0.1); }
  }
  /* chocolate chip muffin owl, perched: a paper cup, and a head that rose over its edge */
  function owl(b, t, p = STILL) {
    const k = GOLD, w = CRUMB, d = BROWN, chip = CHOC, q0 = frac(t / 7), fluff = bump(q0 * 5), hoot = frac(t / 7 + 0.5) < 0.24 ? Math.abs(sin(t * 5)) : 0, turn = gaze(p, glance(t, 0.2, 1.7, 0.13, 1.7), 1.9), shut = t % 4 < 0.15;
    b.push(0, 0, 0, 0, sin(t * 0.8) * 0.05, sin(t * 1.1) * 0.03 + fluff * sin(t * 30) * 0.06, 1 + fluff * 0.08, 1 + sin(t * 2.3) * 0.015 - hoot * 0.04, 1 + fluff * 0.08).add('cup', paint('#ff8f7a', { rough: 0.75, soft: 0.4 }), 0, 0, 0, 0.212, 0.31, 0.2).add('ring', CREAMY, 0, 0.292, 0, 0.206, 0.12, 0.194); b.add('heart', CREAMY, 0, 0.15, 0.172, 0.055, 0.055, 0.03, -0.18);
    for (const q of pair) b.push(q * 0.195, 0.32, -0.01, 0.1, 0, q * (0.12 + fluff * (0.7 + sin(t * 24) * 0.3))).add('sideWing', d, 0, -0.02, 0, 1.1, 1.7, 0.95).pop();
    b.pop();
    b.push(0, 0.37 - hoot * 0.025, 0.005, hoot * 0.16 + glance(t, 0.5, 2.3, 0.12, 0.12), turn, glance(t, 0.8, 1.9, 0.12, 0.42)).add('lid2', d, 0, -0.075, 0, 0.262, 0.17, 0.25).add('owlHead', k).add('lid2', d, 0, 0.06, -0.04, 0.206, 0.168, 0.178, -0.12).add('owlFace', w);
    for (const q of pair) { on(b, 'owlFace', q * 0.082, 0.045, z => shut ? z.add('lid', INK, 0, -0.01, 0.006, 0.045, 0.045, 0.03) : z.add('dome', INK, 0, 0, 0, 0.054, 0.062, 0.022).add('dome', WHITE, 0.018, 0.024, 0.017, 0.02).add('dome', WHITE, -0.016, -0.02, 0.02, 0.009), 0.7); on(b, 'owlFace', q * 0.13, -0.03, z => z.add('dome', BLUSH, 0, 0, 0, 0.034, 0.02, 0.008)); }
    b.add('beak', BEAK, 0, 0.002, 0.175, 0.9, 0.9 + hoot * 0.7, 0.9, 0.5); for (const [a, h] of [[0.3, 1.2], [-0.8, 0.9], [2.2, 0.8], [-2.6, 0.6], [3.4, 1]]) b.add('paw', chip, sin(a) * cos(h) * 0.212, 0.06 + sin(h) * 0.168, -0.04 + cos(a) * cos(h) * 0.185, 0.03); for (const a of [0.9, -0.75, 1.9, -1.8, 2.8, -2.7]) b.add('paw', chip, sin(a) * 0.255, -0.025, cos(a) * 0.243, 0.028); b.pop(); for (const q of pair) b.add('paw', BEAK, q * 0.07, 0.015, 0.13, 0.04, 0.028, 0.05);
  }
  /* pizza mouse: a slice on its back, the crust behind, cheese running off it, ears of pepperoni */
  function mouse(b, i, t, p = STILL) {
    const k = baked('#f6c768'), hot = fruit('#c8402c'), melt = icing(i % 2 ? '#ffdf70' : '#ffc63c'), g = p.go, a = p.step * TAU, nib = does(p, 'nibble'), sniff = does(p, 'sniff'), sit = Math.max(nib, sniff * 0.8), H = [0, 0.125 + g * 0.014 * Math.abs(sin(a)), -0.05], pitch = sit * 0.85 + g * 0.09 * sin(a * 2);
    b.push(...H, -pitch, g * 0.09 * sin(a), 0).push(0, 0, 0, 0, 0, 0, 1, 1 + sin(t * 7) * 0.015, 1 + g * 0.06 * sin(a * 2)).add('mouseBody', k).push(0, 0.082, -0.07, -0.06, 0, 0, 1.36).add('pizza', GOLD, 0, 0, 0, 0.235, 0.02, 0.25).add('melt', melt, 0, 0.026, 0.008, 0.218, 0.017, 0.232).add('bean', BROWN, 0, 0.022, -0.138, 0.085, 0.19, 0.085, 0, 0, PI / 2);
    for (const [x, z, r] of [[-0.075, -0.06, 0.05], [0.08, -0.045, 0.047], [0.004, 0.055, 0.05]]) b.add('disc', hot, x, 0.034, z, r, 0.02, r); b.add('leaf', LEAF, 0.02, 0.055, -0.075, 0.1, 0.085, 0.3, -1.45, 0.5).pop().pop().pop();
    const C = tilted(H, pitch, 0.03, 0.12), nod = nib * (0.25 + sin(p.s * 19) * 0.06) - sniff * (0.3 + sin(p.s * 11) * 0.09), turn = gaze(p, glance(t, i * 0.31 + 0.1, 0.9, 0.14, 0.8) * (1 - g * 0.8) * (1 - nib), 1.1);
    b.push(0, C[1] + 0.04 + sit * 0.05, C[2] + 0.02 - sit * 0.02, nod, turn, glance(t, i + 0.6, 1.4, 0.15, 0.2)).add('mouseHead', k); look(b, 'mouseHead', 0.022, 0.058, 0.026, t, { grin: 0.5, mouth: 2.9, wide: 1.5, low: 1.5 }); b.add('ball', PINK, 0, -0.027 + sin(t * 15) * 0.004, 0.16, 0.021, 0.018, 0.016);
    for (const q of pair) { const tw = bump(frac(t * 0.4 + q * 0.23) * 7); b.push(q * 0.088, 0.078, -0.03, -0.1 - g * 0.25, -q * (0.25 + tw * 0.4), -q * (0.42 + tw * 0.2)).add('roundEar', hot).add('roundIn', fruit('#ff9c84')).pop(); } b.pop();
    if (nib > 0.05) b.add('butter', melt, 0, C[1] + 0.005, C[2] + 0.15, 0.55 * nib, 1.1 * nib, 0.55 * nib, 0.2, sin(p.s * 6) * 0.4);
    for (const q of pair) { const f = foot(p, q > 0 ? 0 : 0.5, 0.045, 0.04), r = foot(p, q > 0 ? 0.5 : 0, 0.045, 0.035), F = blend([q * 0.06, 0.02 + f[1], 0.07 + f[0]], [q * 0.045, C[1] + 0.015, C[2] + 0.115], sit); limb(b, k, [q * 0.06, C[1] - 0.03, C[2] - 0.02], F, 0.022); b.add('paw', PINK, ...F, 0.028, 0.022, 0.036); b.add('paw', PINK, q * 0.08, 0.022 + r[1], -0.08 + r[0], 0.034, 0.022, 0.056); }
    b.push(0, 0.12, -0.2); links(b, 5, 0.062, 0.02, GOLD, BROWN, j => [(j ? 0.12 : 0.1) + sin(t * 4 - j * 0.9) * 0.14, sin(t * (4 + g * 5) - j * 0.8) * (0.16 + j * 0.06)]); b.pop();
  }
  /* berry pie jellyfish: glowing jam under a lattice of dough, a crimped rim, twists of pastry below. A quick squeeze, then slowly wide again */
  function jelly(b, i, t) {
    const u = frac(t * 0.5 + i * 0.37), z = u < 0.28 ? smooth(u / 0.28) : 1 - smooth((u - 0.28) / 0.72), p = 1.1 - z * 0.24, rise = sin((u - 0.12) * TAU) * 0.07, col = ['#ff5f86', '#8f7bff', '#ff9a3d'][i % 3], c = paint(col, { rough: 0.15, coat: 1, soft: 1, glow: 0.6 });
    b.push(0, rise, 0, sin(t * 0.9 + i) * 0.12, 0, cos(t * 0.7 + i) * 0.12).add('bell', c, 0, 0, 0, 0.33 * p, 0.36 / p, 0.33 * p).add('lattice', GOLD, 0, 0.004, 0, 0.342 * p, 0.375 / p, 0.342 * p).add('crimp', BROWN, 0, 0.0, 0, 0.335 * p, 0.4, 0.335 * p); M.face(b, 0.12, 0.335 * p, 0.23, { tilt: -0.25 }); 
    b.add('dollop', CREAMY, 0, 0.345 / p, 0, 0.11, 0.1, 0.11); cherry(b, 0, 0.345 / p + 0.1, 0, 0.05);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, l = k % 2 ? 0.5 : 0.36, lag = smooth(1 - Math.abs(frac(u - 0.14) - 0.3) * 3); b.push(sin(a) * 0.17 * p, 0.03, cos(a) * 0.17 * p, cos(a) * (0.32 - lag * 0.5) + sin(t * 2 + k) * 0.12, 0, -sin(a) * (0.32 - lag * 0.5) + cos(t * 1.7 + k) * 0.12).add('arm', k % 2 ? c : GOLD, 0, 0, 0, 0.95, l * (0.9 + lag * 0.35), 0.95, 0, a).pop(); } b.pop();
  }
  /* Brioche bird: a fluted brioche with its round top for a head. Its wings are broad cookies in one piece, the feathers iced in the
     colour c, with a golden half laid over the shoulder. open: how far the wings are spread; closed they lie along its sides. f: how far
     they are raised, g: how much they twist, fan: how wide the tail is */
  function brioche(b, c, t, { head, open, f, g, fan, tail, happy = false }) {
    const dip = icing(c);
    b.add('brioche', EGGWASH).add('paw', CRUMB, 0, -0.032, 0.02, 0.118, 0.1, 0.125).push(0, 0.02, -0.125, tail, PI / 2).add('fan', dip, 0, 0, 0, 0.17, 0.17, 0.17 * fan).add('fan', GOLD, 0, 0.004, 0, 0.115, 0.2, 0.115 * fan).pop();
    for (const q of pair) { const k = q > 0 ? 'wing' : 'wing-', L = lerp(0.265, 0.36, open), W = lerp(0.3, 0.4, open); /* closed: turned back along the body, upright, front edge up */
      b.push(q * lerp(0.128, 0.085, open), lerp(0.03, 0.05, open), lerp(0.055, 0.03, open), 0, 0, q * f * open).push(0, 0, 0, 0, q * lerp(PI / 2 + 0.12, 0.2, open), 0).push(0, 0, 0, -1.4 * (1 - open) + g * 0.3 * open).add(k, dip, 0, 0, 0, L, 0.2, W).add(k, EGGWASH, 0, 0, 0.02 * open, L * 0.62, 0.42, W * 0.66).pop().pop().pop(); }
    b.push(...head).add('paw', EGGWASH, 0, 0, 0, 0.11, 0.103, 0.104).add('icecap', dip, 0, 0, 0, 0.114, 0.109, 0.109, -0.22).add('beak', BEAK, 0, -0.016, 0.094, 1.05).add('dollop', dip, 0, 0.092, -0.03, 0.036, 0.07, 0.036, -0.5); look(b, 'birdHead', 0.016, 0.058, 0.03, t, { mouth: 0, wide: 1.42, happy }); b.pop();
  }
  /* on the wing: it beats them a few times, then sails. The outer half of a wing follows the inner one */
  function bird(b, c, t, glide) {
    const q0 = frac(t * 0.23 + c.charCodeAt(3) * 0.17), power = glide ? 0.12 : 1 - smooth((q0 - 0.55) / 0.08) * smooth((1 - q0) / 0.08) * 0.9, w = t * 13;
    b.push(0, -sin(w - 0.4) * 0.035 * power, 0, -0.1 * power, 0, sin(t * 1.3) * 0.16); brioche(b, c, t, { open: 1, f: sin(w) * 0.75 * power + 0.16, g: sin(w - 1) * 0.65 * power + 0.06, fan: 1.15, tail: 0.1 + sin(w - 0.8) * 0.14 * power, head: [0, 0.085, 0.125, 0.1 * power + sin(w - 0.6) * 0.05 * power, glance(t, c.charCodeAt(2) * 0.13, 1.7, 0.16, 0.45)] }); b.pop();
  }
  /* the same bird on the ground: it hops about and picks up crumbs */
  function sparrow(b, c, t, p = STILL) {
    const peck = does(p, 'peck'), prim = does(p, 'preen'), sing = does(p, 'chirp'), flap = does(p, 'flap'), A = p.air, j = frac(p.s * 2.6), jab = peck * (frac(p.s * 0.45) < 0.7 ? bump(j / 0.45) : 0), beat = sin(p.s * 24), trill = sing * Math.max(0, sin(p.s * 17)) * bump(frac(p.s * 0.8) * 1.4), y = A * 0.13 + flap * Math.abs(sin(p.s * 6)) * 0.07, low = p.crouch * 0.03 + peck * 0.02;
    const H = 0.19 + y - low, pitch = 0.42 - peck * 0.75 + sing * 0.18 + p.lift * 0.25 * Math.min(1, A * 4) - jab * 0.12, quick = c.charCodeAt(1) * 0.07 + c.charCodeAt(4) * 0.11, open = Math.max(flap, 0.35 * Math.min(1, A * 3));
    b.push(0, H, 0, -pitch, 0, sin(t * 1.4) * 0.03 + prim * 0.1).push(0, 0, 0, 0, 0, 0, 1, 1 + sin(t * 3.4) * 0.018 + trill * 0.03, 1);
    brioche(b, c, t + quick, { open, f: flap * (0.35 + beat * 0.8) + A * 0.5, g: flap * sin(p.s * 24 - 1) * 0.6, fan: 0.75 + flap * 0.5 + p.lift * 0.2 * Math.min(1, A * 4), tail: -0.12 + bump(frac(t * 0.6 + quick) * 5) * 0.3 + peck * 0.2, happy: prim > 0.6 || sing > 0.6,
      head: [prim * 0.03, 0.115 - peck * 0.03, 0.09 + peck * 0.04, pitch * 0.85 + peck * 0.55 + jab * 0.45 - sing * 0.35 - trill * 0.2 + prim * 0.3, gaze(p, glance(t, quick, 0.9, 0.12, 0.9) * (1 - peck) * (1 - prim) * (1 - sing), 1.1) + prim * (2.0 + sin(p.s * 10) * 0.12), glance(t, quick + 0.3, 1.4, 0.1, 0.35) * (1 - peck) * (1 - prim)] }); b.pop().pop();
    for (const q of pair) { const up = Math.min(1, A * 3), F = [q * 0.055, 0.014 + y * 0.8 + up * 0.02, 0.02 - up * 0.03 * p.lift]; limb(b, BEAK, [q * 0.05, H - 0.07, 0], [F[0], F[1] + 0.01, F[2]], 0.012); b.add('toes', BEAK, ...F, 0.9, 1, 0.9, up * 0.7); }
  }
  /* palmier moth: its wings are curled puff pastry (in some countries that is called a butterfly), sugar shining in c */
  function moth(b, c, t, lit) {
    const m = lit ? glow(c, 1.3) : paint(c, { rough: 0.3, coat: 0.8, soft: 1 }), roll = paint('#e8a44c', { rough: 0.6, coat: 0.5, soft: 0.8, layer: 'skin', scale: 2.2, glow: lit ? 0.35 : 0 }), light = paint(mix(c, '#ffffff', 0.6), { rough: 0.3, soft: 1, glow: lit ? 0.9 : 0.15 }), body = BROWN, w = t * 14, f = sin(w) * 0.75 + 0.35, g = sin(w - 0.9) * 0.6 + 0.3;
    b.push(sin(t * 3.7) * 0.03, -sin(w - 0.3) * 0.028 + sin(t * 2.9) * 0.03, 0, sin(t * 2.3) * 0.15 - 0.1, 0, sin(t * 3.1) * 0.14);
    for (const q of pair) b.push(q * 0.03, 0.02, 0.02, 0, 0, q * f).add('heart', m, q * 0.13, 0, 0.055, 0.095, 0.1, 0.03, PI / 2, q * -1.05).add('palmier', roll, q * 0.13, 0, 0.055, 0.125, 0.12, 0.125, 0, q * 1.05).pop().push(q * 0.03, 0.01, -0.03, 0, 0, q * g).add('palmier', roll, q * 0.1, 0, -0.06, 0.088, 0.09, 0.088, 0, q * 1.95).pop();
    b.add('ball', body, 0, 0.01, 0.02, 0.05, 0.048, 0.062).add('paw', GOLD, 0, 0.005, -0.06, 0.038, 0.036, 0.05).add('paw', body, 0, 0, -0.115, 0.028, 0.027, 0.042); for (const q of pair) b.add('post', body, q * 0.02, 0.045, 0.05, 0.005, 0.08, 0.005, 0.5 + sin(t * 9) * 0.1, 0, -q * 0.45).add('dot', light, q * 0.056, 0.118, 0.088, 0.015).add('dot', INK, q * 0.024, 0.018, 0.074, 0.013, 0.017, 0.009).add('dot', WHITE, q * 0.024 + 0.004, 0.025, 0.081, 0.005); b.pop();
  }
  /* croissant crab. It walks sideways, so its body is turned a quarter to the way it goes. Its claws are small croissants */
  function crab(b, i, t, p = STILL) {
    const pale = i % 2 ? GOLD : baked('#eeb055'), top = i % 2 ? DARK : BROWN, g = p.go, a = p.step * TAU, snap = does(p, 'snap'), dance = does(p, 'dance'), wave = does(p, 'wave'), beat = sin(p.s * 8), y = 0.13 + g * 0.01 * cos(a * 2) + dance * Math.abs(beat) * 0.045 - snap * 0.015;
    b.push(0, 0, 0, 0, -PI / 2).push(dance * beat * 0.035, y, 0, g * 0.03 * sin(a) - 0.06, dance * beat * 0.12, g * 0.07 * sin(a) + dance * beat * 0.14).push(0, 0, -0.1, 0, 0, 0, 1, 1 + sin(t * 2.6) * 0.02, 1).add('croissant', pale, 0, 0, 0, 0.2, 0.22, 0.2).add('croissant', top, 0, 0.018, -0.006, 0.197, 0.216, 0.197).pop();
    /* the face is on the thick middle, the eyes on stalks */
    for (const q of pair) { const e = [q * 0.056, 0.17 + 0.012 * sin(t * 3 + q), 0.045], look2 = gaze(p, glance(t, i * 0.37 + 0.1, 1.5, 0.14, 0.7), 0.9) * 0.4; limb(b, pale, [q * 0.045, 0.07, 0.03], e, 0.013); b.push(...e, -0.1, look2).add('paw', CREAMY, 0, 0.012, 0, 0.042); if (frac(t * 0.23 + i * 0.3) < 0.035) b.add('lid', INK, 0, 0, 0.034, 0.026, 0.026, 0.02); else b.add('dome', INK, 0, 0.012, 0.024, 0.029, 0.033, 0.022).add('dome', WHITE, 0.009, 0.024, 0.041, 0.01); b.pop().add('dome', BLUSH, q * 0.078, 0.012, 0.158, 0.026, 0.016, 0.01); }
    b.add('smile', INK, 0, 0.022, 0.176, 0.024, 0.024, 0.02);
    for (const q of pair) { const up = Math.max(snap * 0.7, wave * (q > 0 ? 1 : 0), dance * (0.5 + 0.5 * beat * q)), bite = snap * Math.max(0, sin(p.s * 11 + q)) + wave * (q > 0 ? Math.max(0, sin(p.s * 6)) : 0) + 0.12 * Math.max(0, sin(t * 1.9 + q)), S = [q * 0.19, 0.02, 0.05], K = [q * (0.285 + up * 0.02 + wave * (q > 0 ? sin(p.s * 6) * 0.05 : 0)), 0.03 + up * 0.19, 0.17 - up * 0.07]; limb(b, pale, S, K, 0.024);
      b.push(...K, -0.2 - up * 0.7, q * (-0.35 + up * 0.3)).push(0, 0, 0.055, 0, PI, 0, 1 - bite * 0.22, 1, 1 + bite * 0.12).add('claw', top, 0, 0, 0, 0.08, 0.115, 0.088).pop().pop(); }
    b.pop();
    for (const q of pair) for (let k = 0; k < 3; k++) { const f = foot(p, (k + (q > 0 ? 0 : 1.5)) / 3, 0.055, 0.04), F = [q * (0.235 - Math.abs(k - 1) * 0.02) + f[0], 0.014 + f[1] + dance * Math.max(0, beat * q) * 0.03, -0.02 - (k - 1) * 0.085], n = [q * 0.215 + f[0] * 0.5, 0.105 + f[1] * 0.6, F[2] + 0.005]; limb(b, pale, [q * 0.12, y - 0.02, -0.03 - (k - 1) * 0.05], n, 0.017, 'twig'); limb(b, top, n, F, 0.0135, 'twig'); } b.pop();
  }
  /* Nacho dragon, full grown. A plate of spicy nachos: body, neck and tail one long red chilli with its green cap at the back of the
     head, jalapenos for horns, wings of tortilla chip with melted cheese and jalapeno slices, chips down its back, cheese on its chest.
     It stands on four legs. fly: how much it is on the wing, 0 to 1. It breathes fire, with a puff of smoke before and after */
  const CHILLI = fruit('#e2261f'), DEEP = fruit('#a5161b'), CHIP = baked('#e39a38'), CHIPTIP = baked('#c9702a'), STEM = fruit('#4a9a3f'), JALAPENO = fruit('#5fae3a'), PALE = fruit('#d6eb9a'), CHEESE = icing('#ffd429');
  const bend = (A, B, C, D, n) => Array.from({ length: n + 1 }, (_, k) => { const u = k / n, v = 1 - u; return A.map((_, q) => v * v * v * A[q] + 3 * v * v * u * B[q] + 3 * v * u * u * C[q] + u * u * u * D[q]); }), blendAll = (P, Q, k) => P.map((a, i) => blend(a, Q[i], k));
  function dragon(b, i, t, p = STILL, fly = 0) {
    const g = p.go * (1 - fly), a = p.step * TAU, fire = does(p, 'fire'), flap = does(p, 'flap'), stretch = does(p, 'stretch'), yawn = Math.max(does(p, 'yawn'), stretch * 0.7), shake = does(p, 'shake') * sin(p.s * 24), sleep = Math.max(p.sleep, does(p, 'sleep')), lie = Math.max(p.lie, sleep), roar = fire * smooth(p.s * 2 - 0.6), breath = sin(t * 1.7) * (0.004 + sleep * 0.016), beat = lerp(sin(t * 8), sin(t * 4.5), fly) * (1 - p.glide * 0.85), wide = Math.max(fly, flap, stretch);
    const H = [g * 0.012 * sin(a), g * 0.01 * Math.abs(cos(a)) + fly * (0.02 - beat * 0.05) - lie * 0.105 - stretch * 0.03, 0], at = q => [H[0] + q[0], H[1] + q[1], H[2] + q[2]], turn = gaze(p, glance(t, i * 0.37 + 0.3, 2.6, 0.3, 0.55) * (1 - g * 0.7) * (1 - fire) * (1 - fly * 0.6) * (1 - sleep), 0.9) + shake * 0.35;
    b.push(...H, 0, 0, g * 0.04 * sin(a) + shake * 0.14).push(0, breath * (1 - sleep), 0, 0, 0, 0, 1 + breath * 2, 1, 1).add('drBody', CHILLI);
    for (let k = 0; k < 4; k++) b.add('paw', CHEESE, 0, 0.165 + k * 0.05, 0.158 + k * 0.02 - (k > 2 ? 0.018 : 0), 0.078 - Math.abs(k - 1.5) * 0.008, 0.034, 0.075, 0.5 - k * 0.12); b.pop().pop();
    /* neck and tail: curves of short round pieces, thinner and thinner. Chips stand along the outside, cheese lies along the throat */
    const neck = bend(...blendAll(blendAll(blendAll([[0, 0.32, 0.15], [0, 0.44, 0.34], [turn * 0.03, 0.56, 0.12], [turn * 0.07, 0.68 + yawn * 0.03, 0.27]], [[0, 0.32, 0.15], [0, 0.42, 0.33], [0, 0.55, 0.25], [0, 0.6, 0.4]], Math.max(roar, 0)), [[0, 0.31, 0.15], [0, 0.35, 0.32], [turn * 0.05, 0.45, 0.4], [turn * 0.1, 0.45, 0.58]], fly), [[0, 0.31, 0.15], [0.02, 0.33, 0.44], [0.34, 0.27, 0.52], [0.43, 0.18, 0.25]], sleep), 7).map(at); /* asleep: nose to tail, like a cat */
    const sway = sin(t * 1.3) * 0.05 + g * 0.05 * sin(a), tail = bend(...blendAll(blendAll([[0, 0.24, -0.2], [0, 0.1, -0.46], [0.24 + sway, -0.02, -0.72], [0.46 + sway * 2, 0.2 + sin(t * 1.7) * 0.03, -0.5]], [[0, 0.25, -0.2], [sway, 0.24, -0.45], [-sway * 2, 0.2 + beat * 0.03, -0.7], [sway * 3, 0.27 + beat * 0.06, -0.98]], fly), [[0, 0.24, -0.2], [0.02, 0.13, -0.56], [0.46, 0.14, -0.62], [0.52, 0.15, -0.12]], sleep), 11).map(at);
    const dir = (P, k) => { const A = P[Math.max(0, k - 1)], B = P[Math.min(P.length - 1, k + 1)], d = [0, 1, 2].map(q => B[q] - A[q]), l = Math.hypot(...d); return d.map(v => v / l); };
    neck.forEach((P, k) => { const r = 0.086 - k * 0.0048, d = dir(neck, k); if (k < 7) limb(b, CHILLI, P, neck[k + 1], r); if (k) b.add('paw', CHEESE, P[0], P[1] - d[2] * r * 0.55, P[2] + d[1] * r * 0.55, r * 0.74, 0.034, r * 0.72, Math.atan2(d[2], d[1])); if (k && k < 7) b.add('spike', k % 2 ? CHIP : CHIPTIP, P[0], P[1] + d[2] * r * 0.8, P[2] - d[1] * r * 0.8, 0.019, 0.066, 0.036, Math.atan2(-d[1], d[2])); });
    tail.forEach((P, k) => { const r = 0.088 * (1 - k / 12) ** 0.85 + 0.008; if (k < 11) limb(b, k > 8 ? DEEP : CHILLI, P, tail[k + 1], r); if (k < 9) b.add('spike', k % 2 ? CHIP : CHIPTIP, P[0], P[1] + r * 0.8, P[2], 0.02 - k * 0.001, 0.07 - k * 0.0045, 0.038 - k * 0.002, -0.45); });
    { const d = dir(tail, 11), P = tail[11]; b.add('spike', DEEP, ...P, 0.02, 0.085, 0.02, Math.atan2(Math.hypot(d[0], d[2]), d[1]), Math.atan2(d[0], d[2])); }
    for (let k = 0; k < 3; k++) b.add('spike', k % 2 ? CHIP : CHIPTIP, H[0], H[1] + 0.385 - k * 0.03, 0.05 - k * 0.105, 0.021, 0.085, 0.046, -0.4);
    /* a wing: a great chip on a chilli arm, its fingers spread, cheese run down from the front edge */
    for (const q of pair) { const up = lerp(0.78 + sin(t * 1.1 + q) * 0.03 + flap * (beat * 0.45 - 0.35) - stretch * 0.35 + lie * 0.1 + shake * q * 0.25, 0.12 + beat * 0.6 + p.glide * 0.1, fly), S = lerp(0.62, 0.86, wide), n = q > 0 ? 'chip' : 'chip-';
      b.push(H[0] + q * 0.085, H[1] + 0.34, 0.06, lerp(0.35, 0, wide), q * (lerp(0.5, 0.08, wide) + lie * 0.2 + sleep * 0.35), q * (up - sleep * 1.05)).add(n, CHIP, 0, 0, 0, S, 0.24, S).add(n, CHEESE, q * 0.01, 0, 0.03 * S, S * 0.66, 0.42, S * 0.56);
      limb(b, CHILLI, [0, 0, 0.06 * S], [q * 0.45 * S, 0.005, 0.24 * S], 0.026); limb(b, CHILLI, [q * 0.45 * S, 0.005, 0.24 * S], [q * 0.94 * S, 0, -0.01 * S], 0.017); b.add('spike', CHIPTIP, q * 0.46 * S, 0.01, 0.26 * S, 0.016, 0.06, 0.016, 0.9);
      for (const [x, z] of [[0.66, -0.36], [0.33, -0.44]]) limb(b, CHIPTIP, [q * 0.47 * S, 0, 0.22 * S], [q * x * S, 0, z * S], 0.009);
      for (const [x, z, r] of [[0.28, 0.02, 0.05], [0.52, -0.06, 0.044], [0.3, -0.2, 0.04]]) b.add('paw', JALAPENO, q * x * S, 0, z * S, r, 0.03, r).add('paw', PALE, q * x * S, 0, z * S, r * 0.68, 0.034, r * 0.68); b.pop(); }
    /* head: a long snout with a jaw of its own, heavy brows, the cap and stem of the chilli swept back between the horns */
    const gape = Math.max(roar, yawn * 0.9) * (1 - sleep), N = neck[7]; b.push(N[0], N[1] + 0.02, N[2] + 0.02, 0.16 - roar * 0.2 - yawn * 0.4 - fire * (1 - smooth(p.s * 2 - 0.6)) * 0.3 - fly * 0.1 - stretch * 0.25, turn + sleep * 2.75, glance(t, i + 0.2, 2.9, 0.3, 0.08) * (1 - sleep) + shake * 0.5, 1.18).add('drHead', CHILLI).add('sepal', STEM, 0, 0.022, -0.052, 0.088, 0.07, 0.088, -1.25).add('stem', STEM, 0, 0.035, -0.09, 0.075, 0.13, 0.075, -1.0);
    for (const q of pair) { b.push(q * 0.046, 0.05, -0.02, -0.75, 0, -q * 0.35).add('horn', JALAPENO, 0, 0, 0, 0.19).pop(); b.add('spike', CHIP, q * 0.075, -0.012, -0.03, 0.018, 0.075, 0.03, -1.1, 0, -q * 0.75).add('spike', CHIPTIP, q * 0.07, -0.045, -0.02, 0.015, 0.055, 0.024, -1.3, 0, -q * 0.9);
      on(b, 'drHead', q * 0.026, 0.01, k => k.add('dot', INK, 0, 0, 0, 0.0075)); }
    look(b, 'drHead', 0.018, 0.052, 0.021, t + i, { mouth: 0, cheeks: false, happy: yawn > 0.5 || sleep > 0.5 });
    for (const q of pair) on(b, 'drHead', q * 0.047, 0.036, k => k.add('paw', DEEP, 0, 0.002, -0.002, 0.03, 0.009, 0.013, 0, 0, q * 0.4));
    b.push(0, -0.04, 0.005, 0.06 + gape * 0.55).add('drJaw', CHILLI).add('spike', CHIP, 0, -0.01, 0.14, 0.014, 0.05, 0.016, 2.7); if (gape > 0.05) b.add('paw', DEEP, 0, 0.012, 0.09, 0.032, 0.012, 0.075); for (const q of pair) b.add('spike', WHITE, q * 0.03, 0.01, 0.15, 0.007, 0.024, 0.007); b.pop(); for (const q of pair) for (const z of [0.12, 0.17]) b.add('spike', WHITE, q * (z > 0.15 ? 0.03 : 0.042), -0.032, z, 0.007, 0.024, 0.007, PI);
    if (roar > 0.02) for (let k = 0; k < 9; k++) { const u = frac(t * 1.7 + k / 9), r = (0.025 + u * 0.095) * roar * (1 - u * u * 0.6), v = 0.2 + u * 0.5 * roar; b.add('drop', glow(k % 3 === 0 ? '#fff0a0' : k % 3 === 1 ? '#ffb02e' : '#ff5a1c', 3.6 - u * 1.6), sin(k * 2.4) * u * 0.06, -0.04 - u * 0.12 + cos(k * 2.4) * u * 0.05, v, r, r * 1.7, r, PI / 2); }
    else if (fire) { const u = frac(t * 0.8); if (u < 0.6) for (const q of pair) b.add('paw', SUGAR, q * (0.03 + u * 0.05), 0.02 + u * 0.24, 0.2 + u * 0.04, 0.035 * bump(u / 0.6)); }
    b.pop();
    if (sleep > 0.5) for (let k = 0; k < 3; k++) { const u = frac(t * 0.27 + k / 3); b.add('paw', SUGAR, N[0] - 0.05 + sin(u * 5) * 0.03, N[1] + 0.06 + u * 0.42, N[2] - 0.14, (0.014 + u * 0.03) * smooth(u * 5) * smooth((1 - u) * 4) * (sleep * 2 - 1)); } /* it snores little clouds */
    /* four legs; in the air they are drawn up, and lying down the front ones reach forward */
    for (const q of pair) for (const e of [1, -1]) { const f = foot(p, (q > 0 ? 0 : 0.5) + (e > 0 ? 0 : 0.5), 0.062, 0.05), z0 = e > 0 ? 0.12 : -0.17, A = [H[0] + q * 0.09, H[1] + 0.2, z0], F = blend([q * 0.108, 0.036 + f[1], z0 + 0.02 + f[0]], [H[0] + q * 0.085, H[1] + 0.12, z0 - 0.16], fly); F[2] += lie * (e > 0 ? 0.12 : 0.09); F[0] += q * lie * 0.035; const K = blend(A, F, 0.5); K[2] += e > 0 ? -0.045 : 0.05; K[0] += q * (0.015 + lie * 0.05); K[1] += lie * 0.03;
      limb(b, CHILLI, A, K, e > 0 ? 0.045 : 0.052); limb(b, CHILLI, K, [F[0], F[1] + 0.01, F[2]], 0.034); b.add('drPaw', CHILLI, ...F, 1, 1, 1, fly * 1.2); }
  }
  /* not an animal, but it has a face too: a chubby toy plane */
  function glider(b, i, t) {
    const k = fur(i ? '#ff9db4' : '#7fc4f0'), w = fur('#fff4e4'), y = fur('#ffd35c');
    b.push(0, 0, 0, sin(t * 1.4) * 0.12, 0, sin(t * 2) * 0.22).add('plane', k).add('deck', w, 0, 0.12, 0, 1, 0.3, 1).add('deck', w, 0, -0.07, 0, 0.92, 0.3, 1); look(b, 'plane', 0.035, 0.052, 0.024, t, { grin: 0.7 });
    b.add('ball', y, 0, -0.012, 0.19, 0.026).push(0, -0.012, 0.2, 0, 0, t * 16); for (const q of pair) b.add('ball', y, 0, q * 0.07, 0, 0.022, 0.06, 0.01); b.pop().pop();
  }
  /* how each one walks, for an animal of size 1. The strides fit the feet above */
  const WALK = {
    sparrow: { hop: 0.2, leap: 0.34, rest: 2.6, acts: ['peck', 'peck', 'preen', 'chirp', 'flap'] }, hen: { pace: 0.3, gait: 0.22, rest: 3.2, acts: ['peck', 'peck', 'scratch', 'flap', 'preen'] }, penguin: { pace: 0.24, gait: 0.18, rest: 2.4, acts: ['flap', 'bow', 'call'] },
    crab: { pace: 0.34, gait: 0.22, rest: 2.6, acts: ['snap', 'dance', 'wave'] }, mouse: { pace: 0.55, gait: 0.18, rest: 2.4, acts: ['nibble', 'sniff', 'nibble'] }, snail: { pace: 0.045, gait: 0.09, rest: 3.4, acts: ['hide', ''] }, hopper: { hop: 0.42, leap: 0.52, rest: 2.8, acts: ['up', 'groom', 'nibble'] }, frog: { hop: 0.5, leap: 0.75, rest: 2.6, acts: ['croak', 'look'] },
    dragon: { pace: 0.3, gait: 0.248, rest: 3.6, acts: ['fire', 'flap', 'yawn', 'stretch', 'shake', 'sleep'] }
  };
  /* A whole day of a big animal that flies, in a loop: what it does, one thing after the other. plan: [what, seconds]; 'walk' takes as long as it
     needs from A to B, where it also lies down; 'fly' starts at B and lands on A, and between it follows air(0 to 1). In the air it
     breathes fire, glides and rolls over once. Gives where it is, where it looks, and its pose */
  function day(t, o) {
    const far = Math.hypot(o.B[0] - o.A[0], o.B[2] - o.A[2]), w0 = WALK.dragon, W = { ...w0, pace: w0.pace * o.s, gait: w0.gait * o.s }, plan = o.plan.map(([k, l]) => [k, k === 'walk' ? far / W.pace + EASE : l]), T = plan.reduce((n, q) => n + q[1], 0), w = ((t % T) + T) % T;
    let n = 0, at = 0, d = 0; while (w >= at + plan[n][1] && n < plan.length - 1) { d = d || (plan[n][0] === 'walk' ? 1 : 0); at += plan[n][1]; n++; }
    const [what, len] = plan[n], u = w - at, ease = (q, v) => smooth(u / q) * smooth((len - u) / (v || q)); let p = { ...STILL }, pos, yaw = o.yaw, pitch = 0, roll = 0, fly = 0;
    if (what === 'walk') { W.T = TURN + len + w0.rest; [d, p] = stretch(u + TURN, far, W, 0); }
    else { p.s = u; p.e = ease(0.45); if (['fire', 'yawn', 'flap', 'stretch', 'shake'].includes(what)) p.act = what; if (what === 'spin') { p.go = ease(0.4) * 0.6; p.step = u * 1.1; yaw += TAU * smooth(u / len); } }
    if (what === 'lie' || what === 'sleep') { let a = n, z = n; const low = k => k === 'lie' || k === 'sleep'; while (a && low(plan[a - 1][0])) a--; while (z < plan.length - 1 && low(plan[z + 1][0])) z++; const sum = (i, j) => plan.slice(i, j).reduce((m, q) => m + q[1], 0); p.lie = smooth((u + sum(a, n)) / 1.2) * smooth((len - u + sum(n + 1, z + 1)) / 1.2); if (what === 'sleep') p.sleep = ease(1.5); }
    if (what !== 'fly') pos = o.A.map((v, i) => lerp(v, o.B[i], d));
    else {
      const place = v => { const G = v < len / 2 ? o.B : o.A, P = o.air(v / len), e = Math.min(v, len - v), k = smooth((e - 0.5) / 4.5), h = smooth(e / 3.2); return [lerp(G[0], P[0], k), lerp(G[1], P[1], h), lerp(G[2], P[2], k)]; };
      const dir = v => { const a = place(v - 0.05), b = place(v + 0.05); return Math.atan2(b[0] - a[0], b[2] - a[2]); }, v = Math.max(0.7, Math.min(len - 0.7, u)), q = dir(v), near = x => Math.atan2(sin(x), cos(x)), mid = smooth((Math.min(u, len - u) - 0.6) / 2.6);
      pos = place(u); yaw += near(q - o.yaw) * mid; const bank = near(dir(Math.min(len - 0.7, v + 0.15)) - dir(Math.max(0.7, v - 0.15))) / 0.3; roll = -Math.max(-0.5, Math.min(0.5, bank * 0.6)) * mid; pitch = Math.max(-0.4, Math.min(0.5, (place(u + 0.05)[1] - place(u - 0.05)[1]) * 1.6)) * mid;
      fly = smooth(u / 1.1) * smooth((len - u) / 1.1); const show = (a, l) => { const x = u - a * len; return x > 0 && x < l ? x : 0; }; let x;
      if (x = show(0.3, 3.2) || show(0.74, 3)) { p.act = 'fire'; p.s = x; p.e = smooth(x / 0.4) * smooth(((show(0.3, 3.2) ? 3.2 : 3) - x) / 0.4); } if (x = show(0.55, 1.7)) roll += TAU * smooth(x / 1.7); p.glide = Math.max(0, sin(u * 0.9)) ** 2 * smooth((Math.min(u, len - u) - 3) / 2);
    }
    return { at: pos, yaw, pitch, roll, fly, p, what };
  }
  const walk = (k, s, more) => { const o = { ...WALK[k], ...more }; for (const q of ['pace', 'gait', 'hop']) if (o[q]) o[q] *= s; return o; };
  root.MSC.Critters = { CLAY, CUPS, WALK, STILL, walk, day, whaleNow, wander, perch, now, foot, smooth, animals: { bird, sparrow, moth, hopper, duck, penguin, snail, frog, whale, owl, mouse, jelly, hen, crab, glider, dragon } };
})(typeof window !== 'undefined' ? window : globalThis);
