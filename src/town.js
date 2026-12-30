/* Midnight Snack Club - the town on the roofs: houses made like things to eat and drink. Drawn on the map and round the last
   kitchen. Each stands on y 0 with its middle at the origin and looks towards +z. (`cup` and `dollop` are shapes of critters.js) */
(function (root) {
  'use strict';
  const M = root.MSC.Models, { paint, glow, enamel, metal, box, mix, seeded, shape, coarse } = M, TAU = Math.PI * 2, PI = Math.PI;
  const icing = c => paint(c, { rough: 0.35, coat: 0.8, soft: 0.6 }), wood = c => paint(c, { rough: 0.9, layer: 'wood', scale: 0.8 }), plaster = c => paint(c, { rough: 0.85, layer: 'skin', scale: 0.9, soft: 0.2 }), tile = c => paint(c, { rough: 0.7, coat: 0.2, layer: 'shingle', scale: 0.9 });
  const CREAM = icing('#fff4e2'), WARM = glow('#ffc062', 2.2), COOL = glow('#a8dcff', 1.8), DOOR = wood('#8a5a48'), LEAF = paint('#6fae72', { rough: 0.9, layer: 'foliage', scale: 0.55, soft: 0.55 }), SWEET = ['#ff6f91', '#ffd35c', '#5cd0c0', '#8f9bff', '#ff9f5a'].map(c => paint(c, { rough: 0.3, coat: 0.9, soft: 0.6 })), PETAL = ['#ff9dbb', '#ffe08a', '#c8b4ff'].map(c => paint(c, { rough: 0.7, soft: 0.8 }));
  /* a round pot with a belly, a roof like half a ball, and one side of a pitched roof that curls up at its edge */
  shape('belly', () => M.lathe([[0, 0], [0.7, 0], [0.86, 0.06], [1, 0.3], [1, 0.56], [0.84, 0.86], [0.66, 0.98], [0, 1]], { seg: 32 }));
  shape('hood', () => M.lathe([[0, 0], [1, 0], [1.03, 0.05], [0.97, 0.12], [0.8, 0.55], [0.5, 0.86], [0, 1]], { seg: 32 }));
  shape('spout', () => M.tube(M.spline([[0, 0, 0], [0.3, 0.12, 0], [0.45, 0.45, 0], [0.7, 0.72, 0]], coarse(5)), t => 0.2 - t * 0.09, coarse(12)));

  /* Light shapes for what there is a lot of. `solid`: flat faces round a middle, each given by its corners */
  const solid = blocks => { const pos = [], nor = [], idx = []; for (const { c, faces } of blocks) for (const f of faces) { const [p, q, r] = f, u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n), out = n.reduce((t, v, i) => t + v * (p[i] - c[i]), 0) > 0 ? 1 : -1, o = pos.length / 3; n = n.map(v => v / l * out); for (const v of f) { pos.push(...v); nor.push(...n); } for (let i = 2; i < f.length; i++) idx.push(o, ...(out > 0 ? [o + i - 1, o + i] : [o + i, o + i - 1])); } return M.finish(pos, idx, nor); };
  const slab = (x, y, z, w, h, d) => { const at = (a, b, c) => [x + a * w / 2, y + b * h / 2, z + c * d / 2], faces = []; for (const s of [-1, 1]) faces.push([at(s, -1, -1), at(s, 1, -1), at(s, 1, 1), at(s, -1, 1)], [at(-1, s, -1), at(1, s, -1), at(1, s, 1), at(-1, s, 1)], [at(-1, -1, s), at(1, -1, s), at(1, 1, s), at(-1, 1, s)]); return { c: [x, y, z], faces }; };
  /* a window for a hole of 1 by 1: its frame with a cross and a sill, and the glass */
  shape('frame', () => solid([slab(0, 0.57, 0.01, 1.28, 0.14, 0.09), slab(0, -0.57, 0.01, 1.28, 0.14, 0.09), slab(0.57, 0, 0.01, 0.14, 1, 0.09), slab(-0.57, 0, 0.01, 0.14, 1, 0.09), slab(0, 0, 0.03, 0.09, 1, 0.04), slab(0, 0.05, 0.03, 1, 0.08, 0.04), slab(0, -0.67, 0.05, 1.5, 0.12, 0.15)])); shape('glass', () => solid([slab(0, 0, 0, 1, 1, 0.07)]));
  /* what is below a pitched roof */
  shape('attic', () => { const v = (x, y, z) => [x / 2, y, z / 2]; return solid([{ c: [0, 0.3, 0], faces: [[v(-1, 0, 1), v(1, 0, 1), v(0, 1, 1)], [v(-1, 0, -1), v(1, 0, -1), v(0, 1, -1)], [v(-1, 0, -1), v(-1, 0, 1), v(0, 1, 1), v(0, 1, -1)], [v(1, 0, -1), v(1, 0, 1), v(0, 1, 1), v(0, 1, -1)], [v(-1, 0, -1), v(1, 0, -1), v(1, 0, 1), v(-1, 0, 1)]] }]); });
  /* a run of icing from x -0.5 to 0.5 with five drops of different lengths */
  shape('icicles', () => { const n = 20, seg = coarse(6); return M.finish(...M.grid(n + 3, seg, (i, j) => { const u = Math.max(0, Math.min(n, i - 1)), q = u % 4 / 4, k = Math.sin(q * PI), l = 0.45 + k * [0.95, 0.5, 1.15, 0.65, 0.85][Math.min(4, u >> 2)], a = j / seg * TAU, r = i < 1 || i > n + 1 ? 0 : 1, c = Math.cos(a); return [u / n - 0.5, r * c * (c > 0 ? 0.55 : l), r * Math.sin(a) * (0.5 + 0.3 * k)]; }, true)); });
  /* four petals of a parasol; the other four lie between them */
  shape('petals', () => { const C = [0, 0.32, 0], R = [0.2, 0.04, 0, 0.04, 0.2], P = [[0.45, 0.26], [0.8, 0.13], [1, 0]], pos = [], nor = [], idx = [];
    for (let k = 0; k < 4; k++) for (const s of [1, -1]) { const o = pos.length / 3, low = s > 0 ? 0 : -0.025; pos.push(C[0], C[1] + low, C[2]); nor.push(0, s, 0); for (const [r, y] of P) for (let c = 0; c < 5; c++) { const a = k * PI / 2 + (c - 2) * PI / 16 * 1.04, w = r * (1 - R[c] * (r > 0.5 ? 1 : 0)), l = Math.hypot(0.5, 1); pos.push(Math.sin(a) * w, y + low, Math.cos(a) * w); nor.push(Math.sin(a) * 0.5 / l * s, s / l, Math.cos(a) * 0.5 / l * s); }
      const tri = (a, b, c) => idx.push(o + a, ...(s > 0 ? [o + b, o + c] : [o + c, o + b])); for (let c = 0; c < 4; c++) { tri(0, 1 + c, 2 + c); for (const q of [1, 6]) { tri(q + c, q + 5 + c, q + 6 + c); tri(q + c, q + 6 + c, q + 1 + c); } } }
    return M.finish(pos, idx, nor); });
  /* a bit of cord one unit long, and a small bulb */
  shape('cord', () => M.finish(...M.grid(2, 4, (i, j) => [Math.sin(j / 4 * TAU), i, Math.cos(j / 4 * TAU)], true))); shape('bulb', () => M.finish(...M.grid(5, 7, (i, j) => [Math.sin(i / 4 * PI) * Math.sin(j / 7 * TAU), -Math.cos(i / 4 * PI), Math.sin(i / 4 * PI) * Math.cos(j / 7 * TAU)], true)));

  /* a window with a frame, a cross and a sill; now and then flowers on it */
  function pane(b, x, y, z, w, h, n, ry = 0) {
    b.push(x, y, z, 0, ry).add('frame', CREAM, 0, 0, 0, w, h, 1).add('glass', n % 4 === 3 ? COOL : WARM, 0, 0, 0, w, h, 1);
    if (n % 3 === 0) { b.add('bush' + (n / 3 | 0) % 3, LEAF, 0, -h / 2, 0.09, w * 0.6, 0.07, 0.07); for (const q of [-1, 0, 1]) b.add('bloom', PETAL[(q + 1 + n) % 3], q * w * 0.36, -h / 2 + 0.06, 0.12, 0.065); } b.pop();
  }
  const round = (b, x, y, z, r, ry, n) => b.push(x, y, z, 0, ry).add('disc', CREAM, 0, 0, -0.03, r + 0.06, 0.06, r + 0.06, PI / 2).add('disc', n % 4 === 3 ? COOL : WARM, 0, 0, -0.01, r, 0.06, r, PI / 2).add(box(0.03, r * 1.9, 0.02, 0.008), CREAM, 0, 0, 0.055).add(box(r * 1.9, 0.03, 0.02, 0.008), CREAM, 0, 0, 0.055).pop();
  const door = (b, x, z, h, c = DOOR) => b.add(box(h * 0.68, h + 0.08, 0.06, 0.03), CREAM, x, h / 2, z).add(box(h * 0.54, h, 0.07, 0.03), c, x, h / 2, z + 0.02).add('dot', glow('#ffe08a', 3), x + h * 0.17, h * 0.48, z + 0.06, 0.03).add('disc', WARM, x, h * 0.74, z + 0.03, 0.08, 0.04, 0.08, PI / 2).add(box(h * 0.9, 0.09, 0.3, 0.03), paint('#cdbfe0', { rough: 0.9, layer: 'stone' }), x, 0.03, z + 0.14);
  /* a striped awning: w wide, reaching d to the front */
  function awning(b, x, y, z, w, d, c) { const n = Math.max(4, Math.round(w / 0.24)); for (let i = 0; i < n; i++) { const m = i % 2 ? CREAM : c, u = x + ((i + 0.5) / n - 0.5) * w; b.add(box(1, 0.05, 1, 0.015), m, u, y, z + d / 2, w / n, 1, d + 0.06, 0.5).add('disc', m, u, y - d * 0.27, z + d * 0.93, w / n / 2, 0.05, 0.09, PI / 2); } }
  /* icing along an edge, in drops that hang down */
  function drip(b, x0, y0, z0, x1, y1, z1, s, m = CREAM) { const X = x1 - x0, Y = y1 - y0, Z = z1 - z0, L = Math.hypot(X, Y, Z), n = Math.max(1, Math.round(L / (s * 7.5))), flat = Math.hypot(X, Z); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; b.push(x0 + X * k, y0 + Y * k, z0 + Z * k, 0, -Math.atan2(Z, X)).push(0, 0, 0, 0, 0, Math.atan2(Y, flat)).add('icicles', m, 0, 0, 0, L / n, s, s).pop().pop(); } }
  const sprinkles = (b, n, f, s) => { for (let i = 0; i < n; i++) { const [x, y, z] = f(i); b.add('sprinkle', SWEET[i % 5], x, y, z, s * 0.8, s * 1.7, s * 0.8, 1.2 + i, i * 2.1); } };
  const cherry = (b, x, y, z, s) => b.add('ball', SWEET[0], x, y, z, s).add('dot', CREAM, x + s * 0.35, y + s * 0.55, z + s * 0.62, s * 0.2).add('post', paint('#5a9a50', { rough: 0.8 }), x, y + s * 0.8, z, s * 0.1, s * 1.1, s * 0.1, -0.3, 0, 0.35);

  /* ---------- roofs. Their underside is at y 0, w by d is the house below ---------- */
  const ROOF = {
    /* pitched, icing along the eaves, sweets on the ridge, a small window in it and a chimney */
    gable(b, w, d, n, big) { /* big: a house on the map; in a kitchen nobody sees the back */
      const c = ['#e8708a', '#4fa8a8', '#a884d8', '#f09a5a'][n % 4], t = tile(c), run = w / 2 + 0.17, rise = Math.min(big ? 1.15 : 0.95, w * 0.42), len = Math.hypot(run, rise), a = Math.atan2(rise, run), wall = plaster(mix(c, '#fff0dc', 0.72));
      for (const s of [-1, 1]) { b.add(box(1, 0.1, 1, 0.03), t, s * run / 2, rise / 2, 0, len + 0.06, 1, d + 0.34, 0, 0, -s * a); drip(b, s * (run + 0.02), 0.0, -d / 2 - 0.12, s * (run + 0.02), 0.0, d / 2 + 0.12, 0.085); for (const z of big ? [-1, 1] : [1]) drip(b, 0, rise + 0.02, z * (d / 2 + 0.17), s * run, 0.02, z * (d / 2 + 0.17), 0.08); }
      b.add('attic', wall, 0, 0, 0, w, rise * 0.98, d - 0.02);
      const k = Math.round(d / 0.36); for (let i = 0; i <= k; i++) b.add('dot', SWEET[(i + n) % 5], 0, rise + 0.08, (i / k - 0.5) * d, 0.09, 0.1, 0.09);
      const s = n % 2 ? -1 : 1; b.push(s * run * 0.48, rise * 0.52, d * 0.12, 0, s * PI / 2).add(box(0.46, 0.42, 0.62, 0.03), wall, 0, 0.12, 0.05); round(b, 0, 0.14, 0.37, 0.12, 0, n); for (const q of [-1, 1]) b.add(box(0.36, 0.06, 0.74, 0.02), t, q * 0.14, 0.38, 0.06, 1, 1, 1, 0, 0, -q * 0.62); b.pop();
      b.push(-s * run * 0.42, rise * 0.5, -d * 0.2); for (let i = 0; i < 4; i++) b.add('post', i % 2 ? CREAM : SWEET[0], 0, i * 0.17, 0, 0.13, 0.175, 0.13); b.add('disc', CREAM, 0, 0.68, 0, 0.18, 0.07, 0.18).pop();
    },
    /* cream from a piping bag, with sprinkles and a cherry */
    cream(b, w, d, n) { const r = Math.min(w, d) * 0.62, m = icing(['#ffb3cc', '#fff0dc', '#bfe8dc', '#d8c6ff'][n % 4]); b.add('dollop', m, 0, -0.04, 0, r, r * 0.95, r).add('dollop', m, 0, r * 0.3, 0, r * 0.72, r * 0.85, r * 0.72, 0, 0.5); sprinkles(b, 14, i => { const a = i * 2.4, k = 0.35 + (i % 5) * 0.14; return [Math.sin(a) * r * k, r * (1.02 - k * 0.98) + 0.06, Math.cos(a) * r * k]; }, 0.035); cherry(b, 0, r * 1.14, 0, r * 0.2); },
    /* a flat roof with a little garden, a parasol and lights */
    garden(b, w, d, n) {
      b.add(box(1, 0.14, 1, 0.03), paint('#d8c8e8', { rough: 0.9, layer: 'stone' }), 0, 0.05, 0, w + 0.18, 1, d + 0.18).add(box(1, 0.04, 1, 0.01), paint('#c99a6c', { rough: 0.85, layer: 'planks', scale: 0.8 }), 0, 0.13, 0, w - 0.1, 1, d - 0.1); for (const q of [-1, 1]) b.add(box(1, 0.16, 0.08, 0.02), CREAM, 0, 0.18, q * d / 2, w + 0.1, 1, 1).add(box(0.08, 0.16, 1, 0.02), CREAM, q * w / 2, 0.18, 0, 1, 1, d + 0.1);
      for (let i = 0; i < 5; i++) b.add('bush' + i % 3, LEAF, (i / 4 - 0.5) * (w - 0.4), 0.3, -d * 0.36, 0.2, 0.17, 0.17).add('bloom', PETAL[i % 3], (i / 4 - 0.5) * (w - 0.4), 0.47, -d * 0.34, 0.1);
      b.push(w * 0.16, 0.14, d * 0.1, 0, n, 0, Math.min(1, w * 0.42)); parasol(b, n); b.pop();
    },
    /* a ring of dough on its edge, big as a sign */
    donut(b, w, d, n) { ROOF.flat(b, w, d); const r = Math.min(0.62, w * 0.3), c = icing(['#ff8fb4', '#8a5a44', '#bfa2f0'][n % 3]); b.push(0, 0.1 + r * 1.36, 0, PI / 2 - 0.14, 0, 0, r).add('donut', paint('#e2a458', { rough: 0.7, layer: 'skin', soft: 0.4 })).push(0, 0.1, 0, 0, 0, 0, 1.0, 1.02, 1.0).add('donut', c).pop(); sprinkles(b, 16, i => { const a = i / 16 * TAU, k = 1 + (i % 3 - 1) * 0.2; return [Math.sin(a) * k, 0.57 - Math.abs(k - 1) * 0.25, Math.cos(a) * k]; }, 0.05); b.pop(); },
    flat(b, w, d) { b.add(box(1, 0.16, 1, 0.03), CREAM, 0, 0.05, 0, w + 0.18, 1, d + 0.18).add(box(1, 0.05, 1, 0.01), tile('#c78aa8'), 0, 0.13, 0, w, 1, d); },
    /* the folded top of a milk carton */
    carton(b, w, d, n) { const m = enamel(n % 2 ? '#7db8ff' : '#ff9dbb'), rise = 0.62, len = Math.hypot(d / 2, rise), a = Math.atan2(rise, d / 2); for (const s of [-1, 1]) b.add(box(1, 0.07, 1, 0.02), m, 0, rise / 2, s * d / 4, w, 1, len + 0.03, s * a); b.add('attic', CREAM, 0, 0, 0, d, rise * 0.98, w - 0.05, 0, PI / 2); b.add(box(1, 0.3, 0.1, 0.03), CREAM, 0, rise + 0.1, 0, w, 1, 1); b.add('disc', SWEET[1], w * 0.2, rise * 0.55, d * 0.25, 0.15, 0.12, 0.15, a); },
    /* a cup of tea for a water tank */
    teacup(b, w, d, n) { ROOF.flat(b, w, d); const m = enamel(['#5cc4bd', '#ff9dbb', '#ffd98a'][n % 3]); b.push(0, 0.16, 0, 0, n).add('disc', CREAM, 0, 0, 0, 0.62, 0.07, 0.62).add('bowl', m, 0, 0.06, 0, 0.52, 0.72, 0.52).add('disc', paint('#a8623a', { rough: 0.15, coat: 1, soft: 0.4 }), 0, 0.44, 0, 0.44, 0.04, 0.44).add('handle', m, 0.52, 0.34, 0, 0.17, 0.17, 0.13).pop(); }
  };
  function parasol(b, n) { const c = SWEET[n % 5]; b.add('post', wood('#a87a50'), 0, 0, 0, 0.035, 1.15, 0.035).add('disc', wood('#d9a877'), 0, 0.42, 0, 0.36, 0.05, 0.36); b.add('petals', c, 0, 0.94, 0, 0.68, 0.78, 0.68).add('petals', CREAM, 0, 0.94, 0, 0.68, 0.78, 0.68, 0, PI / 4); b.add('dot', CREAM, 0, 1.2, 0, 0.06); for (const [x, z] of [[0.1, 0.12], [-0.14, 0.02]]) b.add('post', CREAM, x, 0.47, z, 0.05, 0.09, 0.05).add('disc', paint('#8a5a34', { rough: 0.2, coat: 1 }), x, 0.545, z, 0.042, 0.02, 0.042); for (const q of [-1, 1]) b.add('post', c, q * 0.52, 0, 0.1, 0.13, 0.26, 0.13); }

  /* ---------- whole houses for the map, about 2 wide, 1.7 deep. s: size ---------- */
  const HOUSE = {
    /* gingerbread */
    ginger(b, n) {
      const w = 2, h = 1.45, d = 1.6; b.add(box(w, h, d, 0.05), paint('#c98650', { rough: 0.8, layer: 'skin', scale: 1.2, soft: 0.3 }), 0, h / 2, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('bean', CREAM, x * w / 2, h / 2, z * d / 2, 0.13, h * 0.52, 0.13); drip(b, -w / 2, h * 0.52, d / 2 + 0.02, w / 2, h * 0.52, d / 2 + 0.02, 0.05);
      door(b, 0, d / 2, 0.72); pane(b, -0.65, 0.98, d / 2, 0.36, 0.36, n * 3); pane(b, 0.65, 0.98, d / 2, 0.36, 0.36, n * 3); for (const q of [-1, 1]) { pane(b, q * w / 2, 0.85, 0, 0.36, 0.4, n + 1, q * PI / 2); b.add('heart', SWEET[0], q * 0.65, 0.38, d / 2 + 0.03, 0.13, 0.13, 0.08); }
      b.push(0, h, 0); ROOF.gable(b, w, d, n, true); b.pop(); for (let i = 0; i < 4; i++) for (const q of [-1, 1]) b.add('dot', SWEET[(i + n) % 5], q * (0.34 + i * 0.24), 0.07, d / 2 + 0.3, 0.09, 0.08, 0.09);
    },
    /* a teapot; steam comes out of its spout */
    teapot(b, n) {
      const c = ['#5cc4bd', '#ff9dbb'][n % 2], m = enamel(c); b.add('belly', m, 0, 0, 0, 1.02, 1.55, 0.95).add('ring', CREAM, 0, 1.43, 0, 0.72, 0.6, 0.67).add('hood', enamel(mix(c, '#ffffff', 0.25)), 0, 1.48, 0, 0.72, 0.52, 0.67).add('ball', SWEET[1], 0, 2.1, 0, 0.15).add('spout', m, 0.82, 0.55, 0.1, 0.95, 1.05, 0.95).add('handle', m, -0.95, 0.85, 0, 0.42, 0.44, 0.34, 0, 0, PI);
      door(b, 0, 0.83, 0.68); for (const a of [-0.72, 0.72]) round(b, Math.sin(a) * 1.0, 0.92, Math.cos(a) * 0.94, 0.17, a, n); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; b.add('dot', CREAM, Math.sin(a) * 0.98, 1.17 + (i % 2) * 0.07, Math.cos(a) * 0.91, 0.07); } awning(b, 0, 0.88, 0.8, 0.7, 0.28, SWEET[0]);
    },
    /* a cupcake with a door in its paper cup */
    cupcake(b, n) { b.add('cup', paint(['#ff8fae', '#8f9bff'][n % 2], { rough: 0.7, soft: 0.4 }), 0, 0, 0, 0.98, 1.4, 0.98); b.add('ring', CREAM, 0, 1.33, 0, 0.94, 0.8, 0.94).push(0, 1.36, 0); ROOF.cream(b, 1.85, 1.85, n); b.pop(); door(b, 0, 0.75, 0.7); for (const a of [-0.8, 0.8]) round(b, Math.sin(a) * 0.86, 0.84, Math.cos(a) * 0.86, 0.17, a, n + 1); },
    /* the doughnut shop */
    bakery(b, n) { const w = 2.1, h = 1.15, d = 1.6; b.add(box(w, h, d, 0.06), plaster('#ffd9c4'), 0, h / 2, 0).add(box(w + 0.06, 0.22, d + 0.06, 0.03), wood('#a8765a'), 0, 0.11, 0); b.add(box(1.0, 0.5, 0.06, 0.02), CREAM, -0.4, 0.62, d / 2).add(box(0.9, 0.42, 0.06, 0.02), WARM, -0.4, 0.62, d / 2 + 0.02); for (let i = 0; i < 4; i++) b.add('donut', SWEET[i], -0.74 + i * 0.23, 0.48, d / 2 + 0.1, 0.075); door(b, 0.6, d / 2, 0.7); awning(b, 0, 1.0, d / 2, w, 0.5, SWEET[0]); for (const q of [-1, 1]) pane(b, q * w / 2, 0.65, -0.1, 0.45, 0.4, n + 2, q * PI / 2); b.push(0, h, 0); ROOF.donut(b, w, d, n); b.pop(); }
  };
  const STYLES = ['ginger', 'teapot', 'cupcake', 'bakery'];
  /* the star house of the last level: a round tower with an open dome and a telescope that looks at a comet */
  function tower(b) {
    const w = plaster('#ffe6d0'), dome = enamel('#6f7fe0'); b.add('post', w, 0, 0, 0, 1.05, 2.3, 1.05).add('ring', CREAM, 0, 2.26, 0, 1.06, 1, 1.06).add('ring', wood('#a8765a'), 0, 0.06, 0, 1.05, 1, 1.05).add('hood', dome, 0, 2.3, 0, 1.02, 1.0, 1.02); drip(b, -1, 2.24, 0.2, -0.5, 2.24, 0.92, 0.09); drip(b, 0.5, 2.24, 0.92, 1, 2.24, 0.2, 0.09);
    door(b, 0, 1.03, 0.8); for (const [a, y] of [[-0.75, 1.45], [0.75, 1.45], [0, 1.75]]) round(b, Math.sin(a) * 1.05, y, Math.cos(a) * 1.05, 0.18, a, y * 10 | 0); for (let i = 0; i < 9; i++) b.add('star', glow('#ffe08a', 1.6), Math.sin(i * 2.4) * 0.8, 2.5 + (i % 4) * 0.17, Math.cos(i * 2.4) * 0.8, 0.07, 0.07, 0.04, -0.5, i * 2.4);
    b.push(0.15, 2.85, 0.35, 0.75, 0.35).add('post', CREAM, 0, 0, 0, 0.2, 0.75, 0.2).add('post', SWEET[1], 0, 0.62, 0, 0.25, 0.22, 0.25).add('disc', COOL, 0, 0.83, 0, 0.2, 0.03, 0.2).pop();
  }
  /* ---------- small things. The bus goes through them ---------- */
  const THING = {
    /* a noodle cart */
    cart(b) {
      const w = wood('#c98a58'); b.add(box(1.3, 0.55, 0.7, 0.05), w, 0, 0.55, 0).add(box(1.45, 0.07, 0.85, 0.02), wood('#e8c090'), 0, 0.85, 0); for (const x of [-0.6, 0.6]) b.add('post', w, x, 0.85, -0.3, 0.04, 0.85, 0.04).add('post', w, x, 0.85, 0.3, 0.04, 0.85, 0.04); b.push(0, 1.72, 0); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add(box(0.27, 0.05, 0.62, 0.02), i % 2 ? CREAM : SWEET[0], (i - 2.5) * 0.265, 0.07, s * 0.27, 1, 1, 1, s * 0.4); b.pop();
      for (let i = 0; i < 3; i++) b.add('bowl', enamel(['#5cc4bd', '#ff9dbb', '#ffd35c'][i]), (i - 1) * 0.42, 0.88, 0.12, 0.17, 0.17, 0.17).add('ball', paint('#ffe9a8', { rough: 0.5, soft: 0.6 }), (i - 1) * 0.42, 0.97, 0.12, 0.13, 0.06, 0.13); for (const x of [-0.45, 0.45]) b.add('ball', glow('#ff8a5a', 2.2), x, 1.45, 0.52, 0.13, 0.17, 0.13); for (const q of [-1, 1]) b.add('disc', wood('#8a5a48'), q * 0.68, 0.27, 0, 0.27, 0.08, 0.27, 0, 0, PI / 2);
    },
    parasol(b, n) { b.push(0, 0, 0, 0, n, 0, 1.25); parasol(b, n); b.pop(); },
    /* the posts of a washing line; what hangs on it is in `hang` */
    laundry(b) { for (const q of [-1, 1]) b.add('post', wood('#a87a50'), q * 1.15, 0, 0, 0.05, 1.45, 0.05).add(box(0.08, 0.08, 0.5, 0.02), wood('#a87a50'), q * 1.15, 1.38, 0); b.add('post', CREAM, 1.15, 1.4, 0, 0.012, 2.3, 0.012, 0, 0, PI / 2); b.add('post', wood('#d9a877'), 0.3, 0, 0.5, 0.22, 0.2, 0.22); }
  };
  /* washing that sways: aprons, socks, a towel */
  function hang(b, t, n = 0) { [[-0.82, 0.34, 0.46], [-0.4, 0.2, 0.34], [-0.12, 0.2, 0.34], [0.34, 0.44, 0.5], [0.85, 0.3, 0.4]].forEach(([x, w, h], i) => { const a = Math.sin(t * 1.9 + i * 0.9 + n) * 0.22 + 0.1; b.push(x, 1.39, 0, a).add(box(1, 1, 0.035, 0.012), i % 2 ? CREAM : SWEET[(i + n) % 5], 0, -h * 0.28, 0, w, h * 0.56, 1).push(0, -h * 0.54, 0, Math.sin(t * 1.9 + i * 0.9 + n - 0.8) * 0.28).add(box(1, 1, 0.035, 0.012), i % 2 ? CREAM : SWEET[(i + n) % 5], 0, -h * 0.24, 0, w * 1.04, h * 0.5, 1).pop().pop(); }); }
  /* steam or smoke from x, y, z */
  const SMOKE = paint('#fff6fb', { rough: 1, soft: 1 });
  function steam(b, x, y, z, t, s = 1) { for (let k = 0; k < 4; k++) { const u = (t * 0.32 + k / 4) % 1, r = Math.sin(Math.min(1, u * 1.15) * PI) * 0.17 * s; b.add('dot', SMOKE, x + Math.sin(u * 5 + k) * 0.08 * s + u * 0.22 * s, y + u * 1.05 * s, z, r, r * 0.9, r); } }
  /* where the steam of a house comes out */
  const VENT = { ginger: n => [(n % 2 ? 1 : -1) * 0.49, 2.65, -0.32], teapot: () => [1.5, 1.35, 0.1] };
  /* fairy lights from A to B */
  function lights(b, A, B, sag = 0.5) { const L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(4, Math.round(L / 0.5)), at = k => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - Math.sin(k * PI) * sag, A[2] + (B[2] - A[2]) * k], cord = metal('#5a4a78'); for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), h = Math.hypot(q[0] - p[0], q[2] - p[2]); b.add('cord', cord, ...p, 0.014, l, 0.014, Math.atan2(h, q[1] - p[1]), Math.atan2(q[0] - p[0], q[2] - p[2])); if (i) b.add('bulb', glow(['#ff8a6a', '#ffd35c', '#7cf0dc', '#ff9dd0'][i % 4], 2.4), p[0], p[1] - 0.09, p[2], 0.085, 0.1, 0.085); } }

  /* ---------- a block of the city round the last kitchen, its base at x, y, z; the roof starts h above that ---------- */
  function block(b, x, y, z, w, h, d, n) {
    const c = ['#c9708c', '#7f74c8', '#d99a78', '#6a8fc0', '#b87ab0'][n % 5], brick = n % 3, wall = brick ? paint(c, { rough: 0.9, layer: 'brick', scale: 0.75, seed: n % 5 }) : plaster(c);
    b.push(x, y, z).add(box(1, 1, 1, 0.012), wall, 0, h / 2, 0, w, h, d).add(box(1, 0.12, 1, 0.03), CREAM, 0, h - 0.5, 0, w + 0.08, 1, d + 0.08);
    const cols = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i < cols; i++) for (let k = 0; k < Math.min(5, Math.floor((h - 0.6) / 1.05)); k++) if (seeded(n * 7 + i * 3 + k * 11) > 0.3) { const u = (i - (cols - 1) / 2) * w / cols, v = h - 1.0 - k * 1.05; if (k < 2) pane(b, u, v, d / 2, 0.34, 0.44, n + i + k * 2); else b.add('glass', seeded(n + i + k) > 0.7 ? COOL : WARM, u, v, d / 2, 0.34, 0.44, 0.7); }
    b.push(0, h, 0); const kind = ['gable', 'garden', 'cream', 'gable', 'teacup', 'donut', 'gable', 'carton'][Math.floor(seeded(n * 1.37 + 2) * 8)]; if (kind === 'cream') { ROOF.flat(b, w, d); b.push(0, 0.12, 0, 0, 0, 0, 0.72); ROOF.cream(b, w, d, n); b.pop(); } else ROOF[kind](b, w, d, n); b.pop().pop(); return kind;
  }
  root.MSC.Town = { HOUSE, STYLES, ROOF, THING, VENT, tower, parasol, hang, steam, lights, block };
})(typeof window !== 'undefined' ? window : globalThis);
