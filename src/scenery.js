/* Midnight Snack Club - the world around each kitchen: land, plants, weather, creatures. No GL here. */
(function (root) {
  'use strict';
  const M = root.MSC.Models, { paint, glow, enamel, food, matte, metal, box, face, seeded, mix, lin, toadstool, puff, raw, INK, WHITE } = M, TAU = Math.PI * 2;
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
  for (let s = 0; s < 3; s++) {
    M.define('bush' + s, lumpy(14, 9, d => 0.82 + 0.42 * n3(d, 2.6, 5 + s * 9)));
    M.define('rock' + s, lumpy(11, 7, d => 0.68 + 0.62 * n3(d, 1.5, 3 + s * 13)));
  }
  M.define('trunk', M.lathe([[0, 0], [1.7, 0], [1.15, 0.07], [0.86, 0.2], [0.72, 0.55], [0.55, 1], [0, 1]], { n: 2, seg: 11 }));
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
    pond: { ground: ['#4d8f55', 'moss'], second: '#8a7c50', cliff: '#77766f', cap: ['#5a9a55', 0.6], wind: [-0.8, -9.5, 0.2, 0], gust: 1.1, weather: ['rain', 620], rain: 0.8, grass: [4200, ['#58b06a', '#7fc864', '#3f9568'], 0.6], water: -0.38 },
    toys: { ground: ['#8f6fc0', 'cloth'], second: '#c986a8', cliff: '#8f6fc0', cap: null, wind: [0.1, -0.08, 0.05, 0], gust: 0, weather: ['dust', 170] },
    clouds: { ground: ['#6fa06a', 'moss'], second: '#8a9a60', cliff: '#8a7a86', cap: ['#8cc070', 0.6], wind: [1.1, -0.28, 0.25, 0], gust: 1.4, weather: ['petal', 240], grass: [1700, ['#8ad07a', '#a6dd80', '#6cc090'], 0.4] },
    mushrooms: { ground: ['#3f6f78', 'moss'], second: '#5a4f86', cliff: '#5d5a7c', cap: ['#4f9088', 0.6], wind: [0.14, 0.3, 0.06, 0], gust: 0.5, weather: ['spore', 260], grass: [4200, ['#3f9a98', '#5a7fc0', '#54b08a'], 0.55], water: -1.95 },
    snow: { ground: ['#dfeafa', 'snow'], second: '#c3d6f2', cliff: '#7f8aa6', cap: ['#f2f7ff', 1], wind: [0.55, -1.15, 0.25, 0.4], gust: 0.7, weather: ['snow', 820], grass: [900, ['#b7c8a8', '#d8dcc0', '#9fb8b0'], 0.4] },
    rooftops: { ground: ['#4a4270', 'stone'], second: '#3a3560', cliff: '#5a5080', cap: null, wind: [0.35, -0.25, 0.1, 0], gust: 0.9, weather: ['spark', 170], grass: [700, ['#6fae72', '#8cc47c', '#5a9a80'], 0.42] },
    title: { ground: ['#5fae62', 'moss'], second: '#6d9a4c', cliff: '#7a5560', cap: ['#69b060', 0.5], wind: [0.9, -0.3, 0.3, 1], gust: 1.3, weather: ['petal', 90], grass: [1500, ['#6cc060', '#8ad46c', '#52ac62'], 0.34] }
  };
  const FLAKES = { /* shape of one weather piece: colours, size, material */
    leaf: [['#e8983a', '#d9643a', '#c9b04a', '#8fae4a'], [0.1, 0.012, 0.065], { rough: 0.8, soft: 1 }], petal: [['#ffb7cf', '#ffd6e2', '#fff0f4'], [0.075, 0.012, 0.05], { rough: 0.7, soft: 1 }], snow: [['#ffffff', '#eaf3ff'], [0.06, 0.06, 0.06], { rough: 0.9, soft: 1, glow: 0.25 }],
    rain: [['#bfe4f2'], [0.007, 0.3, 0.007], { rough: 0.2, soft: 1, glow: 0.35 }], dust: [['#ffe9c0', '#ffd9f0'], [0.02, 0.02, 0.02], { rough: 1, glow: 1.3 }], spore: [['#8ff0d8', '#d8a8ff', '#fff0a8'], [0.03, 0.03, 0.03], { rough: 1, glow: 2.2 }], spark: [['#ffe9a8', '#c8d4ff'], [0.024, 0.024, 0.024], { rough: 1, glow: 2 }]
  };
  const SPAN = { forest: [40, 13, 32], pond: [38, 12, 30], rooftops: [40, 14, 32], clouds: [40, 14, 32], title: [24, 11, 18] };
  /* numbers the renderer needs for a place */
  function look(env, w, h) {
    const p = PLACES[env], s = SPAN[env] || [38, 10, 30], still = env === 'pond' ? 0 : env === 'title' ? 1.6 : 1.4;
    return { wind: p.wind, box: [w / 2, s[1], env === 'title' ? 2 : s[1] / 2 - (env === 'forest' || env === 'clouds' || env === 'rooftops' ? 6 : 1.4), p.gust], span: [s[0], s[2], still], rect: [0, 0, w, h], cap: p.cap ? [...rgb(p.cap[0]), p.cap[1]] : null, cliff: rgb(p.cliff), second: rgb(p.second), rain: p.rain || 0 };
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
    for (let i = 0; i < 4; i++) b.add('cone', leafy(mix(c, '#1c3040', 0.28 - i * 0.09), n + i), 0, 0.42 + i * 0.48, 0, 0.82 - i * 0.17, 0.86, 0.82 - i * 0.17, 0, i * 1.7);
    b.pop();
  }
  const stone = c => paint(c, { rough: 0.95, layer: 'stone', scale: 0.7 });
  const rock = (b, x, y, z, s, c, n) => b.add('rock' + n % 3, stone(c), x, y + s * 0.12, z, s, s * (0.55 + seeded(n) * 0.4), s * 0.85, 0, n * 1.9);
  function fence(b, L, x0, z0, x1, z1) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1), m = paint('#a98660', { rough: 0.95, layer: 'wood', scale: 0.8 }), yaw = Math.atan2(-(z1 - z0), x1 - x0), at = k => { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; return [x, L.at(x, z), z]; };
    for (let i = 0; i <= n; i++) { const [x, y, z] = at(i); b.add(box(0.12, 0.85, 0.12, 0.03), m, x, y + 0.3, z, 1, 1, 1, 0, yaw, (seeded(i) - 0.5) * 0.12); if (i < n) { const q = at(i + 1), dx = Math.hypot(q[0] - x, q[2] - z), sl = Math.atan2(q[1] - y, dx); for (const u of [0.28, 0.56]) b.add(box(1.16, 0.09, 0.05, 0.02), m, (x + q[0]) / 2, (y + q[1]) / 2 + u, (z + q[2]) / 2, 1, 1, 1, 0, yaw, sl); } }
  }
  function floating(b, x, y, z, s, n) { /* a small island in the sky */
    b.push(x, y, z, 0, n, 0, s).add('disc', paint('#6fb068', { rough: 0.95, layer: 'moss', scale: 0.7, soft: 0.3 }), 0, -0.3, 0, 1.5, 0.3, 1.2).add('rock' + n % 3, stone('#8f7c8c'), 0, -0.75, 0, 1.55, 0.75, 1.25).add('rock' + (n + 1) % 3, stone('#7d6b80'), 0.1, -1.35, 0, 0.95, 0.9, 0.8);
    tree(b, -0.35, 0, -0.2, 0.75, ['#7cc26a', '#f0a0be', '#8fd0a0'][n % 3], n); rock(b, 0.75, 0, 0.3, 0.22, '#a898a8', n); b.pop();
  }
  function house(b, x, y, z, w, h, d, n) {
    const wall = paint(['#8a5f7c', '#6f64a8', '#9a7288', '#5f5a96'][n % 4], { rough: 0.9, layer: 'brick', scale: 0.75, seed: n % 5 }), tile = paint(['#b85a6c', '#5a6fae', '#a8668c'][n % 3], { rough: 0.8, layer: 'shingle', scale: 0.8 });
    b.push(x, y, z).add(box(1, 1, 1, 0.012), wall, 0, h / 2, 0, w, h, d);
    if (n % 3) { /* pitched roof */ const run = w / 2 + 0.16, rise = w * 0.38, len = Math.hypot(run, rise), a = Math.atan2(rise, run); for (const s of [-1, 1]) b.add(box(1, 0.09, 1, 0.02), tile, s * run / 2, h + rise / 2, 0, len + 0.05, 1, d + 0.3, 0, 0, -s * a); b.add(box(0.3, 0.9, 0.3, 0.03), wall, w * 0.24, h + rise * 0.75, -d * 0.2); }
    else { /* flat roof with a tank or a garden */ b.add(box(1, 0.16, 1, 0.03), stone('#8a80a8'), 0, h + 0.05, 0, w + 0.16, 1, d + 0.16); if (n % 2) b.add('post', paint('#a8785a', { rough: 0.9, layer: 'wood' }), -w * 0.18, h + 0.3, 0, 0.42, 0.75, 0.42).add('cone', tile, -w * 0.18, h + 1.02, 0, 0.52, 0.4, 0.52); else for (let i = 0; i < 3; i++) b.add('bush' + i, leafy('#6fae72', i), (i - 1) * w * 0.26, h + 0.25, d * 0.15, 0.3, 0.26, 0.28); }
    const cols = Math.max(2, Math.round(w / 0.75)); for (let i = 0; i < cols; i++) for (let k = 0; k < Math.min(6, Math.floor(h / 0.95)); k++) if (seeded(n * 7 + i * 3 + k * 11) > 0.38) b.add(box(0.26, 0.4, 0.05, 0.015), glow(seeded(n + i + k) > 0.7 ? '#9fd0ff' : '#ffc062', 2), (i - (cols - 1) / 2) * w / cols, h - 0.55 - k * 0.95, d / 2);
    b.pop();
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
    rooftops(b, L) {
      let n = 0; /* city blocks with streets between, lower at the front so the view stays open */
      for (let j = -3; j < 5; j++) for (let i = -4; i < 6; i++) {
        const x = L.cx + (i - 0.5) * 4.6 + (j % 2) * 0.8, z = L.cz + (j - 0.6) * 4.3, d = L.out(x, z), w = 2.5 + seeded(n) * 0.9, dp = 2.4 + seeded(n + 40) * 0.8; n++;
        const y = L.at(x, z), top = d < 1.9 ? -1.9 - seeded(n) * 2 : Math.min(headroom(L, x, z) - 2, -3.6 + seeded(n + 9) * 3.6 + Math.max(0, d - 6) * 0.25); house(b, x, y, z, w, Math.max(2, top - y), dp, n);
      }
      for (let i = 0; i < 40; i++) { const x = L.cx + (Math.floor(i / 8) - 2) * 4.6 + 0.5, z = L.cz + (i % 8 - 4) * 3.4; b.add('post', metal('#5a5080'), x, -11, z, 0.05, 1.2, 0.05).add('dot', glow('#ffc062', 4), x, -9.75, z, 0.14); }
      const cord = metal('#4a4270'); for (const [x0, z0, x1, z1, y] of [[-0.3, -0.35, -5.4, -4.2, 1.2], [L.w + 0.3, -0.35, L.w + 5.4, -4, 1.2]]) for (let k = 1; k < 10; k++) { const q = k / 10, yy = y - Math.sin(q * Math.PI) * 0.8 + q * 0.3, x = x0 + (x1 - x0) * q, z = z0 + (z1 - z0) * q; b.add('ball', glow(['#ff8a6a', '#ffd35c', '#7cf0dc', '#ff9dd0'][k % 4], 2.2), x, yy - 0.12, z, 0.1, 0.12, 0.1).add('dot', cord, x, yy, z, 0.03, 0.05, 0.03); }
    }
  };
  /* everything still: goes to the graphics card once per kitchen */
  function build(b, g) {
    const env = M.LOOK[g.level.id].env, L = land(env, g.w, g.h), p = PLACES[env], name = 'land:' + g.level.id;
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

  /* ---------- creatures. All face +z ---------- */
  function wings(b, y, z, s, flap, mat, width = 0.9) { for (const q of [-1, 1]) b.push(0, y, z, 0, 0, q * flap).add('leaf', mat, q * 0.02, 0, 0, s * width, s, s * 0.7, Math.PI / 2, 0, -q * Math.PI / 2).pop(); }
  const eyes = (b, x, y, z, s) => { for (const q of [-1, 1]) b.add('dot', INK, q * x, y, z, s).add('dot', WHITE, q * x + s * 0.3, y + s * 0.4, z + s * 0.6, s * 0.35); };
  function bird(b, c, t, glide) { const f = glide ? Math.sin(t * 2) * 0.15 + 0.15 : Math.sin(t * 11) * 0.75; b.add('ball', food(c), 0, 0, 0, 0.13, 0.12, 0.2).add('ball', food(c), 0, 0.08, 0.17, 0.1).add('cone', food('#ffb347'), 0, 0.07, 0.25, 0.035, 0.1, 0.035, Math.PI / 2).add('leaf', food(mix(c, '#2a1a3a', 0.25)), 0, 0, -0.16, 0.16, 0.24, 0.3, -Math.PI / 2); eyes(b, 0.06, 0.11, 0.24, 0.022); wings(b, 0.03, 0, 0.36, f, food(mix(c, '#ffffff', 0.2))); }
  function moth(b, c, t, lit) { const m = lit ? glow(c, 1.5) : paint(c, { rough: 0.6, soft: 1 }); wings(b, 0, 0.03, 0.17, Math.sin(t * 14) * 0.9 + 0.2, m, 1.3); wings(b, 0, -0.05, 0.12, Math.sin(t * 14) * 0.9 + 0.1, m, 1.3); b.add('pill', INK, 0, 0, 0, 0.03, 0.09, 0.03, Math.PI / 2); }
  function hopper(b, c, t, ears) { const h = Math.abs(Math.sin(t * 4)), k = matte(c); b.push(0, h * 0.26, 0, -Math.cos(t * 4) * 0.2).add('ball', k, 0, 0.17, -0.03, 0.17, 0.16, 0.22).add('ball', k, 0, 0.33, 0.14, 0.13).add('dot', matte('#ffffff'), 0, 0.2, -0.25, 0.07); if (ears) for (const q of [-1, 1]) b.add('pill', k, q * 0.05, 0.53, 0.1, 0.055, 0.15, 0.045, -0.25, 0, -q * 0.15); eyes(b, 0.07, 0.36, 0.24, 0.025); b.add('dot', paint('#ff8aa0', { rough: 0.6 }), 0, 0.32, 0.27, 0.02); for (const q of [-1, 1]) b.add('dot', k, q * 0.09, 0.03, 0.06, 0.05, 0.04, 0.09); b.pop(); }
  function duck(b, c, s, t) { b.push(0, Math.sin(t * 2) * 0.012, 0, Math.sin(t * 1.7) * 0.04, 0, 0, s).add('ball', food(c), 0, 0.06, 0, 0.19, 0.14, 0.26).add('cone', food(c), 0, 0.1, -0.2, 0.09, 0.2, 0.09, -1).add('ball', food(c), 0, 0.31, 0.16, 0.12).add('dot', food('#ffa53a'), 0, 0.28, 0.29, 0.07, 0.025, 0.07); eyes(b, 0.07, 0.34, 0.25, 0.022); b.pop(); }
  function cat(b, c, t, sit) { const k = matte(c), w = sit ? 0 : t * 7; b.add('ball', k, 0, 0.23, 0, 0.13, 0.13, 0.27).add('ball', k, 0, 0.4, 0.26, 0.14, 0.125, 0.12); for (const q of [-1, 1]) { b.add('cone', k, q * 0.08, 0.47, 0.25, 0.05, 0.12, 0.04); for (const e of [-1, 1]) b.add('post', k, q * 0.07, 0, e * 0.16 + Math.sin(w + q * e * 1.6) * 0.05, 0.035, 0.2, 0.035); } eyes(b, 0.06, 0.42, 0.36, 0.026); b.push(0, 0.28, -0.25, -0.5 + Math.sin(t * 2) * 0.1, 0, Math.sin(t * 1.6) * 0.35).add('pill', k, 0, 0.18, 0, 0.055, 0.2, 0.055).pop(); }
  function penguin(b, t, slide) { const r = Math.sin(t * 7) * 0.14; b.push(0, slide ? 0.13 : 0, 0, slide ? 1.45 : 0, 0, slide ? 0 : r).add('ball', food('#39406e'), 0, 0.27, 0, 0.2, 0.28, 0.18).add('ball', food('#ffffff'), 0, 0.24, 0.05, 0.155, 0.22, 0.15).add('cone', food('#ffb347'), 0, 0.4, 0.16, 0.04, 0.12, 0.04, Math.PI / 2); eyes(b, 0.075, 0.44, 0.155, 0.024); for (const q of [-1, 1]) b.add('pill', food('#39406e'), q * 0.21, 0.27, 0, 0.05, 0.13, 0.09, 0, 0, q * (0.45 + Math.abs(r) * 2)).add('dot', food('#ffb347'), q * 0.08, 0.02, 0.06, 0.07, 0.025, 0.1); b.pop(); }
  function snail(b, c, t) { b.add('ball', food('#f2dcc0'), 0, 0.06, 0.05, 0.08, 0.06, 0.26 + Math.sin(t * 2) * 0.02).add('ball', paint(c, { rough: 0.3, coat: 1, soft: 0.6, glow: 0.35 }), 0, 0.2, -0.04, 0.11, 0.17, 0.17).add('thin', enamel('#fff3dc'), 0.09, 0.2, -0.04, 0.1, 0.1, 0.1, 0, 0, Math.PI / 2); for (const q of [-1, 1]) b.add('post', food('#f2dcc0'), q * 0.04, 0.09, 0.24, 0.014, 0.14, 0.014, 0.3, 0, -q * 0.3).add('dot', INK, q * 0.08, 0.23, 0.29, 0.026); }
  function frog(b, hop) { const k = food('#7fce5a'); b.push(0, hop * 0.7, 0, -hop * 0.5).add('ball', k, 0, 0.11, 0, 0.16, 0.11, 0.19); for (const q of [-1, 1]) b.add('dot', k, q * 0.08, 0.21, 0.08, 0.06).add('dot', INK, q * 0.08, 0.225, 0.13, 0.03).add('dot', k, q * 0.16, 0.05, -0.08 - hop * 0.12, 0.06, 0.05, 0.12 + hop * 0.1); b.add('smile', INK, 0, 0.12, 0.185, 0.05).pop(); }
  function whale(b, t) { const k = paint('#8fb4ec', { rough: 0.5, coat: 0.7, soft: 0.5, layer: 'skin', scale: 0.8 }), w = paint('#f4f8ff', { rough: 0.6, soft: 0.6 }); b.add('ball', k, 0, 0, 0, 0.95, 0.72, 1.5).add('ball', w, 0, -0.17, 0.12, 0.84, 0.6, 1.36); b.push(0, 0.05, -1.3, Math.sin(t * 1.4) * 0.28).add('cone', k, 0, 0, 0.15, 0.42, 1.1, 0.34, -Math.PI / 2); wings(b, 0.02, -0.85, 0.7, 0.2, k, 0.8); b.pop(); for (const q of [-1, 1]) b.push(q * 0.8, -0.25, 0.35, 0, 0, -q * (0.35 + Math.sin(t * 1.4) * 0.3)).add('leaf', k, 0, 0, 0, 0.6, 0.85, 0.9, Math.PI / 2, 0, -q * Math.PI / 2).pop(); eyes(b, 0.7, 0.02, 0.98, 0.085); for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i / 4) % 1; b.add('dot', w, 0, 0.72 + u * 0.8, 0.3 + (i % 2 - 0.5) * u * 0.5, 0.12 * Math.sin(u * Math.PI)); } }
  function balloon(b, c, t) { b.push(0, Math.sin(t * 0.7) * 0.15, 0, 0, t * 0.1); for (let i = 0; i < 8; i++) b.push(0, 0, 0, 0, i / 8 * TAU).add('ball', paint(i % 2 ? c : '#fff3dc', { rough: 0.6, soft: 0.6, layer: 'cloth', scale: 0.8 }), 0, 0, 0.2, 0.36, 0.78, 0.5).pop(); b.add(box(0.36, 0.28, 0.36, 0.05), paint('#a8784a', { rough: 0.9, layer: 'cloth' }), 0, -1.25, 0).add('drop', glow('#ffb347', 3), 0, -0.98, 0, 0.06, 0.09, 0.06); for (const q of [-1, 1]) for (const e of [-1, 1]) b.add('post', bark('#7a5a44'), q * 0.15, -1.12, e * 0.15, 0.012, 0.5, 0.012); b.pop(); }
  const TRAIN = ['#ff7a6e', '#ffd35c', '#2fc4b8', '#7db8ff'];
  function wagon(o, i, t) { const c = enamel(TRAIN[i % 4]); o.add(box(0.5, 0.12, 0.78, 0.04), enamel('#5a4a8c'), 0, 0.16, 0); if (!i) { o.add('post', c, 0, 0.42, -0.12, 0.2, 0.52, 0.2, Math.PI / 2).add(box(0.46, 0.52, 0.32, 0.05), enamel('#ffd35c'), 0, 0.46, -0.24).add('post', enamel('#3a2c50'), 0, 0.58, 0.26, 0.07, 0.24, 0.07).add('dot', glow('#ffe9a8', 4), 0, 0.42, 0.42, 0.07); face(o, 0.4, 0.4, 0.16); for (let k = 0; k < 4; k++) { const u = (t * 0.9 + k / 4) % 1; o.add('dot', paint('#ffffff', { rough: 1, soft: 1 }), 0, 0.85 + u * 0.8, 0.26 - u * 0.7, 0.15 * Math.sin(u * Math.PI)); } } else { o.add(box(0.46, 0.3, 0.7, 0.04), c, 0, 0.36, 0); o.push(0, 0.47, 0, 0, 0, 0, 1).call([raw.berry, raw.tomato, raw.mushroom, raw.pumpkin][i - 1]).pop(); } for (const q of [-1, 1]) for (const e of [-1, 1]) o.add('disc', enamel('#3a2c50'), q * 0.25, 0.1, e * 0.22, 0.12, 0.05, 0.12, t * 8, 0, Math.PI / 2); }
  function glider(o, i, t) { const p = paint(i ? '#ffd6e2' : '#ffffff', { rough: 0.8, soft: 0.7 }); o.push(0, 0, 0, 0, 0, Math.sin(t * 2) * 0.3); for (const q of [-1, 1]) o.add('triangle', p, q * 0.13, 0, -0.05, 0.2, 0.36, 0.02, Math.PI / 2, 0, q * 0.12); o.add('triangle', p, 0, -0.06, -0.05, 0.12, 0.34, 0.02, Math.PI / 2, 0, Math.PI / 2).pop(); }
  function owl(o, t) { o.add('ball', matte('#a8805a'), 0, 0.24, 0, 0.22, 0.27, 0.2).add('ball', matte('#f0dcc0'), 0, 0.2, 0.07, 0.16, 0.2, 0.15); for (const q of [-1, 1]) o.add('dot', WHITE, q * 0.085, 0.36, 0.16, 0.08, 0.08, 0.03).add('dot', INK, q * 0.085, 0.36, 0.185, 0.045, t % 4 < 0.15 ? 0.006 : 0.05, 0.02).add('cone', matte('#a8805a'), q * 0.13, 0.46, 0.02, 0.05, 0.12, 0.05).add('leaf', matte('#8a6444'), q * 0.2, 0.32, -0.02, 0.24, 0.3, 0.5, 0, 0, Math.PI); o.add('cone', food('#ffb347'), 0, 0.3, 0.19, 0.03, 0.07, 0.03, 1.9).add('trunk', bark('#80604a'), 0, -3.4, 0, 0.42, 3.4, 0.42).add('disc', paint('#d9b487', { rough: 0.9, layer: 'wood' }), 0, -0.02, 0, 0.22, 0.03, 0.22); }
  function mouse(o, i, t) { o.push(0, 0.05, 0).add('ball', matte(i ? '#d8d0e0' : '#b8a8c4'), 0, 0.12, 0, 0.13, 0.12, 0.19); for (const q of [-1, 1]) o.add('disc', matte('#ffb7c8'), q * 0.09, 0.26, 0.08, 0.07, 0.02, 0.07, Math.PI / 2); eyes(o, 0.05, 0.16, 0.17, 0.02); o.add('dot', food('#ff8aa0'), 0, 0.11, 0.2, 0.025).add('pill', matte('#ffb7c8'), 0, 0.06, -0.3, 0.02, 0.16, 0.02, Math.PI / 2 + Math.sin(t * 6) * 0.1).pop(); }
  function jelly(o, i, t) { const p = 1 + Math.sin(t * 2.4 + i) * 0.12, c = paint(['#9ff0e8', '#ffb0e0', '#c0b0ff'][i], { rough: 0.2, coat: 1, soft: 1, glow: 0.8 }); o.add('cap', c, 0, 0, 0, 0.34 * p, 0.4 / p, 0.34 * p); face(o, 0.1, 0.33 * p, 0.2); for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) o.add('dot', c, Math.sin(k / 6 * TAU) * 0.2 + Math.sin(t * 2 + j + k) * 0.03 * j, -0.06 - j * 0.12, Math.cos(k / 6 * TAU) * 0.2, 0.035 - j * 0.006, 0.075, 0.035 - j * 0.006); }
  function hen(o, i, t) { const p = Math.max(0, Math.sin(t * 5 + i)) * (Math.sin(t * 0.7 + i * 2) > 0 ? 1 : 0); o.push(0, 0.16, 0, p * 0.7).add('ball', food(i % 2 ? '#fff3dc' : '#d98a5a'), 0, 0.05, -0.02, 0.15, 0.14, 0.19).add('leaf', food('#c96a4a'), 0, 0.1, -0.14, 0.22, 0.24, 0.4, -0.6).add('ball', food(i % 2 ? '#fff3dc' : '#d98a5a'), 0, 0.22, 0.13, 0.085).add('cone', food('#ffb347'), 0, 0.21, 0.2, 0.03, 0.08, 0.03, Math.PI / 2).add('heart', food('#ff5c5c'), 0, 0.32, 0.12, 0.05, 0.05, 0.05); eyes(o, 0.05, 0.24, 0.19, 0.018); o.pop(); for (const q of [-1, 1]) o.add('post', food('#ffb347'), q * 0.05, 0, 0, 0.014, 0.12, 0.014); }

  /* moving things, drawn again every frame. t is seconds; everything loops */
  function life(b, scene, t) {
    const { env, L } = scene; let id = 0;
    const over = (x, y, z) => { const p = scene.bus; return p ? Math.max(0, p.y + 2.2 - y) * smooth((2.8 - Math.hypot(x - p.x, z - p.z)) / 0.9) : 0; }; /* whoever comes to the parked bus goes over its roof */
    const on = (x, y, z, yaw, s, f, ...a) => { b.object('w' + id++); b.push(x, y + over(x, y, z), z, 0, yaw, 0, s); f(b, ...a); b.pop(); };
    /* a lap round the kitchen: where, and which way it faces */
    const spot = (u, m) => { const a = u * TAU, x = Math.sin(a), z = Math.cos(a), c = q => Math.max(-1, Math.min(1, q * 1.5)); return [L.cx + c(x) * L.w / 2 + x * m, L.cz + c(z) * L.h / 2 + z * m]; };
    const lap = (u, m) => { const p = spot(u, m), q = spot(u + 0.002, m); return [p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1])]; };
    const walk = (u, m, s, f, ...a) => { const [x, z, r] = lap(u, m); on(x, L.at(x, z), z, r, s, f, ...a); };
    const fly = (u, m, y, s, f, ...a) => { const [x, z, r] = lap(u, m); on(x, y + Math.sin(t * 0.9 + m) * 0.3, z, r, s, f, ...a); };
    const blink = (n, c, y0, y1, m) => { for (let i = 0; i < n; i++) { b.object('w' + id++); const [x, z] = lap(i * 0.618 + t * 0.006 * (1 + i % 3), m + 0.8 + (i % 5) * 0.9), k = Math.max(0, Math.sin(t * 1.6 + i * 2.1)); b.add('dot', glow(c, 5), x + Math.sin(t * 0.7 + i) * 0.7, y0 + seeded(i) * (y1 - y0) + Math.sin(t + i) * 0.25, z + Math.cos(t * 0.6 + i * 2) * 0.6, 0.015 + 0.045 * k); } };
    const shooting = (every, n) => { for (let i = 0; i < n; i++) { const c = t / every + i * 0.37, u = c % 1, k = Math.floor(c) + i * 7; b.object('w' + id++, u < 0.02); if (u < 0.22) { const q = u / 0.22, x = L.cx + (seeded(k) - 0.5) * 24 + q * 10, z = -7 - seeded(k + 1) * 4, y = -2 - q * 3; b.push(x, y, z, 0, 0, -0.29).add('star', glow('#fff0b0', 5), 0, 0, 0, 0.16, 0.16, 0.16, 0, t * 6); for (let j = 1; j < 9; j++) b.add('dot', glow(j % 2 ? '#ffd35c' : '#ff9dd0', 3), -j * 0.24, 0, 0, 0.1 * (1 - j / 9)); b.pop(); } } };
    if (env === 'forest') {
      fly(t * 0.02, 3, -0.6, 1.1, bird, '#6fa8e8', t); fly(t * 0.02 - 0.018, 3.5, -0.9, 1, bird, '#ff9f7a', t + 1); fly(0.5 + t * 0.017, 5, -2, 1.2, bird, '#ffd35c', t + 2);
      for (let i = 0; i < 3; i++) walk(i / 3 + t * 0.012, 2.6 + i * 1.5, 1.1, hopper, ['#c9a27c', '#e8d8c4', '#a88468'][i], t + i, true);
      for (let i = 0; i < 4; i++) fly(i / 4 + t * 0.012, 1.2 + i * 0.5, -1.4 - i * 0.5, 1.2, moth, ['#ffd35c', '#9fd0ff', '#ffb0ca', '#ffffff'][i], t + i);
      { const x = -1.9, z = 2.4; on(x, -0.55, z, 0.6 + Math.sin(t * 0.5) * 0.5, 1.15, owl, t); }
      blink(18, '#d8f07a', -2.6, -0.4, 1);
    } else if (env === 'farm') {
      b.object('w' + id++); b.push(-4.2, L.at(-4.2, -5.6) + 2.7, -4.62, 0, 0, t * 0.6); for (let i = 0; i < 4; i++) b.push(0, 0, 0, 0, 0, i * Math.PI / 2).add(box(0.42, 1.7, 0.04, 0.015), paint('#f6e6c8', { rough: 0.9, layer: 'cloth' }), 0.14, 1.05, 0).add(box(0.07, 2, 0.07, 0.02), bark('#7d5a44'), -0.05, 0.95, 0).pop(); b.add('ball', enamel('#b8543f'), 0, 0, 0.05, 0.14).pop();
      for (let i = 0; i < 3; i++) fly(t * 0.024 + i * 0.02, 4 + i * 0.4, 1.4 + i * 0.3, 1.1, bird, '#4a4468', t * 0.8 + i);
      for (let i = 0; i < 4; i++) walk(i / 4, 1.9 + i * 0.5, 1, hen, i, t);
      for (let i = 0; i < 2; i++) walk(0.4 + i * 0.5 + t * 0.008, 3 + i, 1, hopper, ['#b89070', '#e8dccc'][i], t + i, true);
      blink(10, '#ffd35c', -0.4, 1, 1.4);
    } else if (env === 'pond') {
      for (let i = 0; i < 4; i++) { const [x, z, r] = lap(t * 0.008 - i * (i ? 0.017 : 0) - (i ? 0.006 : 0), 1.7); on(x, -0.4, z, r, 1, duck, i ? '#ffe27a' : '#fff8ea', i ? 0.62 : 1.05, t + i); }
      for (let i = 0; i < 3; i++) { const u = (t * 0.16 + i / 3) % 1, k = Math.floor(t * 0.16 + i / 3) + i * 5, [x, z] = lap(seeded(k), 1.8), q = Math.min(1, u / 0.17); b.object('w' + id++, u < 0.02); if (q < 1 && !over(x, -9, z)) { b.push(x + (q - 0.5) * 1.3, -0.5 + Math.sin(q * Math.PI) * 1.1, z, 0, 0, Math.cos(q * Math.PI) * 1).call(raw.fish).pop(); for (let j = 0; j < 5; j++) b.add('dot', paint('#e8fbff', { rough: 0.1, coat: 1 }), x - 0.6 + (seeded(j) - 0.5) * 0.4, -0.4 + Math.sin(Math.min(1, q * 1.6) * Math.PI) * (0.25 + seeded(j + 3) * 0.3), z + (seeded(j + 6) - 0.5) * 0.4, 0.045); } }
      for (let i = 0; i < 3; i++) { const [x, z] = lap(0.13 + i * 0.29, 1.3 + i * 0.2), u = (t * 0.35 + i * 0.4) % 1; b.object('w' + id++); b.add('disc', paint('#5fbc7c', { rough: 0.5, coat: 0.6, layer: 'foliage', scale: 0.5 }), x, -0.37, z, 0.45, 0.04, 0.42); on(x, -0.33, z, i * 2 + Math.floor(t * 0.35 + i * 0.4) + Math.min(1, u / 0.14), 1.1, frog, u < 0.14 ? Math.sin(u / 0.14 * Math.PI) * 0.6 : 0); }
      for (let i = 0; i < 4; i++) fly(i / 4 + t * 0.02, 1 + i * 0.7, 0.5, 1, o => { o.add('pill', glow('#5cd8e8', 0.8), 0, 0, -0.08, 0.035, 0.16, 0.035, Math.PI / 2); wings(o, 0.02, 0.05, 0.24, Math.sin(t * 40) * 0.25, paint('#dff6ff', { rough: 0.2, coat: 1, soft: 1 }), 0.45); wings(o, 0.02, -0.04, 0.2, -Math.sin(t * 40) * 0.25, paint('#dff6ff', { rough: 0.2, coat: 1, soft: 1 }), 0.45); });
    } else if (env === 'toys') {
      const ex = L.w / 2 + 2.05, ez = L.h / 2 + 1.75; for (let i = 0; i < 5; i++) { const a = t * 0.16 - i * 0.092, x = L.cx + Math.sin(a) * ex * 1.14, z = L.cz + Math.cos(a) * ez * 1.14; on(x, -1.36, z, Math.atan2(Math.cos(a) * ex, -Math.sin(a) * ez), 1, wagon, i, t); }
      for (let i = 0; i < 2; i++) fly(t * 0.035 + i * 0.5, 3.2 + i, 1, 1.2, glider, i, t);
      { const x = -2.9, z = L.h * 0.25; on(x, -1.5, z, t * 9, 1.2, o => o.push(0, 0, 0, 0.12).add('cone', enamel('#2fc4b8'), 0, 0.5, 0, 0.42, 0.5, 0.42, Math.PI).add('disc', enamel('#ffd35c'), 0, 0.5, 0, 0.43, 0.1, 0.43).add('post', enamel('#ff7a6e'), 0, 0.6, 0, 0.05, 0.25, 0.05).add('star', enamel('#fff8ea'), 0.2, 0.61, 0, 0.12, 0.12, 0.05, -Math.PI / 2).pop()); }
      for (let i = 0; i < 2; i++) walk(0.3 + i * 0.45 + t * 0.01, 1.05 + i * 0.1, 0.9, mouse, i, t);
    } else if (env === 'clouds') {
      { const u = (t * 0.018) % 1; b.object('w' + id++, u < 0.004); b.push(L.cx - 19 + u * 38, -3.3 + Math.sin(t * 0.5) * 0.4, -3.6 + Math.sin(u * 5), Math.sin(t * 0.5) * 0.06, Math.PI / 2, 0, 1.25); whale(b, t); b.pop(); }
      { const u = (t * 0.013 + 0.5) % 1; b.object('w' + id++, u < 0.004); b.push(L.cx + 19 - u * 38, -5.6 + Math.sin(t * 0.6) * 0.3, L.h * 0.52, 0, -Math.PI / 2, 0, 0.75); whale(b, t + 2); b.pop(); }
      on(-5.4, -0.4, -3.6, 0, 1.2, balloon, '#ff7a6e', t); on(L.w + 5.6, -1.2, 0.5, 0, 1.15, balloon, '#7db8ff', t + 2); on(L.cx + 1, -3.6, -7.5, 0, 1.3, balloon, '#ffd35c', t + 4);
      for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2), a = t * 0.02 * TAU, x = L.cx + Math.sin(a) * 9.5, z = L.cz + Math.cos(a) * 6.5, r = Math.atan2(Math.cos(a) * 9.5, -Math.sin(a) * 6.5); on(x - Math.sin(r) * k * 0.6 + Math.cos(r) * s * k * 0.5, -0.9, z - Math.cos(r) * k * 0.6 - Math.sin(r) * s * k * 0.5, r, 1.15, bird, '#ffffff', t * 0.6 + k, false); }
    } else if (env === 'mushrooms') {
      for (let i = 0; i < 4; i++) walk(i / 4 + t * 0.003, 1.2 + i * 0.6, 1.1, snail, ['#ff9dd0', '#7cf0dc', '#ffb35c', '#b58cff'][i], t + i);
      for (let i = 0; i < 7; i++) fly(i / 7 + t * 0.01 * (1 + i % 3 * 0.35), 1 + i * 0.5, -0.2 + (i % 3) * 0.3, 1.25, moth, ['#7cf0dc', '#ff9dd0', '#b0c0ff'][i % 3], t + i, true);
      for (let i = 0; i < 3; i++) { const [x, z] = lap(0.2 + i * 0.31, 3 + i); on(x, L.at(x, z) + 1.5 + Math.sin(t * 0.8 + i) * 0.35, z, t * 0.2 + i, 0.9, jelly, i, t); }
      blink(14, '#8ff0d8', -1, 0.8, 0.9);
    } else if (env === 'snow') {
      for (let i = 0; i < 6; i++) { const slide = i % 3 === 2; walk(i * 0.03 + (i > 2 ? 0.45 : 0) + t * 0.012, 1.3 + (i % 2) * 0.25, 1.05, penguin, t + i, slide); }
      for (let i = 0; i < 3; i++) walk(0.2 + i / 3 + t * 0.011, 3 + i * 0.8, 1.05, hopper, '#f4f8ff', t * 1.1 + i, true);
      for (let i = 0; i < 2; i++) fly(i / 2 + t * 0.02, 4.5, 0.9, 1.05, bird, ['#ff8a7a', '#8fc1ff'][i], t + i);
    } else if (env === 'rooftops') {
      { const u = (t * 0.03) % 2, q = u < 1 ? u : 2 - u; on(-0.78, 0.0, 0.8 + q * (L.h - 1.8), u < 1 ? 0 : Math.PI, 1.05, cat, '#4a4468', t); } on(L.w + 0.78, 0.0, L.h * 0.3, -0.9 + Math.sin(t * 0.4) * 0.5, 1.05, cat, '#f0a860', t, true);
      for (let i = 0; i < 12; i++) { const u = (t * 0.03 * (1 + i % 3 * 0.2) + seeded(i)) % 1, s = i % 2 ? 1 : -1, x = L.cx + (Math.floor(i / 2) - 2.5) * 4.6 + 0.2 + s * 0.35, z = L.cz + (u - 0.5) * 44 * s; b.object('w' + id++, u < 0.01); b.push(x, -10.85, z, 0, s > 0 ? 0 : Math.PI).add(box(0.42, 0.3, 0.85, 0.1), enamel(TRAIN[i % 4])); for (const e of [-1, 1]) b.add('dot', glow('#fff0c0', 5), e * 0.14, 0, 0.44, 0.07).add('dot', glow('#ff4a3a', 3), e * 0.14, 0, -0.44, 0.06); b.pop(); }
      for (let i = 0; i < 6; i++) { const u = (t * 0.02 + i / 6) % 1, [x, z] = lap(i * 0.17 + 0.6, 2 + (i % 3) * 1.6); b.object('w' + id++, u < 0.01); b.push(x + Math.sin(t * 0.4 + i) * 0.4, -7 + u * 11, z, 0, t * 0.2, 0, Math.min(1, u * 8, (1 - u) * 8)).add('sack', paint('#ffb06a', { rough: 0.8, soft: 1, glow: 1.2, layer: 'cloth' }), 0, 0, 0, 0.2, 0.36, 0.2).add('dot', glow('#ffd35c', 4), 0, 0, 0, 0.07).pop(); }
      shooting(7, 3); fly(t * 0.02, 5, 0.4, 1, bird, '#8f86c8', t);
    }
  }
  function titleLife(b, t) {
    b.object('t0'); const u = (t * 0.02) % 1; b.push(-17 + u * 34, 4.6 + Math.sin(t * 0.5) * 0.3, -11, Math.sin(t * 0.5) * 0.05, 1.45, 0, 1.15); whale(b, t); b.pop();
    for (let i = 0; i < 4; i++) { b.object('t' + (i + 1)); const a = t * 0.5 + i * 1.7; b.push(Math.sin(a) * (2 + i) + (i % 2 ? 2 : -2), 0.9 + Math.sin(t * 1.3 + i) * 0.25, Math.cos(a * 1.3) * 1.2 + 0.3, 0, a + 1.6, 0, 1.2); moth(b, ['#ffd35c', '#9fd0ff', '#ffb0ca', '#ffffff'][i], t + i); b.pop(); }
    for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i * 0.7) % 30; b.object('t' + (i + 6), u < 0.05); b.push(15 - u, 5 + i * 0.35 + Math.sin(t + i) * 0.1, -6 - i * 0.4, 0, -Math.PI / 2, 0, 1.2); bird(b, '#ffe9f2', t * 0.7 + i); b.pop(); }
  }
  root.MSC.Scenery = { build, life, title, titleLife, land, look, PLACES, tree, fir, rock, house, floating, stone, noise, fbm, rgb, FLAKES, bird, moth, hopper, duck, cat, penguin, snail, frog, whale, balloon, hen, jelly, mouse, owl, glider, wagon };
})(typeof window !== 'undefined' ? window : globalThis);
