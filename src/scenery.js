/* Bakery Rush - the world around each kitchen: land, plants, weather, creatures. No GL here. */
(function (root) {
  'use strict';
  const Town = root.MSC.Town, M = root.MSC.Models, { paint, glow, enamel, food, metal, box, face, seeded, mix, lin, toadstool, puff, raw, INK, WHITE } = M, TAU = Math.PI * 2;
  const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const rgb = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16)));

  /* ---------- noise ---------- */
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
  function fbm(x, y, n = 4) { let s = 0, a = 0.5, t = 0; for (let k = 0; k < n; k++) { s += a * noise(x + k * 17.3, y - k * 9.1); t += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / t; }

  /* ---------- extra meshes ---------- */
  function lumpy(seg, rows, f) {
    return M.finish(...M.grid(rows + 1, seg, (i, j) => { const a = i / rows * Math.PI, b = j / seg * TAU, d = [Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b)], r = f(d); return d.map(q => q * r); }, true));
  }
  const n3 = (d, k, s) => (noise(d[0] * k + s + d[2] * k * 0.7, d[1] * k + s * 1.7) + noise(d[2] * k + s * 2.1, d[1] * k - d[0] * k * 0.6 + s)) / 2;
  /* a bush, or a piece of a tree's crown: soft round puffs, like a head of broccoli */
  for (let s = 0; s < 3; s++) {
    const PUFFS = Array.from({ length: 11 }, (_, i) => { const y = 1 - (i + 0.5) / 5.5, r = Math.sqrt(1 - y * y), a = i * 2.39996 + s * 1.3; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    M.define('bush' + s, lumpy(18, 11, d => { let r = 0; for (const [x, y, z] of PUFFS) r += Math.exp(11 * (d[0] * x + d[1] * y + d[2] * z - 1)); return 0.9 + 0.13 * smooth((r - 0.1) / 1) + 0.04 * n3(d, 1.6, 5 + s * 9); }));
    M.define('rock' + s, lumpy(14, 8, d => 0.72 + 0.52 * n3(d, 1.25, 3 + s * 13)));
  }
  M.define('trunk', M.lathe([[0, 0], [1.7, 0], [1.15, 0.07], [0.86, 0.2], [0.72, 0.55], [0.55, 1], [0, 1]], { n: 2, seg: 11 }));
  /* one layer of a fir: a skirt with a soft, wavy hem. */
  const ring = (P, seg, f) => M.finish(...M.grid(P.length, seg, (i, j) => { const a = j / seg * TAU, [r, y] = f(P[i], a); return [r * Math.sin(a), y, r * Math.cos(a)]; }, true));
  M.define('skirt', ring(M.spline([[0, 0.12], [0.8, 0.0], [1, 0.05], [0.93, 0.17], [0.52, 0.56], [0.13, 0.95], [0, 1]], 2), 30, ([r, y], a) => [r * (1 + 0.05 * Math.cos(a * 5) * Math.min(1, r * 1.5)), y - 0.045 * Math.cos(a * 5) * smooth((0.4 - y) * 3) * Math.min(1, r * 2)]));
  /* A volcano, one high and one in radius: soft ridges, a thick rim and a deep bowl. Lava stands in the bowl (POOL), leaves it through
     notches in the rim and winds down in streams, each in a bed of its own. 'volcano' is the mountain, 'crater' the burnt inside of
     the bowl, 'lavacap' the pool and the streams */
  const POOL = 0.84, HILL = M.spline([[1.0, 0], [0.83, 0.1], [0.66, 0.27], [0.53, 0.5], [0.45, 0.72], [0.425, 0.86], [0.4, 0.94], [0.355, 0.975], [0.31, 0.95], [0.28, 0.87], [0.25, 0.79], [0.2, 0.76], [0, 0.75]], 3);
  const TOP = HILL.reduce((n, q, i) => q[1] > HILL[n][1] ? i : n, 0), STREAMS = [[0.35, 0.03, 0.078], [1.75, 0.4, 0.058], [2.9, 0.16, 0.07], [4.15, 0.46, 0.055], [5.3, 0.1, 0.072]]; /* which way, how far down, half as wide */
  const bed = (q, y) => q[0] + Math.sin(y * 7.5 + q[0] * 3) * 0.16 * smooth((0.9 - y) * 2.5), away = (a, c) => Math.atan2(Math.sin(a - c), Math.cos(a - c));
  const hill = ([r, y], a, i) => {
    let cut = 0; for (const q of STREAMS) cut = Math.max(cut, smooth(y > POOL ? 1.5 - Math.abs(away(a, bed(q, y))) * r / q[2] * 0.55 : 1.9 - Math.abs(away(a, bed(q, y))) * r / q[2]) * (i < TOP ? smooth((y - q[1] + 0.06) * 12) : 1));
    const rim = smooth((y - POOL) * 9), low = smooth((1 - y) * 1.6) * (i < TOP ? 1 : 0), R = r * (1 + low * (0.055 * Math.cos(a * 6 + Math.sin(a * 2)) + 0.03 * Math.cos(a * 11 + 2))) - (i < TOP ? cut * 0.022 : 0);
    return [R, y + rim * (0.022 * Math.cos(a * 4 + 0.6) + 0.014 * Math.cos(a * 7)) * (1 - cut) - Math.max(0, y - POOL + 0.012) * cut];
  };
  const around = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  M.define('volcano', M.finish(...M.grid(HILL.length, 72, (i, j) => { const a = j / 72 * TAU; return around(a, ...hill(HILL[i], a, i)); }, true)));
  M.define('crater', M.finish(...M.grid(HILL.length - TOP + 1, 72, (i, j) => { const a = j / 72 * TAU, n = TOP - 1 + i, [r, y] = hill(HILL[n], a, n); return around(a, r - (i ? 0.004 : 0.01), y + (i ? 0.007 : -0.012)); }, true)));
  M.define('lavacap', (() => {
    const pos = [], idx = [], add = ([P, I]) => { const n = pos.length / 3; for (const v of P) pos.push(v); for (const v of I) idx.push(v + n); };
    add(M.grid(4, 40, (i, j) => around(j / 40 * TAU, [0.3, 0.2, 0.1, 0][i], POOL - 0.002 + i * 0.003), true)); let first = HILL.length - 1; while (HILL[first][1] < POOL - 0.01) first--;
    for (const q of STREAMS) { let last = 0; while (HILL[last + 1][1] < q[1]) last++; const n = (first - last) * 2;
      add(M.grid(n + 1, 9, (i, j) => { const k = last + i / 2, f = Math.floor(k), e = Math.min(HILL.length - 1, f + 1), P = HILL[f].map((v, m) => v + (HILL[e][m] - v) * (k - f)), side = j / 4 - 1, u = i / n, w = q[2] * (0.72 + 0.5 * smooth(1 - u * 4) + 0.2 * smooth(u * 4 - 3)) * Math.sqrt(Math.min(1, i * 0.34 + 0.02)), a = bed(q, P[1]) + side * w / P[0], [r, y] = hill(P, a, k), up = 0.024 * (1 - side * side * 1.5) * Math.min(1, 0.3 + i * 0.35); return around(a, r + up * (k > TOP ? 0 : 1), Math.max(y, k > TOP ? POOL - 0.012 : 0) + up * 0.7); }, false)); }
    return M.finish(pos, idx);
  })());

  /* A pool in the ground, 1 in radius, in three outlines, none of them round, and two ragged ones for lava: 'bank' is its edge, a low lip that rises out of the land
     and drops to what stands in it, 'pool' */
  const shore = (a, s) => s > 2 ? 0.98 + 0.13 * Math.cos(a * 2 + s) + 0.07 * Math.cos(a * 3 + s * 2.3) + 0.055 * Math.cos(a * 7 + s * 3 + Math.sin(a * 2)) + 0.03 * Math.cos(a * 12 + s) : 1 + 0.065 * Math.cos(a * 2 + s * 2.1 + 0.5) + 0.045 * Math.cos(a * 3 + s * 1.3) + 0.022 * Math.cos(a * 5 + s * 4);
  for (let s = 0; s < 5; s++) {
    const LIP = M.spline(s > 2 ? [[1.12, -0.08], [1.02, 0.02], [0.94, 0.1], [0.88, 0.16], [0.84, 0.13], [0.81, -0.06]] : [[1.16, -0.08], [1.06, 0.03], [0.96, 0.15], [0.89, 0.19], [0.83, 0.13], [0.79, -0.06]], 3);
    M.define('bank' + s, M.finish(...M.grid(LIP.length + 1, 64, (i, j) => { const a = j / 64 * TAU, [r, y] = LIP[i % LIP.length], n = noise(Math.sin(a) * 4 + s * 7, Math.cos(a) * 4), top = smooth(y * 7), R = r * shore(a, s) * (1 + (r > 0.9 ? (s > 2 ? 0.2 : 0.07) : 0.03) * (n - 0.5) * 2); return [Math.sin(a) * R, y * (1 + top * (n - 0.5) * 0.9), Math.cos(a) * R]; }, true)));
    M.define('pool' + s, M.finish(...M.grid(4, 64, (i, j) => { const a = j / 64 * TAU, r = [0, 0.87, 0.87, 0][i] * shore(a, s); return [Math.sin(a) * r, i < 2 ? 1 : 0, Math.cos(a) * r]; }, true)));
  }

  /* one tuft: nine bent blades. Heights run 0 to 1; the graphics card sways them */
  M.define('tuft', (() => {
    const pos = [], nor = [], idx = [];
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, r = 0.36 * Math.sqrt(k / 9), x = Math.sin(a) * r, z = Math.cos(a) * r, l = 0.16 + seeded(k) * 0.26, h = 0.62 + seeded(k + 30) * 0.38, t = a + 1.1, w = 0.055, n0 = pos.length / 3;
      for (const [y, s] of [[0, 1], [0.55, 0.78]]) for (const q of [-1, 1]) { pos.push(x + Math.sin(a) * l * y * y + Math.sin(t) * w * s * q, y * h, z + Math.cos(a) * l * y * y + Math.cos(t) * w * s * q); }
      pos.push(x + Math.sin(a) * l * 1.25, h, z + Math.cos(a) * l * 1.25);
      for (let i = 0; i < 5; i++) { const q = [Math.sin(a) * 0.45, 0.85, Math.cos(a) * 0.45], m = Math.hypot(...q); nor.push(...q.map(v => v / m)); }
      idx.push(n0, n0 + 1, n0 + 2, n0 + 1, n0 + 3, n0 + 2, n0 + 2, n0 + 3, n0 + 4);
    }
    return M.finish(pos, idx, nor);
  })());
  /* a small flat piece for leaves, petals, snow and drops: an eight-sided gem */
  M.define('flake', M.finish([0, 1, 0, 0, -1, 0, 1, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, -1], [0, 4, 2, 0, 2, 5, 0, 5, 3, 0, 3, 4, 1, 2, 4, 1, 5, 2, 1, 3, 5, 1, 4, 3]));
  M.define('bloom', M.lathe([[0, 0], [0.5, 0.04], [1, 0.3], [0.5, 0.16], [0, 0.12]], { smooth: false, seg: 6 }));

  /* ---------- what each place is made of ----------
     wind: speed x, y, z and how big weather is over the kitchen. gust: how far grass leans */
  const PLACES = {
    forest: { ground: ['#6fae55', 'moss'], second: '#a3a050', cliff: '#7d7068', cap: ['#5f9448', 0.7], wind: [0.55, -0.6, 0.2, 0], gust: 1, weather: ['leaf', 230], grass: [5600, ['#7ccc52', '#a2dc5c', '#5fb85a'], 0.85], water: -4.75 },
    farm: { ground: ['#8a5f3e', 'soil'], second: '#7c7a3a', cliff: '#8a6f5f', cap: ['#9a8a4a', 0.35], wind: [1.5, -0.5, 0.35, 0], gust: 1.5, weather: ['leaf', 260], grass: [5200, ['#c9a24a', '#b08a3c', '#93a04a'], 0.62] },
    pond: { ground: ['#4d8f55', 'moss'], second: '#8a7c50', cliff: '#77766f', cap: ['#5a9a55', 0.6], wind: [-1.3, -10.5, 0.3, 0.55], gust: 1.3, weather: ['rain', 1500], rain: 1, grass: [4200, ['#58b06a', '#7fc864', '#3f9568'], 0.6], water: -0.38 },
    toys: { ground: ['#8f6fc0', 'cloth'], second: '#c986a8', cliff: '#8f6fc0', cap: null, wind: [0.1, -0.08, 0.05, 0], gust: 0, weather: ['dust', 170] },
    clouds: { ground: ['#6fa06a', 'moss'], second: '#8a9a60', cliff: '#8a7a86', cap: ['#8cc070', 0.6], wind: [1.1, -0.28, 0.25, 0], gust: 1.4, weather: ['petal', 240], grass: [1700, ['#8ad07a', '#a6dd80', '#6cc090'], 0.4] },
    mushrooms: { ground: ['#3f6f78', 'moss'], second: '#5a4f86', cliff: '#5d5a7c', cap: ['#4f9088', 0.6], wind: [0.14, 0.3, 0.06, 0], gust: 0.5, weather: ['spore', 260], grass: [4200, ['#3f9a98', '#5a7fc0', '#54b08a'], 0.55], water: -1.95 },
    snow: { ground: ['#dfeafa', 'snow'], second: '#c3d6f2', cliff: '#7f8aa6', cap: ['#f2f7ff', 1], wind: [0.8, -1.45, 0.3, 0.6], gust: 0.9, weather: ['snow', 1700], grass: [900, ['#b7c8a8', '#d8dcc0', '#9fb8b0'], 0.4] },
    rooftops: { ground: ['#4a4270', 'stone'], second: '#3a3560', cliff: '#5a5080', cap: null, wind: [0.35, -0.25, 0.1, 0], gust: 0.9, weather: ['spark', 170], grass: [700, ['#6fae72', '#8cc47c', '#5a9a80'], 0.42] },
    lava: { ground: ['#6b4c52', 'stone'], second: '#7d4e48', cliff: '#50383f', cap: null, wind: [0.3, 0.6, 0.12, 0], gust: 0.8, weather: ['cinder', 210], water: -1.9 },
    title: { ground: ['#5fae62', 'moss'], second: '#6d9a4c', cliff: '#7a5560', cap: ['#69b060', 0.5], wind: [0.9, -0.3, 0.3, 1], gust: 1.3, weather: ['petal', 90], grass: [1500, ['#6cc060', '#8ad46c', '#52ac62'], 0.34] }
  };
  const FLAKES = { /* shape of one weather piece: colours, size, material */
    leaf: [['#e8983a', '#d9643a', '#c9b04a', '#8fae4a'], [0.1, 0.012, 0.065], { rough: 0.8, soft: 1 }], petal: [['#ffb7cf', '#ffd6e2', '#fff0f4'], [0.075, 0.012, 0.05], { rough: 0.7, soft: 1 }], snow: [['#ffffff', '#eaf3ff'], [0.07, 0.07, 0.07], { rough: 0.9, soft: 1, glow: 0.25 }],
    rain: [['#bfe4f2'], [0.009, 0.38, 0.009], { rough: 0.2, soft: 1, glow: 0.35 }], dust: [['#ffe9c0', '#ffd9f0'], [0.02, 0.02, 0.02], { rough: 1, glow: 1.3 }], spore: [['#8ff0d8', '#d8a8ff', '#fff0a8'], [0.03, 0.03, 0.03], { rough: 1, glow: 2.2 }], cinder: [['#ff8a3a', '#ffd35c', '#ff5a2a'], [0.028, 0.028, 0.028], { rough: 1, glow: 3 }], spark: [['#ffe9a8', '#c8d4ff'], [0.024, 0.024, 0.024], { rough: 1, glow: 2 }]
  };
  const SPAN = { forest: [40, 13, 32], pond: [38, 12, 30], rooftops: [40, 14, 32], clouds: [40, 14, 32], title: [24, 11, 18] };
  /* numbers the renderer needs for a place */
  function look(env, w, h) {
    const p = PLACES[env], s = SPAN[env] || [38, 10, 30], still = env === 'pond' ? 0 : env === 'title' ? 1.6 : 1.4;
    return { wind: p.wind, box: [w / 2, s[1], env === 'title' ? 2 : s[1] / 2 - (env === 'forest' || env === 'clouds' || env === 'rooftops' ? 6 : 1.4), p.gust], span: [s[0], s[2], still], rect: [0, 0, w, h], cap: p.cap ? [...rgb(p.cap[0]), p.cap[1]] : null, cliff: rgb(p.cliff), second: rgb(p.second), rain: p.rain || 0, flat: env === 'snow' ? -0.57 : env === 'lava' ? undefined : p.water } /* the hole in the ice */;
  }

  /* ---------- the lie of the land: height at any point ---------- */
  function land(env, w, h) {
    const cx = w / 2, cz = h / 2;
    const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x - cx) - w / 2), Math.max(0, Math.abs(z - cz) - h / 2));
    const creek = (x, z) => Math.abs((z - cz) + 0.34 * (x - cx) + h / 2 + 4.6 + 1.9 * Math.sin(x * 0.31)) * 0.94;
    const far = d => d > 20 ? (d - 20) * 0.5 : 0, peaks = (x, z, d) => far(d) * (0.25 + 1.5 * Math.pow(fbm(x * 0.055 + 3, z * 0.055, 4), 1.6));
    const f = {
      forest: (x, z, d) => -3.6 + (fbm(x * 0.17, z * 0.17) - 0.45) * 2.6 - 1.9 * Math.exp(-Math.pow(creek(x, z) / 1.5, 2)) + peaks(x, z, d),
      farm: (x, z, d) => -1.1 + smooth((d - 1) / 5) * (fbm(x * 0.13 + 7, z * 0.13) * 2.6 - 0.9) + (x > w + 1.2 ? Math.sin(z * 4.4) * 0.12 * smooth((x - w - 1.2) / 1) * smooth((w + 8 - x) / 2) : 0) + peaks(x, z, d),
      pond: (x, z, d) => { const e = d + (fbm(x * 0.2 + 2, z * 0.2) - 0.5) * 6 * smooth(d / 2); return -1.7 + smooth((e - 2) / 3.4) * (1.9 + fbm(x * 0.24, z * 0.24) * 1.2) + peaks(x, z, d); },
      toys: (x, z, d) => -2.3 + smooth((d - 2.6) / 3.2) * (fbm(x * 0.21 + 4, z * 0.21) * 4.4 - 1.2) + 0.09 * Math.sin(x * 2.1 + Math.sin(z) * 1.3) * smooth((d - 3) / 2),
      clouds: (x, z, d) => -21 + fbm(x * 0.12, z * 0.12) * 5 + peaks(x, z, d) * 0.5,
      mushrooms: (x, z, d) => { const p = noise(x * 0.27 + 11, z * 0.27 + 5); return -1.55 + smooth((d - 0.8) / 4) * (fbm(x * 0.19, z * 0.19) * 3 - 0.9) - 1.3 * smooth((0.36 - p) / 0.16) * smooth((d - 0.8) / 1.2) + peaks(x, z, d); },
      snow: (x, z, d) => -1.05 + smooth((d - 0.8) / 4.5) * (fbm(x * 0.15 + 5, z * 0.15) * 2.9 - 0.8) + peaks(x, z, d) * 1.2,
      lava: (x, z, d) => { const p = noise(x * 0.24 + 4, z * 0.24 + 8); return -2.7 + smooth((d - 0.8) / 1.7) * (0.8 + fbm(x * 0.19 + 2, z * 0.19) * 2.2) - 1.7 * smooth((0.5 - p) / 0.14) * smooth((d - 0.8) / 1.4) + peaks(x, z, d); },
      rooftops: (x, z, d) => -11 + peaks(x, z, d) * 0.7
    }[env];
    return { cx, cz, w, h, out, creek, at: (x, z) => f(x, z, out(x, z)) };
  }
  /* the land as a grid, fine near the kitchen and coarse at the horizon */
  function terrain(name, L) {
    /* cut into patches, so that the ones out of view can be skipped */
    const nx = 121, nz = 105, step = [20, 26], R = 92, warp = u => u * (0.27 + 0.73 * u * u) * R, e = 0.12, names = [];
    for (let v = 0; v < nz - 1; v += step[1]) for (let u = 0; u < nx - 1; u += step[0]) { const n = name + ':' + u + ':' + v; M.define(n, patch(u, v)); names.push(n); }
    return names;
    function patch(i0, j0) {
    const pos = [], nor = [], idx = [], w = step[0] + 1;
    for (let j = j0; j <= j0 + step[1]; j++) for (let i = i0; i <= i0 + step[0]; i++) {
      const x = L.cx + warp(i / (nx - 1) * 2 - 1), z = L.cz + warp(j / (nz - 1) * 2 - 1), y = L.at(x, z), a = y - L.at(x + e, z), b = y - L.at(x, z + e), l = Math.hypot(a, e, b);
      pos.push(x, y, z); nor.push(a / l, e / l, b / l);
      if (i < i0 + step[0] && j < j0 + step[1]) { const q = (j - j0) * w + i - i0; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    }
    return M.finish(pos, idx, nor);
    }
  }

  /* ---------- plants and things ---------- */
  const bark = c => paint(c, { rough: 0.95, layer: 'bark', scale: 0.9 }), leafy = (c, s) => paint(c, { rough: 0.9, layer: 'foliage', scale: 0.55, soft: 0.55, seed: s % 7 });
  function tree(b, x, y, z, s, c, n) {
    b.push(x, y, z, 0, n * 2.4, 0, s).add('trunk', bark('#80604a'), 0, -0.15, 0, 0.17, 1.9, 0.17);
    for (let i = 0; i < 6; i++) { const a = i * 1.25 + n, r = i ? 0.62 : 0; b.add('bush' + (i + n) % 3, leafy(i % 2 ? c : mix(c, '#d8e070', 0.16), n + i), Math.sin(a) * r, 1.95 + (i ? (i % 3) * 0.2 : 0.62), Math.cos(a) * r, 0.62 + seeded(n + i) * 0.22, 0.52, 0.62, 0, a); }
    b.pop();
  }
  function fir(b, x, y, z, s, c, n) {
    b.push(x, y, z, seeded(n) * 0.06, n, 0, s).add('trunk', bark('#6e5244'), 0, -0.1, 0, 0.13, 0.9, 0.13);
    for (let i = 0; i < 4; i++) b.add('skirt', leafy(mix(c, '#1c3040', 0.22 - i * 0.07), n + i), 0, 0.42 + i * 0.46, 0, 0.84 - i * 0.17, 0.92, 0.84 - i * 0.17, 0, i * 1.7);
    b.pop();
  }
  /* on the island of fire the trees are pretzel sticks, with marshmallows that have caught the heat */
  function pretzel(b, x, y, z, s, n) {
    const wood = paint('#6b4336', { rough: 0.8, layer: 'bark' }), soft = paint('#ffe9cf', { rough: 0.7, soft: 0.6, kind: 'toasted' });
    b.push(x, y, z, 0, n * 2.1, 0, s).add('trunk', wood, 0, -0.1, 0, 0.13, 1.5, 0.13); for (const [a, h, l] of [[0.4, 0.8, 0.7], [2.6, 1.05, 0.65], [4.4, 0.65, 0.55], [1.5, 1.35, 0.4]]) b.push(0, h, 0, 0, a).push(0, 0, 0, 0.75).add('post', wood, 0, 0, 0, 0.035, l, 0.035).add('pill', soft, 0, l + 0.06, 0, 0.15, 0.16, 0.15).pop().pop(); b.pop();
  }
  const stone = c => paint(c, { rough: 0.95, layer: 'stone', scale: 0.7 });
  const boulder = c => paint(c, { rough: 0.9, layer: 'soil', scale: 0.5, soft: 0.15 });
  const rock = (b, x, y, z, s, c, n) => b.add('rock' + n % 3, boulder(c), x, y + s * 0.12, z, s, s * (0.55 + seeded(n) * 0.4), s * 0.85, 0, n * 1.9);
  function fence(b, L, x0, z0, x1, z1) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1), m = paint('#a98660', { rough: 0.95, layer: 'wood', scale: 0.8 }), yaw = Math.atan2(-(z1 - z0), x1 - x0), at = k => { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; return [x, L.at(x, z), z]; };
    for (let i = 0; i <= n; i++) { const [x, y, z] = at(i); b.add(box(0.12, 0.85, 0.12, 0.03), m, x, y + 0.3, z, 1, 1, 1, 0, yaw, (seeded(i) - 0.5) * 0.12); if (i < n) { const q = at(i + 1), dx = Math.hypot(q[0] - x, q[2] - z), sl = Math.atan2(q[1] - y, dx); for (const u of [0.28, 0.56]) b.add(box(1.16, 0.09, 0.05, 0.02), m, (x + q[0]) / 2, (y + q[1]) / 2 + u, (z + q[2]) / 2, 1, 1, 1, 0, yaw, sl); } }
  }
  function floating(b, x, y, z, s, n) { /* a small island in the sky */
    b.push(x, y, z, 0, n, 0, s).add('disc', paint('#6fb068', { rough: 0.95, layer: 'moss', scale: 0.7, soft: 0.3 }), 0, -0.3, 0, 1.5, 0.3, 1.2).add('rock' + n % 3, stone('#8f7c8c'), 0, -0.75, 0, 1.55, 0.75, 1.25).add('rock' + (n + 1) % 3, stone('#7d6b80'), 0.1, -1.35, 0, 0.95, 0.9, 0.8);
    tree(b, -0.35, 0, -0.2, 0.75, ['#7cc26a', '#f0a0be', '#8fd0a0'][n % 3], n); rock(b, 0.75, 0, 0.3, 0.22, '#a898a8', n); b.pop();
  }
  /* spread things about: f(x, ground height, z, i, distance from the kitchen) */
  function scatter(L, n, r0, r1, seed, f) {
    for (let i = 0; i < n; i++) { const a = seeded(seed + i * 1.37) * TAU, r = r0 + Math.pow(seeded(seed + i * 2.71 + 50), 1.5) * (r1 - r0), c = Math.cos(a), s = Math.sin(a), x = L.cx + Math.max(-1, Math.min(1, s * 1.5)) * L.w / 2 + s * r, z = L.cz + Math.max(-1, Math.min(1, c * 1.5)) * L.h / 2 + c * r; f(x, L.at(x, z), z, i, L.out(x, z)); }
  }
  /* how tall something may stand here without hiding the kitchen from a camera in front */
  const headroom = (L, x, z) => z > L.h ? (z - L.h) * 1.3 - 0.4 : z > 0 ? 1.4 : 5;

  function grass(b, env, L, ok) {
    const p = PLACES[env]; if (!p.grass) return; const [n, cols, tall] = p.grass, mats = cols.map(c => [0, 1, 2, 3].map(s => paint(c, { rough: 0.75, soft: 0.9, kind: 'grass', seed: s * 0.23 })));
    scatter(L, n, 0.35, 17, 400, (x, y, z, i, d) => {
      const k = noise(x * 0.33 + 20, z * 0.33), e = 0.15, steep = Math.hypot(L.at(x + e, z) - y, L.at(x, z + e) - y) / e;
      if (d < 0.3 || steep > 0.95 || (p.water !== undefined && y < p.water + 0.12) || k < 0.3 || (ok && !ok(x, y, z, d))) return;
      const s = tall * (0.6 + seeded(i) * 0.6) * (0.7 + k * 0.6); b.add('tuft', mats[Math.floor(k * 2.99 + seeded(i + 9) * 0.8) % 3][i % 4], x, y - 0.03, z, s * 1.05, s, s * 1.05, 0, seeded(i + 5) * TAU);
    });
  }
  function flowers(b, env, L, n, cols, lit) {
    const p = PLACES[env];
    scatter(L, n, 0.5, 12, 900, (x, y, z, i, d) => { if (d < 0.4 || (p.water !== undefined && y < p.water + 0.15)) return; const c = cols[i % cols.length], h = 0.2 + seeded(i) * 0.2; b.add('post', paint('#5a9a50', { rough: 0.8 }), x, y - 0.05, z, 0.012, h + 0.05, 0.012).add('bloom', lit ? paint(c, { rough: 0.6, soft: 0.8, glow: 0.9 }) : paint(c, { rough: 0.7, soft: 0.8 }), x, y + h, z, 0.1, 0.1, 0.1, 0.3, i).add('dot', lit ? glow('#fff0b0', 1.8) : paint('#ffd35c', { rough: 0.7 }), x, y + h + 0.03, z, 0.03); });
  }
  function weather(b, env) {
    const [kind, n] = PLACES[env].weather, [cols, s, o] = FLAKES[kind], span = SPAN[env] || [38, 10, 30];
    for (let i = 0; i < n; i++) { const k = 0.7 + seeded(i + 3) * 0.7; b.add('flake', paint(cols[i % cols.length], { ...o, kind: 'weather', seed: Math.floor(seeded(i) * 64) / 64 }), seeded(i * 1.7) * span[0], seeded(i * 2.3 + 1) * span[1], seeded(i * 3.1 + 2) * span[2], s[0] * k, s[1] * k, s[2] * k); }
  }

  /* ---------- building each place ---------- */
  const water = (b, L, y, c, r = 92) => b.add('disc', paint(c, { rough: 0.08, coat: 1, kind: 'water' }), L.cx, y - 0.05, L.cz, r, 0.05, r);
  const BUILD = {
    forest(b, L) {
      water(b, L, -4.75, '#2f8fa8');
      /* the giant tree that holds the kitchen up */
      b.add('trunk', bark('#7d5a44'), L.cx, -5.4, L.cz, 1.75, 5, 1.55);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3, r = 2.2; b.add('post', bark('#7d5a44'), L.cx + Math.sin(a) * 0.7, -3, L.cz + Math.cos(a) * 0.6, 0.26, 3.4, 0.26, Math.cos(a) * 0.95, 0, -Math.sin(a) * 1.05); if (i % 2) b.add('bush' + i % 3, leafy('#57a052', i), L.cx + Math.sin(a) * r * 1.7, -1.75, L.cz + Math.cos(a) * r * 1.2, 1.1, 0.6, 0.9); }
      scatter(L, 84, 1.3, 20, 11, (x, y, z, i, d) => {
        if (L.creek(x, z) < 1.7) return; const s = 1.25 + seeded(i + 4) * 0.75, room = (headroom(L, x, z) - y) / 2.95; if (d < s * 0.9) return;
        if (i % 4 === 3) fir(b, x, y, z, Math.min(s * 1.15, room), '#3f8a68', i); else tree(b, x, y, z, Math.min(s, room), ['#4f9e54', '#6fb24e', '#3f8a5e', '#93b04a'][i % 4], i);
      });
      scatter(L, 46, 0.6, 13, 70, (x, y, z, i) => rock(b, x, y, z, 0.3 + seeded(i) * 0.6, '#8d857c', i));
      scatter(L, 26, 0.4, 9, 95, (x, y, z, i) => { if (y > -4.5) toadstool(b, x, y - 0.05, z, 0.22 + seeded(i) * 0.25, ['#e0604a', '#d99a4a'][i % 2], false); });
      flowers(b, 'forest', L, 120, ['#ffd3e6', '#fff0a0', '#c8b4ff']);
    },
    farm(b, L) {
      scatter(L, 40, 1, 11, 21, (x, y, z, i) => { if (z > L.h + 0.5 && i % 2) return; b.push(x, y - 0.04, z, 0, i, 0, 0.8 + seeded(i) * 1.5).call(raw.pumpkin).pop(); });
      const maize = paint('#8a9a45', { rough: 0.85, soft: 0.6, layer: 'cloth' }), cob = food('#f2c14a'); /* corn in rows */
      for (let r = 0; r < 5; r++) for (let k = 0; k < 11; k++) { const x = L.w + 1.3 + r * 1.0, z = -2 + k * 0.95 + (r % 2) * 0.4, y = L.at(x, z), s = 0.85 + seeded(r * 11 + k) * 0.3; b.push(x, y, z, 0, r + k, 0, s).add('post', maize, 0, 0, 0, 0.03, 1.15, 0.03); for (let q = 0; q < 4; q++) b.add('leaf', maize, 0, 0.2 + q * 0.2, 0, 0.16, 0.62, 0.5, 0.85, q * 2.2); b.add('pill', cob, 0.07, 0.75, 0, 0.1, 0.13, 0.1, 0, 0, -0.3).pop(); }
      scatter(L, 9, 2.4, 9, 33, (x, y, z, i) => { if (x > L.w + 0.5) return; b.add('post', paint('#d9b05c', { rough: 1, layer: 'cloth', scale: 0.8 }), x - 0.5, y + 0.45, z, 0.5, 1, 0.5, 0, i, Math.PI / 2 * -1); });
      fence(b, L, -5.5, -3.2, L.w + 6, -3.4); fence(b, L, -5.5, -3.2, -5.2, L.h + 3);
      const wx = -4.2, wz = -5.6, wy = L.at(wx, wz); /* windmill; its sails turn with the creatures */
      b.push(wx, wy - 0.1, wz).add('trunk', paint('#e2c9a4', { rough: 0.9, layer: 'brick', scale: 0.8 }), 0, 0, 0, 0.95, 3.1, 0.95).add('cone', paint('#b8543f', { rough: 0.8, layer: 'shingle' }), 0, 3, 0, 0.85, 1.1, 0.85).add(box(0.3, 0.42, 0.06, 0.02), glow('#ffc062', 2.2), 0, 1.5, 0.74).pop();
      const sx = L.w + 0.9, sz = L.h + 2.4, sy = L.at(sx, sz); /* scarecrow */
      b.push(sx, sy, sz, 0, -0.3).add('post', bark('#8a6a4a'), 0, 0, 0, 0.05, 1.3, 0.05).add('post', bark('#8a6a4a'), -0.55, 0.85, 0, 0.04, 1.1, 0.04, 0, 0, -Math.PI / 2).add('sack', paint('#4f8fc0', { rough: 0.95, layer: 'cloth' }), 0, 0.5, 0, 0.26, 0.5, 0.2).add('ball', paint('#ecd2a0', { rough: 0.95, layer: 'cloth' }), 0, 1.25, 0, 0.22).add('cone', paint('#c99a4a', { rough: 0.95, layer: 'cloth' }), 0, 1.38, 0, 0.36, 0.34, 0.36); face(b, 1.25, 0.21, 0.2); b.pop();
      scatter(L, 30, 7, 26, 41, (x, y, z, i) => { if (z < L.h + 6) tree(b, x, y, z, 1.1 + seeded(i) * 0.8, ['#d98a3c', '#c9603a', '#d8b04a'][i % 3], i); }); scatter(L, 26, 1, 12, 55, (x, y, z, i) => rock(b, x, y, z, 0.16 + seeded(i) * 0.3, '#a08c7c', i));
      flowers(b, 'farm', L, 90, ['#ffb35c', '#fff0a0', '#ff8a6a']);
    },
    pond(b, L) {
      water(b, L, -0.38, '#1f7f8c');
      const pad = i => paint(i % 2 ? '#4fae72' : '#6cc487', { rough: 0.5, coat: 0.6, soft: 0.3, layer: 'foliage', scale: 0.5 }), petal = paint('#ff9dbb', { rough: 0.5, coat: 0.4, soft: 0.7 });
      scatter(L, 46, 0.9, 7, 14, (x, y, z, i, d) => { if (y > -0.6 || d < 0.8) return; const r = 0.3 + seeded(i) * 0.36; b.add('disc', pad(i), x, -0.38, z, r, 0.035, r * 0.92, 0, i); if (i % 4 === 0) for (let k = 0; k < 6; k++) b.add('leaf', petal, x, -0.33, z, 0.24, 0.28, 0.5, 0.85, k / 6 * TAU); });
      scatter(L, 90, 1, 10, 31, (x, y, z, i) => { if (y < -0.85 || y > 0.05) return; const h = 0.75 + seeded(i) * 0.5; for (let k = 0; k < 3; k++) { const q = x + (seeded(i + k) - 0.5) * 0.4, p = z + (seeded(i + k + 7) - 0.5) * 0.4; b.add('post', paint('#6f9a4c', { rough: 0.8 }), q, y, p, 0.022, h + 0.4, 0.022, 0.06 * k, 0, 0.08 * (k - 1)).add('pill', paint('#8a5532', { rough: 0.95, layer: 'cloth' }), q, y + h + 0.3, p, 0.09, 0.15, 0.09); } });
      scatter(L, 44, 2, 20, 47, (x, y, z, i) => { if (y < 0) return; const s = Math.min(1.1 + seeded(i) * 0.8, (headroom(L, x, z) - y) / 2.9); if (s > 0.45) tree(b, x, y, z, s, ['#5aa869', '#7fbf6a', '#3f8f78'][i % 3], i); });
      scatter(L, 60, 0.9, 11, 63, (x, y, z, i, d) => { if (y > -1.1 && d > 0.9) rock(b, x, Math.max(y, -0.6), z, 0.22 + seeded(i) * 0.42, '#86908c', i); });
      flowers(b, 'pond', L, 110, ['#ffd3e6', '#b8d8ff', '#fff0a0']);
    },
    toys(b, L) {
      const plank = paint('#7a5568', { rough: 0.6, coat: 0.35, layer: 'planks', scale: 0.3 }); b.add('disc', plank, L.cx, -2.5, L.cz, 90, 1, 90);
      const cols = ['#ff7a6e', '#ffd35c', '#2fc4b8', '#a58be0', '#7db8ff'], star = enamel('#fff8ea');
      const ex = L.w / 2 + 2.05, ez = L.h / 2 + 1.75; for (let i = 0; i < 84; i++) { const a = i / 84 * TAU, x = L.cx + Math.sin(a) * ex * 1.14, z = L.cz + Math.cos(a) * ez * 1.14, yaw = Math.atan2(Math.cos(a) * ex, -Math.sin(a) * ez); b.push(x, -1.47, z, 0, yaw).add(box(0.62, 0.06, 0.12, 0.02), paint('#a87a55', { rough: 0.8, layer: 'wood' })); for (const s of [-1, 1]) b.add(box(0.05, 0.07, 0.52, 0.01), metal('#c9c4d8'), s * 0.2, 0.05, 0); b.pop(); }
      scatter(L, 30, 3.4, 10, 17, (x, y, z, i) => { const c = enamel(cols[i % 5]), s = 0.7 + seeded(i) * 0.7; y = Math.max(-1.5, y - 0.12); if (z > L.h && s > 0.9 && z < L.h + 4) return; if (i % 4 === 0) b.add('ball', c, x, y + s * 0.6, z, s * 0.6).add('star', star, x, y + s * 1.17, z + s * 0.1, s * 0.3, s * 0.3, s * 0.05, -1.4); else if (i % 4 === 1) { for (let k = 0; k < 1 + i % 3; k++) b.push(x + seeded(k) * 0.2, y + k * s, z, 0, i + k * 0.6, 0, s).add(box(1, 1, 1, 0.1), enamel(cols[(i + k) % 5]), 0, 0.5, 0).add('star', star, 0, 0.5, 0.5, 0.28, 0.28, 0.08).add('star', star, 0, 1, 0, 0.28, 0.28, 0.08, -Math.PI / 2).pop(); } else if (i % 4 === 2) for (let k = 0; k < 4; k++) b.add('ring', enamel(cols[(i + k) % 5]), x, y + 0.12 + k * 0.2, z, s * (0.75 - k * 0.14), s * 1.5, s * (0.75 - k * 0.14)); else b.push(x, y, z, 0, i, 0, s).add('post', paint('#e8c08a', { rough: 0.6, coat: 0.5, layer: 'wood' }), -0.9, 0.12, 0, 0.12, 1.8, 0.12, 0, 0, -Math.PI / 2).add('cone', c, 0.9, 0.12, 0, 0.12, 0.3, 0.12, 0, 0, -Math.PI / 2).pop(); });
      for (let i = 0; i < 9; i++) { const x = -7 + i * 3.4, n = 3 + i % 4; let y = -1.5; for (let k = 0; k < n; k++) { const h = 0.32 + seeded(i * 5 + k) * 0.22; b.add(box(1, 1, 1, 0.03), paint(cols[(i + k) % 5], { rough: 0.7, layer: 'cloth', scale: 0.8 }), x, y + h / 2, -6.3 - (i % 2), 2 - seeded(k + i) * 0.5, h, 1.4, 0, (seeded(i + k * 3) - 0.5) * 0.7).add(box(1, 1, 1, 0.01), paint('#f6ecd8', { rough: 0.95, layer: 'planks', scale: 2 }), x + 0.05, y + h / 2, -6.25 - (i % 2), 1.75, h * 0.72, 1.36, 0, (seeded(i + k * 3) - 0.5) * 0.7); y += h; } }
    },
    clouds(b, L) {
      water(b, L, -19, '#3f78a8'); const c = paint('#d8c8ee', { rough: 1, soft: 1, kind: 'cloud' }), c2 = paint('#c4b0e4', { rough: 1, soft: 1, kind: 'cloud' });
      scatter(L, 20, 1.8, 9, 22, (x, y, z, i) => puff(b, x, -2.8 - seeded(i) * 2, z, 1 + seeded(i + 2) * 0.8, c, i));
      scatter(L, 30, 3, 22, 25, (x, y, z, i) => puff(b, x, -6.5 - seeded(i) * 4, z, 1.8 + seeded(i) * 1.6, c2, i + 80));
      for (const [x, y, z, s, n] of [[-3.4, -1.9, -2.6, 1.25, 1], [L.w + 3.4, -2.6, -1.4, 1.35, 2], [-4.2, -4.4, L.h * 0.6, 1.5, 3], [L.w + 3.2, -4.8, L.h * 0.75, 1.3, 4], [L.cx - 1, -4.8, -5.5, 1.6, 5], [L.cx + 0.4, -6.4, L.h * 0.42, 1.2, 6], [L.w + 9, -3, -6, 1.8, 7], [-10, -3.5, -5, 1.9, 8]]) floating(b, x, y, z, s, n);
      scatter(L, 60, 2, 26, 88, (x, y, z, i) => { if (y > -18.8) fir(b, x, y, z, 1.4, '#4f8f78', i); });
    },
    mushrooms(b, L) {
      water(b, L, -1.95, '#2f6fa8');
      scatter(L, 58, 1.1, 17, 27, (x, y, z, i, d) => { if (y < -1.8) return; const s = Math.min(0.45 + seeded(i) * (d > 5 ? 2 : 1), (headroom(L, x, z) - y) / 1.9); if (s > 0.2 && d > s * 0.95) toadstool(b, x, y - 0.1, z, s, ['#a873d6', '#ff7a9c', '#5cc4d8', '#ffb35c'][i % 4], i % 2 === 0); });
      const gem = ['#7cf0dc', '#b58cff', '#ff9dd0'].map(c => paint(c, { rough: 0.12, coat: 1, soft: 1, glow: 0.7 }));
      scatter(L, 30, 0.9, 11, 37, (x, y, z, i) => { for (let k = 0; k < 4; k++) b.add('flake', gem[i % 3], x + (seeded(i + k) - 0.5) * 0.5, y + 0.15, z + (seeded(i + k + 5) - 0.5) * 0.5, 0.1, 0.3 + seeded(i * 3 + k) * 0.35, 0.1, (seeded(k) - 0.5) * 0.7, k, (seeded(k + 2) - 0.5) * 0.7); });
      scatter(L, 60, 0.8, 14, 53, (x, y, z, i) => rock(b, x, y, z, 0.2 + seeded(i) * 0.6, '#6f6c90', i)); flowers(b, 'mushrooms', L, 130, ['#7cf0dc', '#ff9dd0', '#b0c0ff'], true);
    },
    snow(b, L) {
      const hole = [7.5, 4]; b.add(box(3.4, 0.1, 3.4, 0.03), paint('#1f6f9c', { rough: 0.05, coat: 1, kind: 'water' }), hole[0], -0.62, hole[1]);
      scatter(L, 64, 1.3, 22, 29, (x, y, z, i, d) => { const s = Math.min(0.95 + seeded(i) * 0.9, (headroom(L, x, z) - y) / 2.75); if (s > 0.4 && d > s) fir(b, x, y, z, s, '#3f8078', i); });
      scatter(L, 44, 0.8, 13, 59, (x, y, z, i) => rock(b, x, y, z, 0.25 + seeded(i) * 0.6, '#8791aa', i));
      const snowy = paint('#f2f7ff', { rough: 0.95, layer: 'snow', soft: 0.6 });
      for (const [x, z, s] of [[-2.1, 1.6, 1], [L.w + 2, L.h + 0.6, 0.85]]) { const y = L.at(x, z); b.push(x, y, z, 0, x < 0 ? 0.4 : -0.5, 0, s).add('ball', snowy, 0, 0.32, 0, 0.42).add('ball', snowy, 0, 0.92, 0, 0.3).add('scarf', paint('#ff7a6e', { rough: 0.95, layer: 'cloth', scale: 2 }), 0, 0.7, 0, 0.24, 0.3, 0.24).add('cone', food('#ff9f45'), 0, 0.92, 0.28, 0.05, 0.24, 0.05, Math.PI / 2).add('post', enamel('#4a3a6a'), 0, 1.14, 0, 0.2, 0.24, 0.2).add('disc', enamel('#4a3a6a'), 0, 1.13, 0, 0.3, 0.03, 0.3); for (const q of [-1, 1]) b.add('dot', INK, q * 0.1, 1, 0.26, 0.035).add('post', bark('#6e5244'), q * 0.26, 0.55, 0, 0.02, 0.45, 0.02, 0, 0, -q * 1); b.pop(); }
      const ix = L.w + 3.6, iz = -2.4, iy = L.at(ix, iz); b.push(ix, iy - 0.1, iz, 0, -0.5).add('ball', paint('#dbe9fb', { rough: 0.7, coat: 0.4, layer: 'brick', scale: 0.9, soft: 0.6 }), 0, 0, 0, 1.25, 1.15, 1.25).add('post', paint('#dbe9fb', { rough: 0.7, layer: 'brick', scale: 0.9 }), 0, 0.12, 0.9, 0.5, 0.75, 0.5, Math.PI / 2).add('disc', glow('#ffb35c', 1.6), 0, 0.12, 1.62, 0.36, 0.05, 0.36, Math.PI / 2).pop();
    },
    lava(b, L) { /* the lava itself flows, so life() draws it */
      const cake = paint('#6b4136', { rough: 0.9, layer: 'soil', scale: 0.5 }), burnt = paint('#3a2326', { rough: 0.85, layer: 'soil', scale: 0.8 }), hot = paint('#ff7a24', { kind: 'lava' });
      L.crater = []; for (const [x, z, r, h] of [[L.w - 1.4, -3.5, 1.9, 2.1], [L.cx + 3.5, -9.5, 5.2, 4.6], [L.cx - 9, -11.5, 4.2, 3.4], [L.w + 7.5, 1.5, 2.6, 2.2], [-6.4, L.h * 0.45, 2.2, 1.7]]) { b.add('volcano', cake, x, -2.3, z, r, h, r).add('crater', burnt, x, -2.3, z, r, h, r).add('lavacap', hot, x, -2.3, z, r, h, r); L.crater.push([x, -2.3 + h * 0.84, z, r * 0.3]); }
      /* the dragon's own rock, beside the kitchen where nothing hides it */
      { const x = L.w + 2.3, z = 0.2, y = Math.max(-1.95, L.at(x, z)); L.nest = [x, y + 0.42, z]; b.add('rock0', boulder('#6e545c'), x, y, z, 1.5, 0.5, 1.3); }
      const clear = (x, z, r) => Math.hypot(L.nest[0] - x, L.nest[2] - z) > 2 + r && L.crater.every(c => Math.hypot(c[0] - x, c[2] - z) > c[3] / 0.3 + r);
      scatter(L, 40, 1.2, 15, 27, (x, y, z, i, d) => { if (y < -1.7 || !clear(x, z, 0.3)) return; const s = Math.min(1 + seeded(i) * 0.8, (headroom(L, x, z) - y) / 2); if (s > 0.35 && d > s * 0.8) pretzel(b, x, y, z, s, i); });
      scatter(L, 70, 0.9, 14, 53, (x, y, z, i) => { if (clear(x, z, 0.2)) rock(b, x, Math.max(y, -2), z, 0.22 + seeded(i) * 0.6, i % 3 ? '#6e545c' : '#54404a', i); });
      const cocoa = paint('#4a2f34', { rough: 0.35, coat: 0.8 }), lit = glow('#ff7a24', 1.8); scatter(L, 34, 0.8, 11, 37, (x, y, z, i) => { if (y < -1.8 || !clear(x, z, 0.2)) return; for (let k = 0; k < 4; k++) b.add('flake', k % 2 ? lit : cocoa, x + (seeded(i + k) - 0.5) * 0.5, y + 0.15, z + (seeded(i + k + 5) - 0.5) * 0.5, 0.12, 0.3 + seeded(i * 3 + k) * 0.35, 0.12, (seeded(k) - 0.5) * 0.7, k, (seeded(k + 2) - 0.5) * 0.7); });
      /* where it bubbles up: open lava, near enough to see */
      L.vents = []; scatter(L, 160, 1, 8, 71, (x, y, z, i) => { if (y < -2.15 && clear(x, z, 0.4) && L.vents.length < 11 && L.vents.every(v => Math.hypot(v[0] - x, v[1] - z) > 1.7)) L.vents.push([x, z]); });
    },
    rooftops(b, L) {
      let n = 0; L.roofs = []; /* city blocks with streets between, lower at the front so the view stays open */
      for (let j = -3; j < 5; j++) for (let i = -4; i < 6; i++) {
        const x = L.cx + (i - 0.5) * 4.6 + (j % 2) * 0.8, z = L.cz + (j - 0.6) * 4.3, d = L.out(x, z), w = 2.5 + seeded(n) * 0.9, dp = 2.4 + seeded(n + 40) * 0.8; n++;
        const y = L.at(x, z), top = d < 1.9 ? -2.3 - seeded(n) * 1.8 : Math.min(headroom(L, x, z) - 2, -3.6 + seeded(n + 9) * 3.6 + Math.max(0, d - 6) * 0.25); const high = Math.max(2, top - y), roof = Town.block(b, x, y, z, w, high, dp, n); if (roof === 'garden' && d > 1 && d < 8 && z < L.h) L.roofs.push([x - w * 0.22, y + high + 0.16, z + dp * 0.18]);
      }
      for (let i = 0; i < 40; i++) { const x = L.cx + (Math.floor(i / 8) - 2) * 4.6 + 0.5, z = L.cz + (i % 8 - 4) * 3.4; b.add('post', metal('#5a5080'), x, -11, z, 0.05, 1.2, 0.05).add('dot', glow('#ffc062', 4), x, -9.75, z, 0.14); }
      const cord = metal('#4a4270'); for (const [x0, z0, x1, z1, y] of [[-0.3, -0.35, -5.4, -4.2, 1.2], [L.w + 0.3, -0.35, L.w + 5.4, -4, 1.2]]) for (let k = 1; k < 10; k++) { const q = k / 10, yy = y - Math.sin(q * Math.PI) * 0.8 + q * 0.3, x = x0 + (x1 - x0) * q, z = z0 + (z1 - z0) * q; b.add('ball', glow(['#ff8a6a', '#ffd35c', '#7cf0dc', '#ff9dd0'][k % 4], 2.2), x, yy - 0.12, z, 0.1, 0.12, 0.1).add('dot', cord, x, yy, z, 0.03, 0.05, 0.03); }
    }
  };
  /* everything still: goes to the graphics card once per kitchen */
  function build(b, g) {
    const env = M.LOOK[g.level.stage].env, L = land(env, g.w, g.h), p = PLACES[env], name = 'land:' + g.level.id;
    const soil = paint(p.ground[0], { rough: 0.95, layer: p.ground[1], scale: 0.62, soft: 0.25, kind: 'land' }); for (const n of terrain(name, L)) b.add(n, soil);
    BUILD[env](b, L);
    if (env === 'clouds') { /* lawns on the floating islands */ const mats = p.grass[1].map(c => paint(c, { rough: 0.75, soft: 0.9, kind: 'grass' })); for (const [x, y, z, s] of [[-3.4, -1.9, -2.6, 1.25], [L.w + 3.4, -2.6, -1.4, 1.35], [-4.2, -4.4, L.h * 0.6, 1.5], [L.w + 3.2, -4.8, L.h * 0.75, 1.3], [L.cx - 1, -4.8, -5.5, 1.6], [L.cx + 0.4, -6.4, L.h * 0.42, 1.2]]) for (let i = 0; i < 230; i++) { const a = i * 2.4, r = Math.sqrt(i / 230) * 1.35 * s; b.add('tuft', mats[i % 3], x + Math.sin(a) * r * 0.85, y - 0.02, z + Math.cos(a) * r * 0.8, 0.34, 0.2 + seeded(i) * 0.22, 0.34, 0, i); } }
    else if (env === 'rooftops') { const mats = p.grass[1].map(c => paint(c, { rough: 0.75, soft: 0.9, kind: 'grass' })); /* planters round the roof's edge */ for (const [x, z, w, d] of [[-0.75, L.h * 0.3, 0.7, 2.4], [-0.75, L.h * 0.72, 0.7, 2], [L.w + 0.75, L.h * 0.3, 0.7, 2.4], [L.w + 0.75, L.h * 0.72, 0.7, 2]]) { b.add(box(1, 1, 1, 0.04), paint('#a8627a', { rough: 0.85, layer: 'brick', scale: 0.9 }), x, -0.35, z, w, 0.55, d); for (let i = 0; i < 110; i++) b.add('tuft', mats[i % 3], x + (seeded(i) - 0.5) * w * 0.8, -0.1, z + (seeded(i + 200) - 0.5) * d * 0.9, 0.3, 0.26 + seeded(i + 7) * 0.24, 0.3, 0, i); } }
    else grass(b, env, L, env === 'farm' ? (x, y, z) => !(x > L.w + 0.9 && x < L.w + 6 && z > -2.6 && z < L.h + 1.5) : null);
    weather(b, env);
    return { env, L, look: look(env, g.w, g.h) };
  }
  /* the title island's lawn and falling petals */
  function title(b) {
    const mats = PLACES.title.grass[1].map(c => paint(c, { rough: 0.75, soft: 0.9, kind: 'grass' }));
    for (let i = 0; i < PLACES.title.grass[0]; i++) { const a = i * 2.39996, r = Math.sqrt(i / PLACES.title.grass[0]) * 0.97, x = Math.sin(a) * 5.7 * r, z = Math.cos(a) * 2.7 * r, s = 0.2 + noise(x * 1.2 + 9, z * 1.2) * 0.3; b.add('tuft', mats[i % 3], x, -0.02, z, 0.36, z > 0.4 ? s * 0.7 : s, 0.36, 0, i); }
    for (let i = 0; i < 46; i++) { const a = seeded(i) * TAU, r = 0.45 + seeded(i + 60) * 0.5, x = Math.sin(a) * 5.5 * r, z = Math.cos(a) * 2.6 * r; b.add('bloom', paint(['#ffd3e6', '#fff0a0', '#c8b4ff'][i % 3], { rough: 0.7, soft: 0.8 }), x, 0.24, z, 0.1, 0.1, 0.1, 0.3, i).add('dot', paint('#ffd35c', { rough: 0.7 }), x, 0.27, z, 0.03); }
    weather(b, 'title'); const l = look('title', 0, 0); l.box[0] = 0; l.rect = [-1, -4, 1, 4]; return l;
  }

  /* ---------- creatures: the animals are in critters.js. All face +z ---------- */
  const { bird, moth, hopper, duck, sparrow, penguin, snail, frog, whale, owl, mouse, jelly, hen, crab, glider, dragon } = root.MSC.Critters.animals, { walk: gait, wander, perch, now, day, whaleNow } = root.MSC.Critters;
  function wings(b, y, z, s, flap, mat, width = 0.9) { for (const q of [-1, 1]) b.push(0, y, z, 0, 0, q * flap).add('leaf', mat, q * 0.02, 0, 0, s * width, s, s * 0.7, Math.PI / 2, 0, -q * Math.PI / 2).pop(); }
  function balloon(b, c, t) { b.push(0, Math.sin(t * 0.7) * 0.15, 0, 0, t * 0.1); for (let i = 0; i < 8; i++) b.push(0, 0, 0, 0, i / 8 * TAU).add('ball', paint(i % 2 ? c : '#fff3dc', { rough: 0.6, soft: 0.6, layer: 'cloth', scale: 0.8 }), 0, 0, 0.2, 0.36, 0.78, 0.5).pop(); b.add(box(0.36, 0.28, 0.36, 0.05), paint('#a8784a', { rough: 0.9, layer: 'cloth' }), 0, -1.25, 0).add('drop', glow('#ffb347', 3), 0, -0.98, 0, 0.06, 0.09, 0.06); for (const q of [-1, 1]) for (const e of [-1, 1]) b.add('post', bark('#7a5a44'), q * 0.15, -1.12, e * 0.15, 0.012, 0.5, 0.012); b.pop(); }
  const TRAIN = ['#ff7a6e', '#ffd35c', '#2fc4b8', '#7db8ff'];
  function wagon(o, i, t) { const c = enamel(TRAIN[i % 4]); o.add(box(0.5, 0.12, 0.78, 0.04), enamel('#5a4a8c'), 0, 0.16, 0); if (!i) { o.add('post', c, 0, 0.42, -0.12, 0.2, 0.52, 0.2, Math.PI / 2).add(box(0.46, 0.52, 0.32, 0.05), enamel('#ffd35c'), 0, 0.46, -0.24).add('post', enamel('#3a2c50'), 0, 0.58, 0.26, 0.07, 0.24, 0.07).add('dot', glow('#ffe9a8', 4), 0, 0.42, 0.42, 0.07); face(o, 0.4, 0.4, 0.16); for (let k = 0; k < 4; k++) { const u = (t * 0.9 + k / 4) % 1; o.add('dot', paint('#ffffff', { rough: 1, soft: 1 }), 0, 0.85 + u * 0.8, 0.26 - u * 0.7, 0.15 * Math.sin(u * Math.PI)); } } else { o.add(box(0.46, 0.3, 0.7, 0.04), c, 0, 0.36, 0); o.push(0, 0.47, 0, 0, 0, 0, 1).call([raw.berry, raw.tomato, raw.mushroom, raw.pumpkin][i - 1]).pop(); } for (const q of [-1, 1]) for (const e of [-1, 1]) o.add('disc', enamel('#3a2c50'), q * 0.25, 0.1, e * 0.22, 0.12, 0.05, 0.12, t * 8, 0, Math.PI / 2); }
  /* the owl of the forest kitchen sits on a tall stump */
  function perched(o, t) { owl(o, t); o.add('trunk', bark('#80604a'), 0, -3.4, 0, 0.42, 3.4, 0.42).add('disc', paint('#d9b487', { rough: 0.9, layer: 'wood' }), 0, -0.02, 0, 0.22, 0.03, 0.22); }

  /* ---------- fire ---------- */
  const MOLTEN = glow('#ff7a1f', 1.9), BRIGHT = glow('#ffc548', 2.6), frac = v => v - Math.floor(v);
  /* lava bubbles up, bursts, and its drops fall back in an arc. n: which one, so they do not all go together */
  function splash(b, x, y, z, s, t, n) {
    const T = 3 + seeded(n) * 2.6, u = frac(t / T + seeded(n + 9)) * T, k = Math.floor(t / T + seeded(n + 9)) + n * 5; b.push(x, y, z, 0, 0, 0, s);
    if (u < 1.2) { const q = u / 1.2, r = 0.34 * smooth(q) * (1 + Math.sin(u * 22) * 0.04 * q); b.add('ball', MOLTEN, 0, 0, 0, r, r * (0.55 + q * 0.4), r).add('dot', BRIGHT, r * 0.35, r * 0.62, r * 0.3, r * 0.26); }
    else if (u < 2.3) {
      const q = u - 1.2; for (let i = 0; i < 9; i++) { const a = i * 2.4 + k, v = 0.35 + seeded(i + k) * 0.6, up = 2.1 + seeded(i * 3 + k) * 1.5, h = up * q - 3.4 * q * q; if (h < -0.05) continue; const r = (0.05 + seeded(i + k + 4) * 0.075) * (1 - q * 0.3), vy = up - 6.8 * q; b.add('drop', i % 3 ? MOLTEN : BRIGHT, Math.sin(a) * v * q, h, Math.cos(a) * v * q, r, r * (1.2 + Math.abs(vy) * 0.28), r, vy < 0 ? Math.PI : 0); }
      const w = Math.min(1, q * 1.3); b.add('ball', MOLTEN, 0, 0, 0, 0.16 + w * 0.16, 0.07 * (1 - w), 0.16 + w * 0.16); if (q < 0.4) { const c = Math.sin(q / 0.4 * Math.PI); b.add('cone', MOLTEN, 0, -0.05, 0, 0.17 * c, 0.75 * c, 0.17 * c); }
    }
    b.pop();
  }
  function smoke(b, x, y, z, s, t) { for (let i = 0; i < 5; i++) { const u = frac(t * 0.16 + i / 5), r = s * (0.25 + u * 0.75) * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.6; b.add('ball', paint(i % 2 ? '#8d7484' : '#a58a94', { rough: 1, soft: 1 }), x + Math.sin(u * 3 + i) * s * 0.35 + u * s * 0.8, y + u * s * 4, z, r, r * 0.9, r); } }
  /* a volcano: smoke, and every few seconds a fountain of lava */
  function erupt(b, x, y, z, s, t) {
    smoke(b, x, y, z, s * 0.42, t); const T = 7, w = frac(t / T) * T, n = Math.floor(t / T); if (w > 4) return;
    for (let i = 0; i < 16; i++) { const q = w - i * 0.13; if (q < 0 || q > 1.9) continue; const a = i * 2.4 + n, v = 0.45 + seeded(i + n) * 0.75, up = 3 + seeded(i * 7 + n) * 1.8, h = up * q - 2.9 * q * q, r = 0.13 * (0.7 + seeded(i + 3) * 0.7) * (1 - q * 0.35), vy = up - 5.8 * q; b.add('drop', i % 3 ? MOLTEN : BRIGHT, x + Math.sin(a) * v * q * s, y + h * s, z + Math.cos(a) * v * q * s, r * s, r * s * (1.2 + Math.abs(vy) * 0.25), r * s, vy < 0 ? Math.PI : 0); }
  }
  /* moving things, drawn again every frame. t is seconds; everything loops */
  function life(b, scene, t) {
    const { env, L } = scene; let id = 0;
    const over = (x, y, z) => { const p = scene.bus; return p ? Math.max(0, p.y + 2.5 - y) * smooth((3.7 - Math.hypot(x - p.x, z - p.z)) / 1.1) : 0; }; /* whoever comes to the parked bus goes over its roof */
    const on = (x, y, z, yaw, s, f, ...a) => { b.object('w' + id++); b.push(x, y + over(x, y, z), z, 0, yaw, 0, s); f(b, ...a); b.pop(); };
    /* a lap round the kitchen: where, and which way it faces */
    const spot = (u, m) => { const a = u * TAU, x = Math.sin(a), z = Math.cos(a), c = q => Math.max(-1, Math.min(1, q * 1.5)); return [L.cx + c(x) * L.w / 2 + x * m, L.cz + c(z) * L.h / 2 + z * m]; };
    const lap = (u, m) => { const p = spot(u, m), q = spot(u + 0.002, m); return [p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1])]; };
    /* Each walker has a patch of its own, r wide, on the lane m units out from the kitchen, about u of the way round: never by the
       parked bus, in water or in another's patch. f draws it, from the pose it is in */
    const homes = scene.homes || (scene.homes = new Map()), home = (u, m, r) => {
      const key = u + ':' + m; let h = homes.get(key); if (h) return h;
      for (let k = 0; k < 60; k++) { const [x, z] = spot(u + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.016, m), y = L.at(x, z), p = scene.bus; h = { x, z }; if ((!p || Math.hypot(x - p.x, z - p.z) > 4.6 + r) && (PLACES[env].water === undefined || y > PLACES[env].water + 0.25) && [...homes.values()].every(q => Math.hypot(q.x - x, q.z - z) > r + q.r + 0.3)) break; }
      h.r = r; homes.set(key, h); return h;
    };
    const roam = (kind, u, m, s, f, more) => { const o = gait(kind, s, { r: Math.min(1, m - 0.45), ...more }), h = home(u, m, o.r), w = wander(u * 40 + m, t, o), x = h.x + w.x, z = h.z + w.z; b.object('w' + id++); b.push(x, L.at(x, z), z, 0, w.yaw, 0, s); f(w.p); b.pop(); };
    const fly = (u, m, y, s, f, ...a) => { const [x, z, r] = lap(u, m); on(x, y + Math.sin(t * 0.9 + m) * 0.3, z, r, s, f, ...a); };
    const blink = (n, c, y0, y1, m) => { for (let i = 0; i < n; i++) { b.object('w' + id++); const [x, z] = lap(i * 0.618 + t * 0.006 * (1 + i % 3), m + 0.8 + (i % 5) * 0.9), k = Math.max(0, Math.sin(t * 1.6 + i * 2.1)); b.add('dot', glow(c, 5), x + Math.sin(t * 0.7 + i) * 0.7, y0 + seeded(i) * (y1 - y0) + Math.sin(t + i) * 0.25, z + Math.cos(t * 0.6 + i * 2) * 0.6, 0.015 + 0.045 * k); } };
    const shooting = (every, n) => { for (let i = 0; i < n; i++) { const c = t / every + i * 0.37, u = c % 1, k = Math.floor(c) + i * 7; b.object('w' + id++, u < 0.02); if (u < 0.22) { const q = u / 0.22, x = L.cx + (seeded(k) - 0.5) * 24 + q * 10, z = -7 - seeded(k + 1) * 4, y = -2 - q * 3; b.push(x, y, z, 0, 0, -0.29).add('star', glow('#fff0b0', 5), 0, 0, 0, 0.16, 0.16, 0.16, 0, t * 6); for (let j = 1; j < 9; j++) b.add('dot', glow(j % 2 ? '#ffd35c' : '#ff9dd0', 3), -j * 0.24, 0, 0, 0.1 * (1 - j / 9)); b.pop(); } } };
    if (env === 'forest') {
      fly(t * 0.02, 3, -0.6, 1.1, bird, '#6fa8e8', t); fly(t * 0.02 - 0.018, 3.5, -0.9, 1, bird, '#ff9f7a', t + 1); fly(0.5 + t * 0.017, 5, -2, 1.2, bird, '#ffd35c', t + 2);
      for (let i = 0; i < 3; i++) roam('hopper', i / 3 + 0.1, 2.2 + i * 1.1, 1.15, p => hopper(b, ['#f2d5b4', '#fff1e2', '#e6b892'][i], t + i, p));
      for (let i = 0; i < 4; i++) fly(i / 4 + t * 0.012, 1.2 + i * 0.5, -1.4 - i * 0.5, 1.2, moth, ['#ffd35c', '#9fd0ff', '#ffb0ca', '#ffffff'][i], t + i);
      { const x = -1.9, z = 2.4; on(x, -0.55, z, 0.6, 1.15, perched, t); }
      blink(18, '#d8f07a', -2.6, -0.4, 1);
    } else if (env === 'farm') {
      b.object('w' + id++); b.push(-4.2, L.at(-4.2, -5.6) + 2.7, -4.62, 0, 0, t * 0.6); for (let i = 0; i < 4; i++) b.push(0, 0, 0, 0, 0, i * Math.PI / 2).add(box(0.42, 1.7, 0.04, 0.015), paint('#f6e6c8', { rough: 0.9, layer: 'cloth' }), 0.14, 1.05, 0).add(box(0.07, 2, 0.07, 0.02), bark('#7d5a44'), -0.05, 0.95, 0).pop(); b.add('ball', enamel('#b8543f'), 0, 0, 0.05, 0.14).pop();
      for (let i = 0; i < 3; i++) fly(t * 0.024 + i * 0.02, 4 + i * 0.4, 1.4 + i * 0.3, 1.1, bird, '#4a4468', t * 0.8 + i);
      for (let i = 0; i < 4; i++) roam('hen', i / 4 + 0.03, 1.6 + i * 0.35, 1.1, p => hen(b, i, t, p));
      for (let i = 0; i < 2; i++) roam('hopper', 0.4 + i * 0.5, 2.8 + i * 0.6, 1.05, p => hopper(b, ['#e6b892', '#fff1e2'][i], t + i, p));
      blink(10, '#ffd35c', -0.4, 1, 1.4);
    } else if (env === 'pond') {
      for (let i = 0; i < 4; i++) { const [x, z, r] = lap(t * 0.008 - i * (i ? 0.017 : 0) - (i ? 0.006 : 0), 1.7); on(x, -0.4, z, r, 1.1, duck, ['#ff8fb4', '#9fe0d0', '#ffd95e', '#c9a2f0'][i], i ? 0.62 : 1.05, t + i, now(i, t, 8, 2.6, ['dabble', 'flap', 'wag'])); }
      for (let i = 0; i < 3; i++) { const u = (t * 0.16 + i / 3) % 1, k = Math.floor(t * 0.16 + i / 3) + i * 5, [x, z] = lap(seeded(k), 1.8), q = Math.min(1, u / 0.17); b.object('w' + id++, u < 0.02); if (q < 1 && !over(x, -9, z)) { b.push(x + (q - 0.5) * 1.3, -0.5 + Math.sin(q * Math.PI) * 1.1, z, 0, 0, Math.cos(q * Math.PI) * 1).call(raw.fish).pop(); for (let j = 0; j < 5; j++) b.add('dot', paint('#e8fbff', { rough: 0.1, coat: 1 }), x - 0.6 + (seeded(j) - 0.5) * 0.4, -0.4 + Math.sin(Math.min(1, q * 1.6) * Math.PI) * (0.25 + seeded(j + 3) * 0.3), z + (seeded(j + 6) - 0.5) * 0.4, 0.045); } }
      for (let i = 0; i < 2; i++) roam('crab', 0.3 + i * 0.45, 3.2, 1.15, p => crab(b, i, t, p));
      for (let i = 0; i < 3; i++) { const [x, z] = lap(0.13 + i * 0.29, 1.3 + i * 0.2), f = perch(i, t, 2.8 + i * 0.4, ['croak', 'look']); b.object('w' + id++); b.add('disc', paint('#5fbc7c', { rough: 0.5, coat: 0.6, layer: 'foliage', scale: 0.5 }), x, -0.37, z, 0.45, 0.04, 0.42); on(x, -0.33, z, f.yaw, 1.15, frog, t + i, f.p); }
      for (let i = 0; i < 4; i++) fly(i / 4 + t * 0.02, 1 + i * 0.7, 0.5, 1, o => { o.add('pill', glow('#5cd8e8', 0.8), 0, 0, -0.08, 0.035, 0.16, 0.035, Math.PI / 2); wings(o, 0.02, 0.05, 0.24, Math.sin(t * 40) * 0.25, paint('#dff6ff', { rough: 0.2, coat: 1, soft: 1 }), 0.45); wings(o, 0.02, -0.04, 0.2, -Math.sin(t * 40) * 0.25, paint('#dff6ff', { rough: 0.2, coat: 1, soft: 1 }), 0.45); });
    } else if (env === 'toys') {
      const ex = L.w / 2 + 2.05, ez = L.h / 2 + 1.75; for (let i = 0; i < 5; i++) { const a = t * 0.16 - i * 0.092, x = L.cx + Math.sin(a) * ex * 1.14, z = L.cz + Math.cos(a) * ez * 1.14; on(x, -1.36, z, Math.atan2(Math.cos(a) * ex, -Math.sin(a) * ez), 1, wagon, i, t); }
      for (let i = 0; i < 2; i++) fly(t * 0.035 + i * 0.5, 3.2 + i, 1, 1.2, glider, i, t);
      { const x = -2.9, z = L.h * 0.25; on(x, -1.5, z, t * 9, 1.2, o => o.push(0, 0, 0, 0.12).add('cone', enamel('#2fc4b8'), 0, 0.5, 0, 0.42, 0.5, 0.42, Math.PI).add('disc', enamel('#ffd35c'), 0, 0.5, 0, 0.43, 0.1, 0.43).add('post', enamel('#ff7a6e'), 0, 0.6, 0, 0.05, 0.25, 0.05).add('star', enamel('#fff8ea'), 0.2, 0.61, 0, 0.12, 0.12, 0.05, -Math.PI / 2).pop()); }
      for (let i = 0; i < 2; i++) roam('mouse', 0.3 + i * 0.45, 1.3 + i * 0.1, 1, p => mouse(b, i, t, p));
    } else if (env === 'clouds') {
      { const u = (t * 0.018) % 1; b.object('w' + id++, u < 0.004); b.push(L.cx - 19 + u * 38, -3.8 + Math.sin(t * 0.5) * 0.4, -3.6 + Math.sin(u * 5), Math.sin(t * 0.5) * 0.06, Math.PI / 2, 0, 1.25); const p = whaleNow(1, t); if (scene.bus) p.e *= smooth((Math.abs(L.cx - 19 + u * 38 - scene.bus.x) - 2.8) / 2); /* small tricks only beside the parked bus */ whale(b, t, p); b.pop(); }
      { const u = (t * 0.013 + 0.5) % 1; b.object('w' + id++, u < 0.004); b.push(L.cx + 19 - u * 38, -5.6 + Math.sin(t * 0.6) * 0.3, L.h * 0.52, 0, -Math.PI / 2, 0, 0.75); whale(b, t + 2, whaleNow(5, t, ['spout', 'roll', 'wave', 'sing'])); b.pop(); /* it swims under the kitchen, so no leaps */ }
      on(-5.4, -0.4, -3.6, 0, 1.2, balloon, '#ff7a6e', t); on(L.w + 5.6, -1.2, 0.5, 0, 1.15, balloon, '#7db8ff', t + 2); on(L.cx + 1, -3.6, -7.5, 0, 1.3, balloon, '#ffd35c', t + 4);
      for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2), a = t * 0.02 * TAU, x = L.cx + Math.sin(a) * 9.5, z = L.cz + Math.cos(a) * 6.5, r = Math.atan2(Math.cos(a) * 9.5, -Math.sin(a) * 6.5); on(x - Math.sin(r) * k * 0.6 + Math.cos(r) * s * k * 0.5, -0.9, z - Math.cos(r) * k * 0.6 - Math.sin(r) * s * k * 0.5, r, 1.15, bird, '#ffffff', t * 0.6 + k, false); }
    } else if (env === 'mushrooms') {
      for (let i = 0; i < 4; i++) roam('snail', i / 4 + 0.06, 1.3 + i * 0.4, 1.2, p => snail(b, ['#ff9dd0', '#7cf0dc', '#ffb35c', '#b58cff'][i], t + i, p));
      for (let i = 0; i < 7; i++) fly(i / 7 + t * 0.01 * (1 + i % 3 * 0.35), 1 + i * 0.5, -0.2 + (i % 3) * 0.3, 1.25, moth, ['#7cf0dc', '#ff9dd0', '#b0c0ff'][i % 3], t + i, true);
      for (let i = 0; i < 3; i++) { const [x, z] = lap(0.2 + i * 0.31, 3 + i); on(x, L.at(x, z) + 1.5 + Math.sin(t * 0.8 + i) * 0.35, z, t * 0.2 + i, 0.9, jelly, i, t); }
      blink(14, '#8ff0d8', -1, 0.8, 0.9);
    } else if (env === 'snow') {
      for (let i = 0; i < 5; i++) { const slide = i % 3 === 2; roam('penguin', i / 5 + 0.04, 1.35 + (i % 2) * 0.35, 1.1, p => penguin(b, t + i, p, slide ? p.go : 0, root.MSC.Critters.CUPS[i]), slide ? { pace: 0.8, r: 0.95 } : null); }
      for (let i = 0; i < 3; i++) roam('hopper', 0.2 + i / 3, 2.8 + i * 0.6, 1.1, p => hopper(b, '#f8f6ff', t + i * 3, p));
      for (let i = 0; i < 2; i++) fly(i / 2 + t * 0.02, 4.5, 0.9, 1.05, bird, ['#ff8a7a', '#8fc1ff'][i], t + i);
    } else if (env === 'lava') {
      b.object('lava'); b.add('disc', paint('#ff7a24', { kind: 'lava' }), L.cx, -1.95, L.cz, 60, 0.05, 60);
      L.vents.forEach(([x, z], i) => { b.object('w' + id++); splash(b, x, -1.9, z, 1 + seeded(i + 2) * 0.5, t, i); }); L.crater.forEach(([x, y, z, r], i) => { b.object('w' + id++); if (i < 3) erupt(b, x, y, z, [0.55, 1.5, 1.2][i], t + i * 3.4); else smoke(b, x, y, z, 0.45, t + i); });
      /* the dragon on its rock. Now and then it flies a round behind the kitchen, where it hides nothing */
      const w = day(t + 4, { s: 3.1, yaw: -0.35, A: L.nest, B: L.nest, air: f => { const u = 0.9 - f * (TAU - 0.2); return [L.w * 0.5 + 1.2 + Math.sin(u) * (L.w * 0.5 + 1.8), 1.7 + Math.sin(f * 14) * 0.3, -6.6 + Math.cos(u) * 2.5]; }, plan: [['look', 3], ['fire', 3.4], ['look', 3], ['stretch', 2.6], ['spin', 4.5], ['lie', 3], ['sleep', 11], ['lie', 2.2], ['shake', 1.7], ['look', 1.5], ['yawn', 2.2], ['fire', 3], ['flap', 1.4], ['fly', 20]] });
      b.object('dragon'); b.push(w.at[0], w.at[1] + over(...w.at) * w.fly, w.at[2], 0, w.yaw, 0, 3.1).push(0, 0.25, 0, -w.pitch, 0, w.roll).push(0, -0.25, 0); dragon(b, 0, t, w.p, w.fly); b.pop().pop().pop();
    } else if (env === 'rooftops') {
      [[-0.78, '#ff8fae', 0], [L.w + 0.78, '#7fc4f0', 2]].forEach(([x, c, k]) => { const w = wander(k + 1, t, gait('sparrow', 1.5, { line: L.h - 2 })); on(x, 0, 1 + w.z, w.yaw, 1.5, sparrow, c, t + k, w.p); });
      for (let i = 0; i < 12; i++) { const u = (t * 0.03 * (1 + i % 3 * 0.2) + seeded(i)) % 1, s = i % 2 ? 1 : -1, x = L.cx + (Math.floor(i / 2) - 2.5) * 4.6 + 0.2 + s * 0.35, z = L.cz + (u - 0.5) * 44 * s; b.object('w' + id++, u < 0.01); b.push(x, -10.85, z, 0, s > 0 ? 0 : Math.PI).add(box(0.42, 0.3, 0.85, 0.1), enamel(TRAIN[i % 4])); for (const e of [-1, 1]) b.add('dot', glow('#fff0c0', 5), e * 0.14, 0, 0.44, 0.07).add('dot', glow('#ff4a3a', 3), e * 0.14, 0, -0.44, 0.06); b.pop(); }
      for (let i = 0; i < 6; i++) { const u = (t * 0.02 + i / 6) % 1, [x, z] = lap(i * 0.17 + 0.6, 2 + (i % 3) * 1.6); b.object('w' + id++, u < 0.01); b.push(x + Math.sin(t * 0.4 + i) * 0.4, -7 + u * 11, z, 0, t * 0.2, 0, Math.min(1, u * 8, (1 - u) * 8)).add('sack', paint('#ffb06a', { rough: 0.8, soft: 1, glow: 1.2, layer: 'cloth' }), 0, 0, 0, 0.2, 0.36, 0.2).add('dot', glow('#ffd35c', 4), 0, 0, 0, 0.07).pop(); }
      L.roofs.slice(0, 4).forEach(([x, y, z], i) => { const w = perch(i + 1, t, 3.4 + i * 0.6, ['preen', 'chirp', 'flap', 'peck']); on(x, y, z, w.yaw, 1.5, sparrow, ['#ffd35c', '#b58cff', '#7fe0c8'][i % 3], t + i * 3, w.p); });
      shooting(7, 3); fly(t * 0.02, 5, 0.4, 1, bird, '#8f86c8', t);
    }
  }
  function titleLife(b, t) {
    b.object('t0'); const u = (t * 0.02) % 1; b.push(-17 + u * 34, 4.6 + Math.sin(t * 0.5) * 0.3, -11, Math.sin(t * 0.5) * 0.05, 1.45, 0, 1.15); whale(b, t, whaleNow(2, t)); b.pop();
    for (let i = 0; i < 4; i++) { b.object('t' + (i + 1)); const a = t * 0.5 + i * 1.7; b.push(Math.sin(a) * (2 + i) + (i % 2 ? 2 : -2), 0.9 + Math.sin(t * 1.3 + i) * 0.25, Math.cos(a * 1.3) * 1.2 + 0.3, 0, a + 1.6, 0, 1.2); moth(b, ['#ffd35c', '#9fd0ff', '#ffb0ca', '#ffffff'][i], t + i); b.pop(); }
    for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i * 0.7) % 30; b.object('t' + (i + 6), u < 0.05); b.push(15 - u, 5 + i * 0.35 + Math.sin(t + i) * 0.1, -6 - i * 0.4, 0, -Math.PI / 2, 0, 1.2); bird(b, '#ffe9f2', t * 0.7 + i); b.pop(); }
  }
  root.MSC.Scenery = { build, life, title, titleLife, land, look, PLACES, tree, fir, rock, splash, smoke, erupt, floating, stone, noise, fbm, rgb, FLAKES, bird, moth, hopper, duck, sparrow, penguin, snail, frog, whale, balloon, hen, jelly, mouse, owl, crab, glider, dragon, wagon };
})(typeof window !== 'undefined' ? window : globalThis);
