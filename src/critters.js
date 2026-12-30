/* Midnight Snack Club - the animals. Drawn in the manner of the chefs: one soft round body, a big head, large shiny
   eyes, rosy cheeks. Every body is modelled from lumps of clay (Models.sculpt). All look towards +z and stand on y 0;
   what flies or swims has its middle there. */
(function (root) {
  'use strict';
  const M = root.MSC.Models, { paint, glow, INK, WHITE, BLUSH, mix, sculpt, shape, clay, tube, coarse } = M, TAU = Math.PI * 2;
  const fur = (c, o) => paint(c, { rough: 0.55, coat: 0.45, soft: 0.6, ...o }), PINK = fur('#ff9db4'), CREAM = '#fff4e4', BEAK = fur('#ffae42'), pair = [-1, 1];
  const twin = (x, ...r) => [[x, ...r], [-x, ...r]];

  /* ---------- the clay ---------- */
  const CLAY = {
    bunny: [[0, 0.15, -0.06, 0.155, 0.14, 0.17], ...twin(0.1, 0.09, -0.09, 0.075, 0.085, 0.105, 0.05), [0, 0.345, 0.06, 0.175, 0.155, 0.155, 0.07], ...twin(0.075, 0.29, 0.13, 0.075, 0.065, 0.07, 0.05)],
    muzzle: [...twin(0.028, 0, 0, 0.045, 0.036, 0.03, 0.02)],
    ear: [[0, 0.16, 0, 0.052, 0.17, 0.032]], earIn: [[0, 0.16, 0.014, 0.03, 0.125, 0.024]],
    cat: [[0, 0.17, -0.07, 0.125, 0.125, 0.17], [0, 0.355, 0.11, 0.18, 0.145, 0.145, 0.07], ...twin(0.085, 0.3, 0.16, 0.08, 0.065, 0.075, 0.05), ...pair.map(s => ({ a: [s * 0.1, 0.43, 0.1], b: [s * 0.135, 0.545, 0.095], ra: 0.055, rb: 0.012, k: 0.035 }))],
    catSit: [[0, 0.15, -0.05, 0.15, 0.15, 0.15], [0, 0.24, 0, 0.115, 0.13, 0.11, 0.06], [0, 0.42, 0.06, 0.18, 0.145, 0.145, 0.07], ...twin(0.085, 0.365, 0.11, 0.08, 0.065, 0.075, 0.05), ...pair.map(s => ({ a: [s * 0.1, 0.495, 0.05], b: [s * 0.135, 0.61, 0.045], ra: 0.055, rb: 0.012, k: 0.035 }))],
    tail: [{ a: [0, 0, 0], b: [0, 0.12, -0.12], ra: 0.036, rb: 0.038 }, { a: [0, 0.12, -0.12], b: [0, 0.27, -0.11], ra: 0.038, rb: 0.042 }, { a: [0, 0.27, -0.11], b: [0, 0.36, -0.03], ra: 0.042, rb: 0.036 }],
    penguin: [[0, 0.21, 0, 0.195, 0.205, 0.175], [0, 0.415, 0.015, 0.175, 0.155, 0.16, 0.1], { a: [0, 0.08, -0.13], b: [0, 0.06, -0.21], ra: 0.05, rb: 0.018, k: 0.05 }],
    bib: [[0, 0.2, 0.045, 0.15, 0.165, 0.147], ...twin(0.068, 0.405, 0.062, 0.086, 0.09, 0.122, 0.05)],
    flipper: [[0, -0.12, 0, 0.032, 0.14, 0.07]],
    beak: [{ a: [0, 0, 0], b: [0, -0.006, 0.055], ra: 0.036, rb: 0.01 }],
    duck: [[0, 0.075, -0.03, 0.175, 0.12, 0.225], { a: [0, 0.12, -0.18], b: [0, 0.225, -0.31], ra: 0.075, rb: 0.018, k: 0.07 }, [0, 0.29, 0.115, 0.145, 0.135, 0.138, 0.07], { a: [0, 0.4, 0.1], b: [0, 0.47, 0.06], ra: 0.03, rb: 0.012, k: 0.03 }],
    bill: [[0, 0, 0.03, 0.062, 0.02, 0.05], [0, 0.014, 0, 0.045, 0.028, 0.04, 0.02]],
    sideWing: [[0, 0, 0, 0.032, 0.075, 0.13], { a: [0, 0.01, -0.09], b: [0, 0.045, -0.17], ra: 0.036, rb: 0.012, k: 0.05 }],
    bird: [[0, -0.005, -0.02, 0.15, 0.135, 0.17], [0, 0.075, 0.09, 0.132, 0.122, 0.118, 0.08], { a: [0, 0.18, 0.08], b: [0, 0.255, 0.03], ra: 0.028, rb: 0.01, k: 0.03 }],
    birdBib: [[0, -0.045, 0.045, 0.118, 0.103, 0.135]],
    fan: [{ a: [0, 0, 0], b: [0, 0.03, -0.17], ra: 0.03, rb: 0.03 }, ...pair.map(s => ({ a: [0, 0, 0], b: [s * 0.07, 0.03, -0.15], ra: 0.03, rb: 0.028, k: 0.03 }))],
    wing: [[0.12, 0, 0.01, 0.14, 0.022, 0.085], [0.24, 0, -0.03, 0.1, 0.018, 0.06, 0.05], [0.16, 0, -0.08, 0.075, 0.016, 0.06, 0.03], [0.08, 0, -0.08, 0.06, 0.016, 0.055, 0.03]],
    hen: [[0, 0.17, -0.02, 0.165, 0.145, 0.175], { a: [0, 0.2, 0.05], b: [0, 0.35, 0.085], ra: 0.11, rb: 0.105, k: 0.06 }, ...[-0.055, 0, 0.055].map((x, i) => ({ a: [x * 0.6, 0.22, -0.13], b: [x * 1.5, i === 1 ? 0.41 : 0.36, -0.23], ra: 0.06, rb: 0.034, k: 0.04 }))],
    comb: [[0, 0, 0.045, 0.024, 0.034, 0.03], [0, 0.018, 0, 0.026, 0.045, 0.034, 0.02], [0, 0, -0.045, 0.022, 0.032, 0.03, 0.02]],
    frog: [[0, 0.105, -0.03, 0.17, 0.105, 0.16], [0, 0.165, 0.045, 0.185, 0.105, 0.135, 0.06], ...twin(0.1, 0.262, 0.05, 0.068, 0.066, 0.064, 0.035)],
    frogBib: [[0, 0.085, 0.05, 0.13, 0.075, 0.125]], thigh: [[0, 0, 0, 0.058, 0.066, 0.1], [0.012, -0.045, 0.07, 0.055, 0.022, 0.075, 0.03]],
    slug: [{ a: [0, 0.028, -0.3], b: [0, 0.05, -0.02], ra: 0.016, rb: 0.062 }, [0, 0.042, 0.06, 0.085, 0.046, 0.15, 0.05], [0, 0.155, 0.185, 0.1, 0.095, 0.092, 0.07]],
    mouse: [[0, 0.11, -0.07, 0.125, 0.11, 0.15], [0, 0.17, 0.08, 0.13, 0.115, 0.12, 0.06], { a: [0, 0.145, 0.15], b: [0, 0.14, 0.215], ra: 0.05, rb: 0.024, k: 0.05 }],
    roundEar: [[0, 0.065, 0, 0.085, 0.085, 0.024]], roundIn: [[0, 0.062, 0.012, 0.058, 0.058, 0.02]],
    owl: [[0, 0.23, 0, 0.215, 0.235, 0.19], [0, 0.4, 0.015, 0.2, 0.15, 0.17, 0.1], ...pair.map(s => ({ a: [s * 0.12, 0.49, 0.03], b: [s * 0.185, 0.6, 0.02], ra: 0.055, rb: 0.014, k: 0.05 }))],
    owlFace: twin(0.086, 0.4, 0.07, 0.1, 0.105, 0.118, 0.03), owlBib: [[0, 0.17, 0.05, 0.15, 0.145, 0.15]],
    whale: [[0, 0, 0.15, 0.95, 0.75, 1.15], { a: [0, 0.02, -0.5], b: [0, 0.3, -1.55], ra: 0.56, rb: 0.15, k: 0.35 }],
    whaleBib: [[0, -0.13, 0.22, 0.86, 0.655, 1.125], { a: [0, -0.12, -0.5], b: [0, 0.1, -1.1], ra: 0.46, rb: 0.16, k: 0.3 }],
    fluke: pair.map(s => ({ a: [0, 0, 0], b: [s * 0.55, 0.05, -0.38], ra: 0.17, rb: 0.13, k: 0.12 })),
    fin: [[0.38, 0, -0.08, 0.46, 0.085, 0.24], [0.62, 0, -0.18, 0.24, 0.07, 0.17, 0.1]],
    upper: [[0.36, 0, 0.26, 0.4, 0.035, 0.32], [0.62, 0, 0.42, 0.24, 0.03, 0.22, 0.1]], lower: [[0.3, 0, -0.26, 0.3, 0.035, 0.27]],
    plane: [{ a: [0, 0, 0.06], b: [0, 0.05, -0.34], ra: 0.125, rb: 0.04 }, { a: [0, 0.05, -0.3], b: [0, 0.17, -0.36], ra: 0.035, rb: 0.035, k: 0.04 }, ...pair.map(s => ({ a: [0, 0.05, -0.32], b: [s * 0.12, 0.055, -0.34], ra: 0.035, rb: 0.032, k: 0.03 }))],
    deck: [{ a: [-0.33, 0, 0], b: [0.33, 0, 0], ra: 0.075, rb: 0.075 }],
    pupa: [{ a: [0, 0, -0.12], b: [0, 0.01, 0.05], ra: 0.026, rb: 0.036 }, [0, 0.025, 0.095, 0.052, 0.05, 0.05, 0.02]]
  };
  /* left wings and fins: the right ones, mirrored */
  for (const k of ['wing', 'fin', 'upper', 'lower']) CLAY[k + '-'] = CLAY[k].map(l => [-l[0], ...l.slice(1)]);
  const side = (k, q) => q < 0 ? k + '-' : k;
  const fine = { whale: 34, whaleBib: 34, muzzle: 20, penguin: 24, owl: 24, wing: 20, upper: 18, slug: 28 }, SMALL = new Set(['deck', 'muzzle', 'ear', 'earIn', 'flipper', 'beak', 'bill', 'fan', 'sideWing', 'comb', 'thigh', 'roundEar', 'roundIn', 'pupa', 'lower', 'birdBib', 'frogBib']);
  for (const k in CLAY) shape(k, () => sculpt(CLAY[k], fine[k.replace('-', '')] || (SMALL.has(k.replace('-', '')) ? 14 : 22), /^(wing|upper|lower)/.test(k) ? 0.3 : 1));
  /* a snail's shell: a tube wound up tighter and tighter, its middle standing out on both sides */
  shape('shell', () => { const n = coarse(46); return tube(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * TAU * 2.35 - 2.2, r = 0.125 * (1 - u) ** 1.15; return [0, Math.cos(a) * r, -Math.sin(a) * r]; }), t => 0.02 + 0.078 * (1 - t * 0.35), coarse(12)); });
  /* a jellyfish's bell with a frilled edge, and one of its arms */
  shape('bell', () => { const P = M.spline([[0, 1], [0.45, 0.93], [0.82, 0.62], [1, 0.22], [1.02, 0], [0.9, -0.1], [0.6, 0.02], [0, 0.12]], coarse(4)), seg = coarse(40); return M.finish(...M.grid(P.length, seg, (i, j) => { const a = j / seg * TAU, [r, y] = P[i], k = Math.max(0, 1 - Math.abs(y) / 0.4) * Math.min(1, r * 2), q = r * (1 + 0.06 * k * Math.cos(a * 8)); return [q * Math.sin(a), y - 0.05 * k * Math.cos(a * 8), q * Math.cos(a)]; }, true)); });
  shape('mouseTail', () => tube(M.spline([[0, 0], [0.02, -0.08], [0.02, -0.15], [0.1, -0.22], [0.19, -0.2], [0.23, -0.14]], coarse(4)).map(([y, z]) => [0, y, z]), t => 0.017 - 0.006 * t, coarse(8)));
  shape('arm', () => tube(Array.from({ length: coarse(13) }, (_, k) => k / (coarse(13) - 1) * 12).map(i => [Math.sin(i * 0.75) * 0.05 * (i / 12), -i / 12, Math.cos(i * 0.75) * 0.03 * (i / 12)]), t => 0.075 * (1 - t * 0.75), coarse(7)));

  /* ---------- where a point of the skin is, so eyes and cheeks sit on it whatever the shape ---------- */
  const spots = new Map();
  function skin(name, x, y) {
    const key = name + x.toFixed(3) + y.toFixed(3); let s = spots.get(key); if (s) return s;
    const f = clay(CLAY[name]); let z = 2; for (let k = 0; k < 90; k++) { const d = f(x, y, z); if (d < 5e-4) break; z -= Math.max(4e-4, d * 0.7); if (z < -2) { z = 0; break; } }
    const e = 2e-3, n = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...n) || 1; s = [z, Math.atan2(n[0], n[2]), -Math.asin(n[1] / l)]; spots.set(key, s); return s;
  }
  function on(b, name, x, y, f, turn = 1) { const [z, ry, rx] = skin(name, x, y); b.push(x, y, z, 0, ry * turn).push(0, 0, 0, rx * turn); f(b); b.pop().pop(); }
  /* y: how high the eyes are, gap: how far apart, s: how big. mouth: 0 for those with a beak */
  function look(b, name, y, gap, s, t, o = {}) {
    const shut = (t * 0.27 + gap * 7) % 1 < 0.035;
    for (const q of pair) {
      on(b, name, q * gap, y, k => { if (shut || o.happy) k.add('lid', INK, 0, -s * 0.2, s * 0.1, s * 0.8, s * 0.8, s * 0.6); else k.add('dome', INK, 0, 0, 0, s, s * 1.25, s * 0.5).add('dome', WHITE, s * 0.32, s * 0.48, s * 0.4, s * 0.36, s * 0.36, s * 0.2).add('dome', WHITE, -s * 0.3, -s * 0.42, s * 0.44, s * 0.17, s * 0.17, s * 0.1); }, 0.8);
      on(b, name, q * gap * (o.wide || 1.55), y - s * (o.low || 1.75), k => k.add('dome', BLUSH, 0, 0, 0, s * 0.95, s * 0.58, s * 0.24));
    }
    if (o.mouth !== 0) on(b, name, 0, y - s * (o.mouth || 1.5), k => k.add('smile', INK, 0, s * 0.3, s * 0.12, s * (o.grin || 0.62)));
  }
  const feet = (b, m, x, z, step, s = 0.05, l = 1.35) => { for (const q of pair) b.add('ball', m, q * x, s * 0.62 + Math.max(0, q * step) * s * 0.9, z + q * step * s * 1.2, s, s * 0.62, s * l); };

  /* ---------- the animals ---------- */
  function bird(b, c, t, glide) {
    const f = glide ? Math.sin(t * 2) * 0.15 + 0.15 : Math.sin(t * 11) * 0.7, k = fur(c), w = fur(mix(c, '#ffffff', 0.28));
    b.push(0, glide ? 0 : -Math.sin(t * 11) * 0.018, 0).add('bird', k).add('birdBib', fur(mix(c, '#ffffff', 0.72))).add('fan', w, 0, 0, -0.14).add('beak', BEAK, 0, 0.06, 0.195, 0.85); look(b, 'bird', 0.1, 0.062, 0.028, t, { mouth: 0, wide: 1.45 });
    for (const q of pair) b.push(q * 0.1, 0.03, -0.01, 0, 0, q * f).add(side('wing', q), w).pop(); b.pop();
  }
  function moth(b, c, t, lit) {
    const m = lit ? glow(c, 1.3) : paint(c, { rough: 0.6, soft: 1 }), d = paint('#fff6e0', { rough: 0.6, soft: 1, glow: lit ? 0.9 : 0.2 }), body = fur('#5a4668'), f = Math.sin(t * 14) * 0.75 + 0.35;
    for (const q of pair) b.push(q * 0.02, 0.01, 0, 0, 0, q * f, 0.24).add(side('upper', q), m).add(side('lower', q), m).add('dot', d, q * 0.55, 0.02, 0.36, 0.12, 0.04, 0.12).add('dot', d, q * 0.32, 0.02, -0.28, 0.09, 0.04, 0.09).pop();
    b.add('pupa', body); for (const q of pair) b.add('post', body, q * 0.02, 0.06, 0.11, 0.005, 0.08, 0.005, 0.5, 0, -q * 0.45).add('dot', m, q * 0.056, 0.13, 0.148, 0.015).add('dot', INK, q * 0.024, 0.035, 0.138, 0.014, 0.018, 0.008).add('dot', WHITE, q * 0.024 + 0.004, 0.042, 0.145, 0.005);
  }
  function hopper(b, c, t, ears) {
    const h = Math.abs(Math.sin(t * 4)), k = fur(c), w = fur(CREAM), v = Math.cos(t * 4);
    b.push(0, h * 0.24, 0, -v * 0.16, 0, 0, 1 / Math.sqrt(0.94 + h * 0.12), 0.94 + h * 0.12, 1).add('bunny', k).add('ball', w, 0, 0.16, -0.235, 0.075); look(b, 'bunny', 0.36, 0.078, 0.034, t, { mouth: 0 });
    on(b, 'bunny', 0, 0.292, q => q.add('muzzle', w).add('ball', PINK, 0, 0.026, 0.028, 0.02, 0.015, 0.014).add('smile', INK, 0, 0.0, 0.03, 0.018), 0.5);
    if (ears) for (const q of pair) b.push(q * 0.068, 0.46, 0.03, -0.28 - h * 0.35 + Math.sin(t * 3 + q) * 0.05, -q * 0.25, -q * 0.2).add('ear', k).add('earIn', PINK).pop();
    for (const q of pair) b.add('ball', w, q * 0.075, 0.032, 0.085 + v * 0.02, 0.043, 0.032, 0.06).add('ball', k, q * 0.105, 0.028, -0.03 - h * 0.05, 0.045, 0.03, 0.085); b.pop();
  }
  function duck(b, c, s, t) {
    const k = fur(c), w = fur(mix(c, '#ffffff', 0.35)); b.push(0, Math.sin(t * 2) * 0.014, 0, Math.sin(t * 1.7) * 0.05, 0, Math.sin(t * 2.3) * 0.04, s).add('duck', k).add('bill', BEAK, 0, 0.262, 0.235);
    for (const q of pair) b.add('sideWing', w, q * 0.165, 0.11, -0.05, 1, 1, 1, 0, q * 0.12, q * (0.12 + Math.max(0, Math.sin(t * 0.9)) ** 12 * 0.6)); look(b, 'duck', 0.32, 0.075, 0.031, t, { mouth: 0 }); b.pop();
  }
  function cat(b, c, t, sit) {
    const k = fur(c), w = fur(CREAM), dark = fur(mix(c, '#2a1a3a', 0.35)), g = sit ? 0 : Math.sin(t * 7), name = sit ? 'catSit' : 'cat', up = sit ? 0.065 : 0, fz = sit ? -0.05 : 0;
    b.push(0, sit ? 0 : Math.abs(g) * 0.014, 0).add(name, k); look(b, name, 0.375 + up, 0.083, 0.035, t, { mouth: 0 });
    on(b, name, 0, 0.312 + up, q => q.add('muzzle', w, 0, 0, 0, 1.05).add('ball', PINK, 0, 0.026, 0.029, 0.019, 0.014, 0.014).add('smile', INK, -0.0175, 0.009, 0.0365, 0.0175, 0.0175, 0.012).add('smile', INK, 0.0175, 0.009, 0.0365, 0.0175, 0.0175, 0.012), 0.5);
    for (const q of pair) b.add('earIn', PINK, q * 0.117, 0.44 + up, 0.13 + fz, 0.85, 0.36, 0.9, -0.05, 0, -q * 0.28); for (const x of [-0.045, 0, 0.045]) on(b, name, x, 0.462 + up - Math.abs(x) * 0.25, q => q.add('dome', dark, 0, 0, 0, 0.011, 0.03, 0.007));
    if (sit) { feet(b, w, 0.06, 0.1, 0, 0.05); b.add('ball', w, 0, 0.23, 0.035, 0.088, 0.105, 0.085); } else for (const [z, e] of [[0.06, 1], [-0.16, -1]]) feet(b, w, 0.075, z, g * e, 0.048);
    b.push(0, sit ? 0.08 : 0.2, sit ? -0.17 : -0.2, sit ? -0.5 : -0.1 + Math.sin(t * 2) * 0.08, sit ? 0.7 : 0, Math.sin(t * 1.6) * 0.3).add('tail', k).add('ball', w, 0, 0.365, -0.025, 0.041).pop(); b.pop();
  }
  function penguin(b, t, slide) {
    const r = Math.sin(t * 7), k = fur('#46508a'), w = fur('#ffffff');
    b.push(0, slide ? 0.17 : 0, slide ? -0.2 : 0, slide ? 1.35 : 0, 0, slide ? 0 : r * 0.12).add('penguin', k).add('bib', w); look(b, 'bib', 0.435, 0.07, 0.031, t, { mouth: 0, wide: 1.6 }); b.add('beak', BEAK, 0, 0.388, 0.172, 1.05);
    for (const q of pair) b.push(q * 0.18, 0.31, 0, 0, 0, q * (slide ? 1.1 : 0.42 + Math.abs(r) * 0.25)).add('flipper', k).pop(); if (slide) for (const q of pair) b.add('ball', BEAK, q * 0.08, 0, -0.06, 0.055, 0.035, 0.07, 1.2); else feet(b, BEAK, 0.085, 0.06, r, 0.058, 1.4); b.pop();
  }
  function snail(b, c, t) {
    const k = fur('#ffe6c8'), sh = paint(c, { rough: 0.25, coat: 1, soft: 0.8, glow: 0.25 }), e = Math.sin(t * 2);
    b.push(0, 0, 0, 0, 0, 0, 1, 1, 1 + e * 0.05).add('slug', k); look(b, 'slug', 0.165, 0.045, 0.019, t, { grin: 0.8, wide: 1.5 }); for (const q of pair) b.add('post', k, q * 0.04, 0.225, 0.19, 0.011, 0.1, 0.011, 0.1, 0, -q * (0.32 + e * 0.08)).add('ball', sh, q * 0.077, 0.33, 0.2, 0.024); b.pop();
    b.push(0, 0.205, -0.06, -0.12 + e * 0.03, 0, 0, 1.12, 1, 1).add('shell', sh); for (const q of pair) b.add('ball', paint(mix(c, '#ffffff', 0.45), { rough: 0.25, coat: 1, soft: 0.8, glow: 0.25 }), q * 0.055, 0, 0, 0.026, 0.045, 0.045); b.pop();
  }
  function frog(b, hop) {
    const k = fur('#86d65e'), w = fur('#eaffc8'), t = hop * 0.5; b.push(0, hop * 0.7, 0, -hop * 0.5).add('frog', k).add('frogBib', w);
    for (const q of pair) { on(b, 'frog', q * 0.103, 0.272, z => z.add('dome', INK, 0, 0, 0, 0.038, 0.042, 0.018).add('dome', WHITE, 0.012, 0.016, 0.014, 0.013).add('dome', WHITE, -0.011, -0.014, 0.016, 0.006), 0.6); on(b, 'frog', q * 0.135, 0.168, z => z.add('dome', BLUSH, 0, 0, 0, 0.032, 0.02, 0.008)); b.add('thigh', k, q * 0.155, 0.065 - t * 0.05, -0.08 - hop * 0.1, 1, 1, 1 + hop * 0.8, hop * 0.8, q * 0.35).add('ball', k, q * 0.105, 0.024, 0.115, 0.04, 0.024, 0.052); }
    on(b, 'frog', 0, 0.172, z => z.add('smile', INK, 0, 0.02, 0.003, 0.052, 0.04, 0.03)); b.pop();
  }
  function whale(b, t) {
    const k = paint('#8fb8f2', { rough: 0.4, coat: 0.8, soft: 0.7 }), w = paint('#f6faff', { rough: 0.5, coat: 0.4, soft: 0.7 }), s = Math.sin(t * 1.4);
    b.add('whale', k).add('whaleBib', w).push(0, 0.3, -1.5, s * 0.3 + 0.15).add('fluke', k).pop(); for (const q of pair) b.push(q * 0.72, -0.32, 0.35, 0, 0, -q * (0.4 + s * 0.28)).add(side('fin', q), k).pop();
    look(b, 'whale', 0.08, 0.5, 0.13, t, { mouth: 0, wide: 1.3, low: 1.5 }); on(b, 'whaleBib', 0, -0.12, q => q.add('smile', INK, 0, 0.06, 0.012, 0.15, 0.12, 0.09));
    for (let i = 0; i < 5; i++) { const u = (t * 0.5 + i / 5) % 1; b.add('ball', w, Math.sin(i * 2.4) * u * 0.22, 0.72 + Math.sin(u * 2.4) * 0.75, 0.25 + Math.cos(i * 2.4) * u * 0.22, 0.11 * Math.sin(u * Math.PI)); }
  }
  function owl(b, t) {
    const k = fur('#b48a62'), w = fur('#fbe8cc'), d = fur('#8f6a4a'), shut = t % 4 < 0.15; b.add('owl', k).add('owlFace', w).add('owlBib', w);
    for (const q of pair) { on(b, 'owlFace', q * 0.082, 0.405, z => shut ? z.add('lid', INK, 0, -0.01, 0.006, 0.045, 0.045, 0.03) : z.add('dome', INK, 0, 0, 0, 0.054, 0.062, 0.022).add('dome', WHITE, 0.018, 0.024, 0.017, 0.02).add('dome', WHITE, -0.016, -0.02, 0.02, 0.009), 0.7); on(b, 'owlFace', q * 0.13, 0.33, z => z.add('dome', BLUSH, 0, 0, 0, 0.034, 0.02, 0.008)); b.add('sideWing', d, q * 0.205, 0.24, -0.01, 1.1, 1.75, 0.85, 1.25, 0, q * 0.12).add('ball', BEAK, q * 0.07, 0.015, 0.13, 0.04, 0.028, 0.05); }
    b.add('beak', BEAK, 0, 0.362, 0.178, 0.9, 0.9, 0.9, 0.5); for (const [x, y] of [[-0.05, 0.2], [0.05, 0.2], [0, 0.14]]) on(b, 'owlBib', x, y, z => z.add('dome', d, 0, 0, 0, 0.02, 0.012, 0.006));
  }
  function mouse(b, i, t) {
    const k = fur(i ? '#e4dcf0' : '#c0b0d4'), g = Math.sin(t * 9); b.push(0, Math.abs(g) * 0.01, 0).add('mouse', k); look(b, 'mouse', 0.19, 0.058, 0.026, t, { grin: 0.5, mouth: 2.9, wide: 1.5, low: 1.5 }); b.add('ball', PINK, 0, 0.143, 0.24, 0.02, 0.017, 0.015);
    for (const q of pair) b.push(q * 0.085, 0.245, 0.05, -0.1, -q * 0.25, -q * 0.42).add('roundEar', k).add('roundIn', PINK).pop(); feet(b, PINK, 0.06, 0.07, g, 0.034); feet(b, PINK, 0.075, -0.13, -g, 0.036); b.push(0, 0.08, -0.2, 0, Math.sin(t * 5) * 0.35).add('mouseTail', PINK).pop(); b.pop();
  }
  function jelly(b, i, t) {
    const p = 1 + Math.sin(t * 2.4 + i) * 0.1, col = ['#9ff0e8', '#ffb0e0', '#c0b0ff'][i], c = paint(col, { rough: 0.15, coat: 1, soft: 1, glow: 0.7 }), d = paint(mix(col, '#ffffff', 0.45), { rough: 0.3, soft: 1, glow: 0.8 });
    b.add('bell', c, 0, 0, 0, 0.33 * p, 0.36 / p, 0.33 * p); M.face(b, 0.12, 0.335 * p, 0.23, { tilt: -0.25 }); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, l = k % 2 ? 0.5 : 0.36; b.push(Math.sin(a) * 0.17, 0.03, Math.cos(a) * 0.17, Math.sin(t * 2 + k) * 0.16, a + t * 0.2, Math.cos(t * 1.7 + k) * 0.16).add('arm', k % 2 ? c : d, 0, 0, 0, 0.75, l * (1 + (1 - p) * 1.5), 0.75).pop(); }
  }
  function hen(b, i, t) {
    const p = Math.max(0, Math.sin(t * 5 + i)) * (Math.sin(t * 0.7 + i * 2) > 0 ? 1 : 0), c = i % 2 ? '#fff6e6' : '#eba06a', k = fur(c), red = fur('#ff5f66');
    feet(b, BEAK, 0.06, 0.03, 0, 0.042, 1.5); for (const q of pair) b.add('post', BEAK, q * 0.06, 0.01, 0, 0.014, 0.09, 0.014);
    b.push(0, 0.07, 0, p * 0.75).add('hen', k).add('comb', red, 0, 0.45, 0.09).add('beak', BEAK, 0, 0.335, 0.175, 0.95).add('ball', red, 0, 0.275, 0.18, 0.02, 0.03, 0.018); look(b, 'hen', 0.37, 0.058, 0.026, t + i, { mouth: 0, wide: 1.35 }); for (const q of pair) b.add('sideWing', fur(mix(c, '#c96a4a', 0.35)), q * 0.158, 0.18, -0.03, 1, 1, 0.95, 0, q * 0.12, q * (0.1 + p * 0.3)); b.pop();
  }
  /* not an animal, but it has a face too: a chubby toy plane */
  function glider(b, i, t) {
    const k = fur(i ? '#ff9db4' : '#7fc4f0'), w = fur('#fff4e4'), y = fur('#ffd35c');
    b.push(0, 0, 0, 0, 0, Math.sin(t * 2) * 0.22).add('plane', k).add('deck', w, 0, 0.12, 0, 1, 0.3, 1).add('deck', w, 0, -0.07, 0, 0.92, 0.3, 1); look(b, 'plane', 0.035, 0.052, 0.024, t, { grin: 0.7 });
    b.add('ball', y, 0, -0.012, 0.19, 0.026).push(0, -0.012, 0.2, 0, 0, t * 16); for (const q of pair) b.add('ball', y, 0, q * 0.07, 0, 0.022, 0.06, 0.01); b.pop().pop();
  }
  root.MSC.Critters = { CLAY, bird, moth, hopper, duck, cat, penguin, snail, frog, whale, owl, mouse, jelly, hen, glider };
})(typeof window !== 'undefined' ? window : globalThis);
