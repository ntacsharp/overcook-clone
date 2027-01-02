/* Bakery Rush - what the night map looks like: a board on a table, nine lands that match the kitchens in them
   (same ground, plants, weather and animals), a landmark for each kitchen, and the bus. No GL here. */
(function (root) {
  'use strict';
  const M = root.MSC.Models, Town = root.MSC.Town, V = root.MSC.Scenery, D = root.MSC.Drive, { paint, glow, enamel, food, metal, matte, box, face, toadstool, puff, raw, seeded } = M, { tree, fir, rock, floating, stone, noise, fbm, PLACES, FLAKES, rgb } = V, TAU = Math.PI * 2, { w: BW, h: BH } = D.BOARD;
  const round = (n, r, f) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };
  const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  /* ---------- the ground: a grid of tiles, one unit each, and one painted picture for its colours ---------- */
  const TILES = 12, patch = (i0, j0) => {
    const pos = [], nor = [], idx = [], w = TILES + 1, h = (i, j) => D.GRID[Math.max(0, Math.min(BH * 2, j)) * (BW * 2 + 1) + Math.max(0, Math.min(BW * 2, i))];
    for (let j = 0; j <= TILES; j++) for (let i = 0; i <= TILES; i++) {
      const u = i0 * TILES + i, v = j0 * TILES + j, a = h(u - 1, v) - h(u + 1, v), b = h(u, v - 1) - h(u, v + 1), l = Math.hypot(a, 2, b); pos.push(u - BW, h(u, v), v - BH); nor.push(a / l, 2 / l, b / l);
      if (i < TILES && j < TILES) { const q = j * w + i; if (Math.max(h(u, v), h(u + 1, v), h(u, v + 1), h(u + 1, v + 1)) > D.SEA - 0.05) idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } /* nothing that lies under the sea */
    }
    return M.finish(pos, idx, nor);
  };
  const LAYER = { cloth: 5, stone: 6, moss: 7, soil: 11, snow: 14 }, FINE = 6; /* dots per unit */
  /* the colour of each land; mostly the kitchen's own ground, brighter where it would be too dark to read as a map */
  const GROUND = { forest: ['#64a552', '#8fa04a', 'moss'], farm: ['#a8743f', '#b9963f', 'soil'], pond: ['#4a9a6c', '#6fae5c', 'moss'], toys: ['#b48be0', '#f0a8c8', 'cloth'], clouds: ['#c3b4f0', '#f3c6e0', 'snow'], mushrooms: ['#357a86', '#5f58a0', 'moss'], snow: ['#e4eefc', '#bcd2f2', 'snow'], rooftops: ['#9a8cc4', '#7f74b0', 'stone'], lava: ['#6d5058', '#8a5450', 'stone'] };
  /* the rooftops are a patchwork of roofs and terraces, each with a pale rim: colour, second colour, texture */
  const ROOFS = [['#e79aa6', '#d98494', 12], ['#6fb6b4', '#5aa3a6', 12], ['#a99ad6', '#9688c6', 6], ['#f0d9bb', '#e6c9a4', 6], ['#8fa6e0', '#7e95d2', 12], ['#d9a878', '#cc9868', 1]].map(([a, b, l]) => [a, b].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))).concat(l));
  const roofAt = (x, z) => { const j = Math.floor(z / 3.1), v = z / 3.1 - j, w = 3.4 + (seeded(j * 7 + 2) - 0.5), u0 = (x + (j & 1) * 1.7 + seeded(j) * 2) / w, i = Math.floor(u0), u = u0 - i; return [ROOFS[(((i * 2 + j * 3 + Math.floor(seeded(i * 5 + j * 11) * 2)) % 6) + 6) % 6], Math.min(u * w, (1 - u) * w, v * 3.1, (1 - v) * 3.1)]; };
  /* rocks out at sea */
  const ROCKS = []; for (let i = 0; i < 200 && ROCKS.length < 14; i++) { const x = (seeded(i * 3.1 + 5) * 2 - 1) * (BW - 2), z = (seeded(i * 4.7 + 9) * 2 - 1) * (BH - 2); if (D.coast(x, z) < -1.6 && D.nearest(x, z).d > 3) ROCKS.push({ x, z, r: 0.35 + seeded(i) * 0.45, i }); }
  function tint() {
    const w = BW * 2 * FINE, h = BH * 2 * FINE, data = new Uint8Array(w * h * 4), hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), col = Object.fromEntries(Object.entries(GROUND).map(([k, [a, b, l]]) => [k, [hex(a), hex(b), LAYER[l]]]));
    const mixed = (land, x, z, out) => {
      const [a, b] = col[land], n = noise(x * 0.33 + 7, z * 0.33); let k = smooth((n - 0.42) / 0.2), s = 1;
      if (land === 'farm') s = 0.86 + 0.2 * smooth(Math.sin(x * 4.2 + Math.sin(z * 0.3) * 1.5) + 0.5); /* ploughed */
      else if (land === 'toys') k = (Math.floor(x / 2) + Math.floor(z / 2)) & 1; /* a play mat */
      else if (land === 'rooftops') { const [[p, q], e] = roofAt(x, z); for (let c = 0; c < 3; c++) out[c] = e < 0.09 ? 0.45 * p[c] : e < 0.32 ? [250, 236, 224][c] : p[c] + (q[c] - p[c]) * k; return; }
      else if (land === 'clouds') k = smooth(0.5 + 0.8 * Math.sin(x * 0.7 + Math.sin(z * 0.8) * 1.6)); /* swirls */
      for (let q = 0; q < 3; q++) out[q] = (a[q] + (b[q] - a[q]) * k) * s;
      if (land === 'lava') { const v = Math.abs(noise(x * 0.55 + 3, z * 0.55 + 9) + 0.5 * noise(x * 1.3, z * 1.3 + 2) - 0.75), e = smooth((0.05 - v) / 0.035), w = 0.5 * smooth((0.13 - v) / 0.1); for (let q = 0; q < 3; q++) out[q] += ([255, 128, 40][q] - out[q]) * Math.max(e, w * 0.6); } /* glowing cracks */
    }, A = [0, 0, 0], B = [0, 0, 0], SAND = hex('#ecd3a0'), PALE = hex('#f2ecf6'), ASH = hex('#7d6670'), far = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / FINE - BW, z = (j + 0.5) / FINE - BH, r = D.region(x, z), la = D.SITES[r.a].land, o = (j * w + i) * 4; mixed(la, x, z, A); let e = 0;
      if (r.k < 1) { mixed(D.SITES[r.b].land, x, z, B); e = 0.5 - 0.5 * r.k; }
      const n = 0.93 + 0.14 * noise(x * 1.7, z * 1.7 + 4), c = D.coast(x, z), shore = c + 0.35 * (noise(x * 0.9 + 3, z * 0.9) - 0.5); let layer = col[la][2]; if (la === 'rooftops') { const [p, e] = roofAt(x, z); layer = e < 0.32 ? 6 : p[2]; } for (let q = 0; q < 3; q++) A[q] = (A[q] + (B[q] - A[q]) * e) * n;
      /* the beach, darker where it is wet, and on under the water. How far the shore is goes into a picture of its own */
      if (shore < 0.95) { const k = smooth((0.95 - shore) / 0.5), sand = la === 'snow' || la === 'clouds' ? PALE : la === 'lava' ? ASH : SAND; for (let q = 0; q < 3; q++) A[q] += (sand[q] * n - A[q]) * k; if (k > 0.5) layer = LAYER.soil; const damp = 1 - 0.3 * smooth((0.72 - c) / 0.25); for (let q = 0; q < 3; q++) A[q] *= damp; }
      if (c < 0.12) layer = LAYER.soil;
      for (let q = 0; q < 3; q++) data[o + q] = Math.min(255, A[q]); data[o + 3] = layer * 8; let near = c; for (const s of ROCKS) near = Math.max(near, (s.r + 0.1 - Math.hypot(s.x - x, s.z - z)) * 0.9); far[j * w + i] = Math.max(0, Math.min(255, (near + 6) / 8 * 255));
    }
    /* soft dark spots under what stands there, wet sand round the water, a worn edge along the road */
    const spot = (x, z, r, dark, c) => { for (let j = Math.max(0, Math.floor((z - r + BH) * FINE)); j < Math.min(h, (z + r + BH) * FINE); j++) for (let i = Math.max(0, Math.floor((x - r + BW) * FINE)); i < Math.min(w, (x + r + BW) * FINE); i++) { const d = Math.hypot((i + 0.5) / FINE - BW - x, (j + 0.5) / FINE - BH - z) / r; if (d < 1) { const k = dark * smooth((1 - d) * 1.8), o = (j * w + i) * 4; for (let q = 0; q < 3; q++) data[o + q] += ((c ? c[q] : 0) - data[o + q]) * k; } } };
    const sand = hex('#d8c08a'); for (const p of D.POOLS) spot(p.x, p.z, p.r + 1.3, 0.8, p.land === 'mushrooms' ? hex('#3a5f90') : p.land === 'lava' ? hex('#e0622a') : sand);
    for (let i = 0; i < D.ROAD.length; i += 2) spot(D.ROAD[i].x, D.ROAD[i].z, (D.BRIDGE[i] ? D.DECK : D.WIDE) + 0.9, D.BRIDGE[i] ? 0.3 : 0.16);
    for (const p of D.PROPS) spot(p.x, p.z, p.r + 0.9, 0.42); for (const p of D.MARKS) spot(p.x, p.z, 3.4, 0.34);
    return { data, shore: far, w, h, at: [-BW, -BH, 1 / (BW * 2), 1 / (BH * 2)] };
  }
  /* a strip of road between two of its points */
  const CHUNK = 20, ribbon = (from, to, half, y) => {
    const pos = [], nor = [], idx = [];
    for (let i = from; i <= to; i++) { const p = D.ROAD[i], q = (i - from) * 2; for (const s of [-1, 1]) { pos.push(p.x - p.dz * s * half, y, p.z + p.dx * s * half); nor.push(0, 1, 0); } if (i < to) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    return M.finish(pos, idx, nor);
  };
  const sea = () => { const pos = [], nor = [], idx = [], nx = 18, nz = 15; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos.push((i / nx * 2 - 1) * BW, D.SEA, (j / nz * 2 - 1) * BH); nor.push(0, 1, 0); if (i < nx && j < nz) { const q = j * (nx + 1) + i, w = nx + 1; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } } return M.finish(pos, idx, nor); };

  const off = (x, z, r) => D.nearest(x, z).d > D.WIDE + r && D.STOPS.every(s => Math.hypot(s.x - x, s.z - z) > D.PAD + 0.15 + r && Math.hypot(s.cx - x, s.cz - z) > D.STALL + r) && [...D.POOLS, ...D.MARKS].every(p => Math.hypot(p.x - x, p.z - z) > p.r + r);
  function plants(b, add) {
    const mats = {}, tall = { forest: 0.5, farm: 0.42, pond: 0.46, clouds: 0.3, mushrooms: 0.42, snow: 0.3 }, share = { forest: 0.62, farm: 0.3, pond: 0.6, clouds: 0.25, mushrooms: 0.55, snow: 0.16 };
    for (const l in tall) mats[l] = PLACES[l].grass[1].map(c => [0, 1, 2].map(s => paint(c, { rough: 0.75, soft: 0.9, kind: 'grass', seed: s * 0.3 })));
    for (let i = 0; i < 5200; i++) {
      const x = (seeded(i * 1.31 + 7) * 2 - 1) * (BW - 0.5), z = (seeded(i * 2.17 + 3) * 2 - 1) * (BH - 0.5), l = D.landAt(x, z); if (!tall[l] || noise(x * 0.4 + 9, z * 0.4) < 0.86 - share[l] || !off(x, z, 0.45)) continue;
      const s = tall[l] * (0.7 + seeded(i) * 0.6); b.add('tuft', mats[l][i % 3][i % 9 % 3], x, D.ground(x, z) - 0.02, z, s * 1.3, s, s * 1.3, 0, seeded(i + 5) * TAU);
    }
    const petals = { forest: ['#ffd3e6', '#fff0a0', '#c8b4ff'], farm: ['#ffb35c', '#fff0a0', '#ff8a6a'], pond: ['#ffd3e6', '#b8d8ff', '#fff0a0'], mushrooms: ['#7cf0dc', '#ff9dd0', '#b0c0ff'], clouds: ['#ffffff', '#ffb7cf', '#fff0a0'] };
    for (let i = 0; i < 620; i++) { const x = (seeded(i * 1.9 + 70) * 2 - 1) * (BW - 1), z = (seeded(i * 2.9 + 31) * 2 - 1) * (BH - 1), l = D.landAt(x, z); if (!petals[l] || !off(x, z, 0.5)) continue; const m = paint(petals[l][i % 3], { rough: 0.7, soft: 0.8, glow: l === 'mushrooms' ? 0.9 : 0.05 }); add({ x, y: D.ground(x, z), z, w: 0.17, h: 0, soft: true }, b => b.add('bloom', m, 0, 0.12, 0, 0.17, 0.17, 0.17, 0.2, i)); }
  }
  const snowy = paint('#f2f7ff', { rough: 0.95, layer: 'snow', soft: 0.6 }), TOY = ['#ff7a6e', '#ffd35c', '#2fc4b8', '#a58be0', '#7db8ff'], star = enamel('#fff8ea');
  const GREEN = { forest: ['#4f9e54', '#6fb24e', '#3f8a5e', '#93b04a'], farm: ['#d98a3c', '#c9603a', '#d8b04a'], pond: ['#5aa869', '#7fbf6a', '#3f8f78'], clouds: ['#f0a0be', '#f7c0d8', '#b79af0'] };
  const whiteFir = (b, s, i) => { fir(b, 0, 0, 0, s, '#4f8f88', i); for (let k = 0; k < 4; k++) b.add('cone', snowy, 0, (0.62 + k * 0.48) * s, 0, (0.66 - k * 0.14) * s, 0.7 * s, (0.66 - k * 0.14) * s, 0, k); };
  /* the houses are all different: each takes the next style */
  const styleOf = p => Town.STYLES[D.PROPS.filter(q => q.kind === 'house').indexOf(p) % Town.STYLES.length];
  /* everything a land can hold. Each is drawn at the origin, standing on y 0; p.s is its size */
  const THING = {
    peak: (b, p) => { const c = paint('#8a90b4', { rough: 0.95, layer: 'stone', scale: 0.7 }); for (const [x, z, w, h, k] of [[0, 0, 1.5, 3.4, 0], [1, 0.35, 0.95, 2.1, 1], [-1.05, 0.2, 0.85, 1.7, 2]]) b.add('peak', c, x * p.s, -0.1, z * p.s, w * p.s, h * p.s, w * p.s, 0, p.i + k).add('peak', snowy, x * p.s, (h * 0.52 - 0.1) * p.s, z * p.s, w * 0.56 * p.s, h * 0.52 * p.s, w * 0.56 * p.s, 0, p.i + k); },
    tree: (b, p) => tree(b, 0, 0, 0, p.s, GREEN[p.land][p.i % GREEN[p.land].length], p.i), fir: (b, p) => p.land === 'snow' ? whiteFir(b, p.s, p.i) : fir(b, 0, 0, 0, p.s, '#3f8a68', p.i),
    rock: (b, p) => { rock(b, 0, 0, 0, p.s, { snow: '#8791aa', mushrooms: '#6f6c90', pond: '#86908c', lava: '#6e545c' }[p.land] || '#8d857c', p.i); if (p.land === 'snow') b.add('rock' + p.i % 3, snowy, 0, p.s * 0.42, 0, p.s * 0.86, p.s * 0.34, p.s * 0.74, 0, p.i * 1.9); },
    owl: b => { b.add('trunk', paint('#80604a', { rough: 0.95, layer: 'bark' }), 0, -0.1, 0, 0.4, 1.3, 0.4).add('disc', paint('#d9b487', { rough: 0.9, layer: 'wood' }), 0, 1.16, 0, 0.27, 0.05, 0.27); },
    pumpkin: (b, p) => { b.push(0, -0.05, 0, 0, p.i, 0, p.s * 1.15).call(raw.pumpkin).pop(); b.push(p.s * 0.45, -0.03, p.s * 0.2, 0, p.i + 2, 0, p.s * 0.6).call(raw.pumpkin).pop(); },
    hay: (b, p) => { b.add('post', paint('#e0b85c', { rough: 1, layer: 'cloth', scale: 0.8 }), -0.6 * p.s, 0.55 * p.s, 0, 0.6 * p.s, 1.2 * p.s, 0.6 * p.s, 0, 0.4, -Math.PI / 2); },
    corn: b => { const maize = paint('#8fa845', { rough: 0.85, soft: 0.6, layer: 'cloth' }), cob = food('#f2c14a'); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { b.push((r - 1.5) * 0.8, 0, (k - 1.5) * 0.75, 0, r + k, 0, 1.15 + seeded(r * 4 + k) * 0.3).add('post', maize, 0, 0, 0, 0.04, 1.1, 0.04); for (let q = 0; q < 4; q++) b.add('leaf', maize, 0, 0.2 + q * 0.2, 0, 0.2, 0.62, 0.5, 0.85, q * 2.2); b.add('pill', cob, 0.08, 0.75, 0, 0.12, 0.16, 0.12, 0, 0, -0.3).pop(); } },
    windmill: b => b.add('trunk', paint('#ecd4ae', { rough: 0.9, layer: 'brick', scale: 0.8 }), 0, -0.1, 0, 0.95, 3.1, 0.95).add('cone', paint('#c85a42', { rough: 0.8, layer: 'shingle' }), 0, 2.9, 0, 0.85, 1.1, 0.85).add(box(0.34, 0.46, 0.06, 0.02), glow('#ffc062', 2.2), 0, 1.4, 0.8),
    reeds: (b, p) => { for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.36 * Math.sqrt(k / 7), h = (1 + seeded(k + p.i) * 0.5) * p.s; b.add('post', paint('#6f9a4c', { rough: 0.8 }), Math.sin(a) * r, 0, Math.cos(a) * r, 0.03, h, 0.03, 0.05 * (k % 3 - 1), 0, 0.06 * (k % 2 - 0.5)).add('pill', paint('#8a5532', { rough: 0.95, layer: 'cloth' }), Math.sin(a) * r, h, Math.cos(a) * r, 0.09, 0.2, 0.09); } },
    block: (b, p) => { for (let k = 0; k < 1 + p.i % 2; k++) b.push(0, k * p.s * 0.95, 0, 0, p.i + k * 0.6, 0, p.s * (0.95 - k * 0.2)).add(box(1, 1, 1, 0.1), enamel(TOY[(p.i + k) % 5]), 0, 0.5, 0).add('star', star, 0, 0.5, 0.5, 0.28, 0.28, 0.08).add('star', star, 0, 1, 0, 0.28, 0.28, 0.08, -Math.PI / 2).pop(); },
    rings: (b, p) => { for (let k = 0; k < 4; k++) b.add('ring', enamel(TOY[(p.i + k) % 5]), 0, 0.14 + k * 0.22, 0, p.s * (0.75 - k * 0.14), p.s * 1.6, p.s * (0.75 - k * 0.14)); b.add('ball', enamel(TOY[p.i % 5]), 0, 1.05, 0, 0.17); },
    ball: (b, p) => b.add('round:ball', enamel(TOY[p.i % 5]), 0, p.s * 0.6, 0, p.s * 0.6).add('star', star, 0, p.s * 1.1, p.s * 0.28, p.s * 0.32, p.s * 0.32, p.s * 0.08, -1),
    crayon: (b, p) => b.push(0, 0.13, 0, 0, p.i, 0, p.s).add('post', enamel(TOY[p.i % 5]), -0.8, 0, 0, 0.15, 1.4, 0.15, 0, 0, -Math.PI / 2).add('cone', matte(TOY[p.i % 5]), 0.6, 0, 0, 0.15, 0.34, 0.15, 0, 0, -Math.PI / 2).pop(),
    train: b => { for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; b.push(Math.sin(a) * 1.7, 0.03, Math.cos(a) * 1.7, 0, a + Math.PI / 2).add(box(0.62, 0.06, 0.13, 0.02), paint('#a87a55', { rough: 0.8, layer: 'wood' })); for (const q of [-1, 1]) b.add(box(0.05, 0.07, 0.44, 0.01), metal('#d8d4e8'), q * 0.2, 0.05, 0); b.pop(); } b.push(0, 0, 0, 0, 0.5).add(box(0.8, 0.8, 0.8, 0.08), enamel('#ffd35c'), 0, 0.4, 0).add('cone', enamel('#ff7a6e'), 0, 0.8, 0, 0.62, 0.6, 0.62, 0, Math.PI / 4).pop(); },
    puff: (b, p) => { const c = paint(p.i % 2 ? '#ffffff' : '#f3e6ff', { rough: 1, soft: 1, kind: 'cloud' }); puff(b, 0, p.s * 0.4, 0, p.s, c, p.i); },
    balloon: b => b.add('post', paint('#7a5a44', { rough: 0.9, layer: 'bark' }), 0, 0, 0, 0.09, 0.6, 0.09).add('ball', matte('#ffffff'), 0, 0.05, 0, 0.5, 0.2, 0.5),
    toadstool: (b, p) => toadstool(b, 0, -0.05, 0, p.s, ['#a873d6', '#ff7a9c', '#5cc4d8', '#ffb35c'][p.i % 4], true),
    crystal: (b, p) => { const gem = paint(['#7cf0dc', '#b58cff', '#ff9dd0'][p.i % 3], { rough: 0.12, coat: 1, soft: 1, glow: 0.8 }); for (let k = 0; k < 5; k++) b.add('flake', gem, Math.sin(k * 1.9) * 0.28, 0.3, Math.cos(k * 1.9) * 0.24, 0.17, (0.5 + seeded(k + p.i) * 0.4) * p.s, 0.17, Math.cos(k * 1.9) * 0.35, k, -Math.sin(k * 1.9) * 0.35); },
    igloo: b => { const ice = paint('#dbe9fb', { rough: 0.7, coat: 0.4, layer: 'brick', scale: 0.9, soft: 0.6 }); b.push(0, -0.08, 0, 0, 0.3).add('round:ball', ice, 0, 0, 0, 1.4, 1.25, 1.4).add('post', ice, 0, 0.14, 1, 0.52, 0.75, 0.52, Math.PI / 2).add('disc', glow('#ffb35c', 1.8), 0, 0.14, 1.72, 0.38, 0.05, 0.38, Math.PI / 2).pop(); },
    snowman: b => { b.add('ball', snowy, 0, 0.36, 0, 0.46).add('ball', snowy, 0, 1, 0, 0.32).add('scarf', paint('#ff7a6e', { rough: 0.95, layer: 'cloth', scale: 2 }), 0, 0.76, 0, 0.26, 0.3, 0.26).add('cone', food('#ff9f45'), 0, 1, 0.3, 0.05, 0.26, 0.05, Math.PI / 2).add('post', enamel('#4a3a6a'), 0, 1.24, 0, 0.21, 0.26, 0.21).add('disc', enamel('#4a3a6a'), 0, 1.22, 0, 0.32, 0.03, 0.32); for (const q of [-1, 1]) b.add('dot', M.INK, q * 0.1, 1.08, 0.28, 0.04); },
    house: (b, p) => { b.push(0, 0, 0, 0, p.x > 5 ? -0.18 : 0.18, 0, p.s); Town.HOUSE[styleOf(p)](b, p.i); b.pop(); },
    cart: b => Town.THING.cart(b), laundry: b => Town.THING.laundry(b), parasol: (b, p) => Town.THING.parasol(b, p.i),
    planter: (b, p) => { b.add(box(1.1, 0.4, 0.8, 0.05), paint('#b86c84', { rough: 0.85, layer: 'brick', scale: 0.9 }), 0, 0.2, 0); for (let k = 0; k < 3; k++) b.add('bush' + k, paint('#6fae72', { rough: 0.9, layer: 'foliage', scale: 0.55, soft: 0.55, seed: k }), (k - 1) * 0.32, 0.5, 0, 0.27, 0.26, 0.27).add('bloom', paint(TOY[(k + p.i) % 5], { rough: 0.7, soft: 0.8 }), (k - 1) * 0.32, 0.78, 0.08, 0.13); },
    crates: b => { const c = paint('#b58358', { rough: 0.9, layer: 'planks', scale: 0.9 }); b.add(box(0.7, 0.6, 0.7, 0.04), c, -0.2, 0.3, 0, 1, 1, 1, 0, 0.2).add(box(0.5, 0.45, 0.5, 0.04), c, -0.2, 0.83, 0, 1, 1, 1, 0, 0.7).add(box(0.5, 0.45, 0.5, 0.04), c, 0.45, 0.23, 0.15, 1, 1, 1, 0, -0.3); }
  };
  /* on the island of fire: burnt marshmallows on pretzel sticks, broken chocolate that still glows, small smoking craters */
  const CHAR = paint('#5a3f3c', { rough: 0.9, layer: 'bark' }), COCOA = paint('#4a2f34', { rough: 0.35, coat: 0.8 }), HOT = glow('#ff7a24', 1.9);
  Object.assign(THING, {
    char: (b, p) => { const s = p.s; b.add('trunk', CHAR, 0, -0.1, 0, 0.15 * s, 1.5 * s, 0.15 * s); for (const [a, h, l] of [[0.4, 0.8, 0.75], [2.6, 1.05, 0.7], [4.4, 0.65, 0.6], [1.5, 1.4, 0.45]]) { const x = Math.sin(a + p.i) * 0.55, z = Math.cos(a + p.i) * 0.55, u = Math.hypot(x, z), L = l * s; b.push(0, h * s, 0, 0, a + p.i).push(0, 0, 0, 0.75).add('post', CHAR, 0, 0, 0, 0.04 * s, L, 0.04 * s).add('pill', paint('#ffe9cf', { rough: 0.7, soft: 0.6, kind: 'toasted' }), 0, L + 0.06 * s, 0, 0.16 * s, 0.17 * s, 0.16 * s).pop().pop(); } },
    ember: (b, p) => { for (let k = 0; k < 5; k++) { const a = k * 1.9 + p.i, r = k ? 0.34 * p.s : 0, h = (k ? 0.35 : 0.75) * p.s * (0.8 + seeded(k + p.i) * 0.5); b.add('flake', k % 2 ? HOT : COCOA, Math.sin(a) * r, h * 0.35, Math.cos(a) * r, 0.2 * p.s, h, 0.2 * p.s, Math.cos(a) * 0.35, a, -Math.sin(a) * 0.35); } },
    vent: (b, p) => b.push(0, -0.08, 0, 0, p.i, 0, p.s).add('volcano', paint('#6a4a50', { rough: 0.9, layer: 'stone', scale: 0.7 }), 0, 0, 0, 0.85, 0.75, 0.85).add('lavacap', paint('#ff7a24', { kind: 'lava' }), 0, 0, 0, 0.85, 0.75, 0.85).pop()
  });
  /* ---------- a landmark for each kitchen, about five units wide, looking towards the camera ---------- */
  const lit = glow('#ffc062', 2.2), wood = c => paint(c, { rough: 0.9, layer: 'wood', scale: 0.8 });
  /* A landmark: what always stays (base: water, ice), and its pieces: where [x, z], half as wide, how high, whether the bus drives
     through (else it is solid, see CORE in drive.js), what it rustles like, how to draw it. All seen from the landmark's middle */
  const hay = paint('#d9b05c', { rough: 1, layer: 'cloth', scale: 0.8 }), blob = (x, z, yaw, s) => [x, z, 0.27 * s, 0.22 * s, true, 'pumpkin', b => b.push(x, 0, z, 0, yaw, 0, s).call(raw.pumpkin).pop()], bale = (x, z, yaw) => [x, z, 0.65, 0.6, true, 'hay', b => b.add(box(1.1, 0.6, 0.7, 0.12), hay, x, 0.3, z, 1, 1, 1, 0, yaw)];
  const TOYS = ['#ff7a6e', '#ffd35c', '#2fc4b8', '#a58be0', '#7db8ff'], shine = enamel('#fff8ea'), stool = (x, z, s, c) => [x, z, 0.45 * s, 1.1 * s, true, 'toadstool', b => toadstool(b, x, 0, z, s, c, true)], pine = (x, z, s, c, n) => [x, z, 0.7 * s, 2.6 * s, true, 'fir', b => fir(b, x, 0, z, s, c, n)];
  const MARK = {
    treehouse: { parts: [[0.2, 0.3, 1.6, 4.4, false, '', b => {
      tree(b, 0, 0, -0.5, 1.9, '#4f9e54', 1);
      b.push(0.25, 1.75, 0.75, 0, 0.12).add(box(2.1, 0.14, 1.7, 0.04), wood('#a87a50'), 0, 0, 0).add(box(1.5, 1.05, 1.1, 0.06), wood('#d9a877'), 0, 0.58, -0.1).add(box(0.36, 0.42, 0.06, 0.03), lit, -0.35, 0.62, 0.46).add(box(0.36, 0.62, 0.06, 0.03), wood('#7a4f36'), 0.35, 0.4, 0.46);
      for (const s of [-1, 1]) b.add(box(1.1, 0.1, 1.5, 0.03), paint('#c9604f', { rough: 0.8, layer: 'shingle' }), s * 0.42, 1.36, -0.1, 1, 1, 1, 0, 0, -s * 0.62); b.pop();
      for (const x of [-0.6, 1.05]) b.add('post', wood('#8a6248'), x, 0, 1.35, 0.09, 1.7, 0.09); for (let i = 0; i < 5; i++) b.add(box(0.5, 0.06, 0.08, 0.02), wood('#c99a68'), 0.3, 0.25 + i * 0.33, 1.72 - i * 0.03);
    }], [-1.7, 0.3, 0.9, 2.7, true, 'tree', b => tree(b, -1.7, 0, 0.3, 0.95, '#6fb24e', 2)]] },
    pumpkin: { parts: [[0, -0.2, 2.1, 2.2, false, '', b => b.push(0, -0.12, -0.2, 0, 0, 0, 8).call(raw.pumpkin).pop()], blob(-2, 1.2, 0.5, 2.6), blob(2.1, 1, -0.5, 3.2), bale(-1.9, -0.7, 0.4), bale(2.1, -0.7, -0.3), [0, 1.95, 0.7, 0.2, true, '', b => b.add(box(1.5, 0.14, 0.9, 0.04), wood('#a8765a'), 0, 0.12, 1.95)]] },
    pond: {
      base(b) {
        b.add('disc', paint('#1f7f8c', { rough: 0.08, coat: 1, kind: 'water' }), 0, -0.02, 0, 2.5, 0.07, 2.4);
        for (let i = 0; i < 7; i++) { const a = i * 2.2, r = 0.7 + (i % 3) * 0.55, s = 0.42 + (i % 2) * 0.2; b.add('disc', paint(i % 2 ? '#4fae72' : '#6cc487', { rough: 0.5, coat: 0.6, soft: 0.3 }), Math.sin(a) * r, 0.05, Math.cos(a) * r, s, 0.04, s); }
      },
      parts: [[0, -0.2, 1, 1.1, true, '', b => { const petal = paint('#ff9dbb', { rough: 0.5, coat: 0.4, soft: 0.7 }); for (const [k, c] of [[7, 1.15], [5, 0.75]]) for (let i = 0; i < k; i++) b.add('leaf', petal, 0, 0.1, -0.2, c, c * 1.15, 1.4, c > 1 ? 1.05 : 0.6, i / k * TAU); b.add('ball', glow('#ffd35c', 1.8), 0, 0.5, -0.2, 0.26); }],
        ...[0, 1, 2].map(n => { const m = 2.35 + n * 1.05; return [Math.sin(m) * 2.3, Math.cos(m) * 2.2, 0.8, 1.7, true, 'reeds', b => { for (let i = n * 3; i < n * 3 + 3; i++) { const a = 2 + i * 0.35, h = 1 + seeded(i) * 0.7, x = Math.sin(a) * 2.3, z = Math.cos(a) * 2.2; b.add('post', paint('#6f9a4c', { rough: 0.8 }), x, 0, z, 0.035, h + 0.4, 0.035).add('pill', paint('#8a5a3c', { rough: 0.9 }), x, h, z, 0.1, 0.3, 0.1); } }]; })]
    },
    attic: { parts: [[-0.1, 0, 1.7, 4, true, 'block', b => { for (const [x, y, z, s, r, k] of [[-1, 0, 0, 1.5, 0.2, 0], [0.75, 0, 0.1, 1.6, -0.15, 2], [-0.1, 1.55, 0, 1.45, 0.35, 3], [0.1, 3, 0, 1.05, -0.2, 1]]) b.push(x, y, z, 0, r, 0, s).add(box(1, 1, 1, 0.1), enamel(TOYS[k]), 0, 0.5, 0).add('star', shine, 0, 0.5, 0.5, 0.3, 0.3, 0.12).pop(); }],
      [1.9, 1.2, 0.55, 1.1, true, 'ball', b => b.add('ball', enamel(TOYS[4]), 1.9, 0.55, 1.2, 0.55).add('star', shine, 1.9, 0.7, 1.72, 0.22, 0.22, 0.1)], [-1.4, 1.3, 0.8, 0.4, true, 'crayon', b => b.push(-2, 0.2, 1.3, 0, 0.6, Math.PI / 2 * -1).add('post', enamel(TOYS[0]), 0, 0, 0, 0.17, 1.2, 0.17).add('cone', matte('#f0d0a8'), 0, 1.2, 0, 0.17, 0.35, 0.17).pop()]] },
    clouds: { parts: [[0, 0, 2.3, 3.2, true, 'puff', b => {
      const c = paint('#e4d8f8', { rough: 1, soft: 1, kind: 'cloud' }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; puff(b, Math.sin(a) * 1.6, 0.35 + (i % 2) * 0.25, Math.cos(a) * 1.3, 0.95, c, i); } puff(b, 0, 0.9, 0, 1.3, c, 9);
      b.push(0, 1.7, 0, 0, 0, 0, 6).call(M.pancakes).pop(); b.add('berry', food('#ff3f6a'), 0, 2.5, 0, 0.42, 0.4, 0.42).add('post', paint('#ffb7cf', { rough: 0.7, layer: 'brick' }), 0.85, 1.6, -0.9, 0.22, 1.6, 0.22);
    }]] },
    hollow: { parts: [[0, -0.4, 1.6, 3, false, '', b => toadstool(b, 0, 0, -0.4, 2.1, '#a873d6', true)], stool(-1.6, 0.6, 1.1, '#5cc4d8'), stool(1.6, 0.5, 1.3, '#ff7a9c'), stool(0.8, 1.6, 0.6, '#ffb35c'),
      ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.3, x = Math.sin(a) * 2, z = Math.cos(a) * 1.7 + 0.3; return [x, z, 0.2, 0.7, true, '', b => b.add('flake', paint(['#7cf0dc', '#b58cff', '#ff9dd0'][i % 3], { rough: 0.12, coat: 1, soft: 1, glow: 0.8 }), x, 0.25, z, 0.16, 0.5 + seeded(i) * 0.3, 0.16, 0.2, a, 0.2)]; })] },
    rink: {
      base(b) { b.add('disc', snowy, 0, -0.03, 0, 2.55, 0.09, 2.5).add('disc', paint('#a8d8f0', { rough: 0.12, coat: 1, layer: 'ice', scale: 0.5 }), 0, 0, 0.5, 1.75, 0.08, 1.35); },
      parts: [pine(-1.5, -1.1, 1.35, '#3f8078', 1), pine(1.6, -1.2, 1.1, '#4a8f88', 2), pine(0.1, -1.8, 1.6, '#3f8078', 3), [1.5, 1.1, 0.5, 1.7, true, 'snowman', b => {
        b.push(1.5, 0, 1.1, 0, -0.4, 0, 1.15).add('ball', snowy, 0, 0.36, 0, 0.44).add('ball', snowy, 0, 0.98, 0, 0.31).add('scarf', paint('#ff7a6e', { rough: 0.95, layer: 'cloth', scale: 2 }), 0, 0.74, 0, 0.25, 0.3, 0.25).add('cone', food('#ff9f45'), 0, 0.98, 0.29, 0.05, 0.24, 0.05, Math.PI / 2).add('post', enamel('#4a3a6a'), 0, 1.2, 0, 0.2, 0.26, 0.2).add('disc', enamel('#4a3a6a'), 0, 1.19, 0, 0.31, 0.03, 0.31); for (const s of [-1, 1]) b.add('dot', M.INK, s * 0.1, 1.05, 0.28, 0.035); b.pop();
      }]]
    },
    comet: { parts: [[-0.55, -0.3, 1.4, 3.7, false, '', b => { b.push(-0.55, 0, -0.3); Town.tower(b); b.pop(); }], [1.35, 0.25, 1, 2.6, false, '', b => { b.push(1.35, 0, 0.25, 0, -0.12, 0, 0.72); Town.HOUSE.bakery(b, 0); b.pop(); }]] }
  };

  /* a volcano of chocolate cake: lava for icing, whipped cream and berries round its foot */
  MARK.ember = { parts: [[0, 0, 2.2, 3.4, false, '', b => {
    b.add('volcano', paint('#6b4136', { rough: 0.9, layer: 'soil', scale: 0.5 }), 0, -0.1, 0, 2.45, 3.3, 2.45).add('crater', paint('#3a2326', { rough: 0.85, layer: 'soil', scale: 0.8 }), 0, -0.1, 0, 2.45, 3.3, 2.45).add('lavacap', paint('#ff7a24', { kind: 'lava' }), 0, -0.1, 0, 2.45, 3.3, 2.45);
    round(11, 2.35, (x, z, a, i) => i % 3 ? b.add('dollop', paint('#fff3e2', { rough: 0.4, coat: 0.5, soft: 0.6 }), x, 0.02, z, 0.3, 0.34, 0.3) : b.add('berry', food('#ff3f4a'), x, 0.52, z, 0.27, 0.3, 0.27, Math.PI, i)); }]] };

  /* half the width of what is wider above than where it stands */
  const ROUND = { char: 0.7, vent: 0.8, tree: 0.95, fir: 0.75, toadstool: 0.7, owl: 0.5, balloon: 0.6, reeds: 0.5, puff: 1, house: 1.1, laundry: 1.2 };
  /* the parts of a thing that move, drawn every frame; they turn see-through with it */
  const MOVES = {
    house(b, p, t) { const v = Town.VENT[styleOf(p)]; if (v) { b.push(0, 0, 0, 0, p.x > 5 ? -0.18 : 0.18, 0, p.s); Town.steam(b, ...v(p.i), t + p.i, 1.25); b.pop(); } },
    vent(b, p, t) { V.smoke(b, 0, 0.6 * p.s, 0, 0.5, t + p.i); },
    laundry(b, p, t) { Town.hang(b, t, p.i); }, cart(b, p, t) { Town.steam(b, 0, 1, 0.1, t, 0.8); },
    train(b, p, t) { for (let i = 0; i < 4; i++) { const a = t * 0.7 - i * 0.55; b.object('wagon' + i); b.push(Math.sin(a) * 1.7, 0.1, Math.cos(a) * 1.7, 0, a + Math.PI / 2, 0, 0.95); V.wagon(b, i, t); b.pop(); } },
    owl(b, p, t) { b.push(0, 1.2, 0, 0, 0, 0, 1.7); V.owl(b, t); b.pop(); },
    windmill(b, p, t) { b.push(0, 2.7, 1.02, 0, 0, t * 0.6); for (let i = 0; i < 4; i++) b.push(0, 0, 0, 0, 0, i * Math.PI / 2).add(box(0.42, 1.7, 0.04, 0.015), paint('#fff3dc', { rough: 0.9, layer: 'cloth' }), 0.14, 1.05, 0).add(box(0.07, 2, 0.07, 0.02), paint('#7d5a44', { rough: 0.95 }), -0.05, 0.95, 0).pop(); b.add('ball', enamel('#b8543f'), 0, 0, 0.05, 0.14).pop(); },
    balloon(b, p, t) { b.push(0, 2.9, 0, 0, 0, 0, 1.2); V.balloon(b, '#ff7a6e', t); b.pop(); }
  };
  /* everything that never moves goes in `b` */
  function build(b) {
    const land = paint('#ffffff', { rough: 0.95, layer: 'moss', scale: 0.4, kind: 'land' });
    for (let j = 0; j < BH * 2 / TILES; j++) for (let i = 0; i < BW * 2 / TILES; i++) { const n = 'route:' + i + ':' + j, m = patch(i, j); if (m.idx.length) { M.define(n, m); b.add(n, land); } }
M.define('route:sea', sea()); b.add('route:sea', paint('#2f86c4', { rough: 0.08, metal: 1, coat: 1, kind: 'water' }));
    /* the wooden tray the sea lies in, the table, and a few things left on it */
    const wood = paint('#a5704a', { rough: 0.9, layer: 'wood', scale: 0.2 }), brass = metal('#ffd58a'), table = paint('#4a3148', { rough: 0.9 });
    for (const q of [-1, 1]) b.add(box(BW * 2 + 5, 1.3, 2.5, 0.3), wood, 0, -0.55, q * (BH + 1.2)).add(box(2.5, 1.3, BH * 2, 0.3), wood, q * (BW + 1.2), -0.55, 0);
    for (const q of [-1, 1]) for (const e of [-1, 1]) b.add(box(3, 1.4, 3, 0.35), brass, q * (BW + 1.2), -0.56, e * (BH + 1.2)); b.add('disc', table, 0, -1.5, 0, 130, 0.3, 130);
    const cup = enamel('#ff8fae'), dot = enamel('#3b2747'); b.add('post', cup, -50, -1.2, 24, 3, 4.6, 3).add('disc', paint('#6b3f2c', { rough: 0.2, coat: 1 }), -50, 3.2, 24, 2.7, 0.25, 2.7).add('disc', cup, -50, -1.3, 24, 5, 0.35, 5); for (const [x, z] of [[-50.9, 23.6], [-49.2, 24.4], [-50, 25.3]]) b.add(box(1.3, 0.9, 1.3, 0.3), matte('#fff8ee'), x, 3.7, z, 1, 1, 1, 0.1, x * 3, 0.1);
    for (const [x, z, a, c] of [[48.5, 20, 0.5, '#fff8ea'], [52, 24.5, -0.3, '#ffd35c']]) { b.push(x, 0.3, z, 0, a).add(box(3, 3, 3, 0.5), enamel(c)); for (const [u, v] of [[-0.75, -0.75], [0, 0], [0.75, 0.75]]) b.add('disc', dot, u, 1.46, v, 0.3, 0.08, 0.3).add('disc', dot, u, v, 1.46, 0.3, 0.08, 0.3, Math.PI / 2); b.pop(); }
    TOY.slice(0, 4).forEach((c, i) => b.push(-47 - (i % 2) * 2.4, -1.2, -12 + i * 4, 0, i, 0, 1.5).add('cone', enamel(c), 0, 0, 0, 0.9, 2.4, 0.9).add('ball', enamel(c), 0, 2.2, 0, 0.62).pop());
    /* the road, with stepping stones like the spaces of a board game */
    const tar = paint('#6b5f90', { rough: 0.85, layer: 'stone', scale: 0.5 }), kerb = paint('#efe2f4', { rough: 0.8, layer: 'stone', scale: 0.8 });
    for (const run of D.RUNS) for (let i = run.from; i < run.to; i += CHUNK) { const e = Math.min(run.to, i + CHUNK); M.define('road:' + i, ribbon(i, e, D.WIDE, 0.05)); M.define('kerb:' + i, ribbon(i, e, D.WIDE + 0.12, 0.025)); b.add('road:' + i, tar).add('kerb:' + i, kerb); }
    for (const run of D.RUNS) for (const i of [run.from, run.to]) b.add('round:disc', tar, D.ROAD[i].x, 0, D.ROAD[i].z, D.WIDE, 0.048, D.WIDE); /* rounded ends */
    /* over water it runs on planks and posts */
    const plank = [paint('#b98a5e', { rough: 0.85, layer: 'wood', scale: 0.9 }), paint('#a67a52', { rough: 0.85, layer: 'wood', scale: 0.9 })], post = paint('#7d5a44', { rough: 0.95, layer: 'bark' });
    const planks = b => D.ROAD.forEach((p, i) => { if (!D.BRIDGE[i]) return; const run = D.RUNS[p.run]; b.push(p.x, 0, p.z, 0, Math.atan2(p.dx, p.dz)); b.add(box(D.DECK * 2 + 0.4, 0.14, 0.56, 0.04), plank[i % 2], 0, 0.02, 0); if ((i - run.from) % 4 === 0) for (const s of [-1, 1]) b.add('post', post, s * (D.DECK + 0.2), -1.3, 0, 0.13, 1.75, 0.13); b.pop(); }); planks(b);
    for (let i = 0; i < D.ROAD.length; i += 4) { const p = D.ROAD[i]; if (D.STOPS.some(s => Math.hypot(s.x - p.x, s.z - p.z) < D.PAD + 0.7)) continue; const l = D.landAt(p.x, p.z), c = { forest: '#a8d97a', farm: '#ffc070', pond: '#8fd8e0', toys: '#ffb0d0', clouds: '#ffffff', mushrooms: '#7cf0dc', snow: '#dcebff', rooftops: '#ffe08a', lava: '#ff9a4a' }[l]; b.add('coin', paint(c, { rough: 0.7, glow: 0.18 }), p.x, 0.02, p.z, 0.27, 0.05, 0.27); }
    D.MARKS.forEach(m => { if (MARK[m.id].base) { b.push(m.x, 0, m.z, 0, m.yaw); MARK[m.id].base(b); b.pop(); } });
    /* ponds */
    D.POOLS.forEach((p, n) => { const way = p.x * 2, form = p.land === 'lava' ? 3 + n % 2 : n % 3; b.add('bank' + form, paint({ lava: '#4a2e30', mushrooms: '#5a5a92' }[p.land] || '#a8946c', { rough: 0.95, layer: 'soil', scale: 0.8 }), p.x, 0, p.z, p.r, 1, p.r, 0, way); if (p.land === 'lava') { b.add('pool' + form, paint('#ff7a24', { kind: 'lava' }), p.x, 0.0, p.z, p.r, 0.1, p.r, 0, way); for (let i = 0; i < 9; i++) { const a = i * 2.4 + n, r = p.r * (1 + seeded(i + n * 9) * 0.25), q = 0.1 + seeded(i * 3 + n) * 0.13; b.add('rock' + i % 3, stone(i % 2 ? '#4a3038' : '#5a4048'), p.x + Math.sin(a) * r, 0.06, p.z + Math.cos(a) * r, q, q * 0.75, q, 0, i); } } else { b.add('pool' + form, paint({ mushrooms: '#3f8fd0' }[p.land] || '#2f9aa8', { rough: 0.08, coat: 1, kind: 'water', glow: p.land === 'mushrooms' ? 0.35 : 0 }), p.x, 0, p.z, p.r, 0.13, p.r, 0, way); if (p.land !== 'mushrooms') for (let i = 0; i < p.r * 3; i++) { const a = i * 2.4, r = p.r * (0.32 + seeded(i) * 0.3), q = 0.26 + seeded(i + 4) * 0.2; b.add('disc', paint(i % 2 ? '#4fae72' : '#6cc487', { rough: 0.5, coat: 0.6, soft: 0.3 }), p.x + Math.sin(a) * r, 0.12, p.z + Math.cos(a) * r, q, 0.035, q); if (i % 4 === 0) for (let k = 0; k < 6; k++) b.add('leaf', paint('#ff9dbb', { rough: 0.5, coat: 0.4, soft: 0.7 }), p.x + Math.sin(a) * r, 0.16, p.z + Math.cos(a) * r, 0.26, 0.3, 0.5, 0.85, k / 6 * TAU); } } });
    /* what may turn see-through is remembered: where it stands, how to draw it again, and which parts of `b` it is */
    const things = [], add = (o, f) => { const was = new Map([...b.batches].map(([k, q]) => [k, q.n])), o2 = { ...o, k: 1, draw: f }; b.push(o.x, o.y, o.z, 0, o.yaw || 0); f(b); b.pop(); o2.bits = [...b.batches].flatMap(([k, q]) => q.n > (was.get(k) || 0) ? [[k, was.get(k) || 0, q.n]] : []); things.push(o2); o2.wet = o.h ? wets(o, f) : []; };
    /* each water, and a copy of what shows in it: things with water in front of them, as far down the picture as they are tall */
    const sheets = [{ y: D.SEA, b: new M.Parts() }, ...D.POOLS.filter(p => p.land !== 'lava').map(p => ({ y: 0.13, x: p.x, z: p.z, r: p.r - 0.2, b: new M.Parts(), wild: p.r > 2 && p.land === 'pond' })), ...D.MARKS.filter(m => m.id === 'pond').map(m => ({ y: 0.05, x: m.x, z: m.z, r: 2.5, b: new M.Parts() }))];
    planks(sheets[0].b);
    const shows = (s, o) => { for (let k = 0; k <= (o.h + 0.6) * D.HIDE + 0.4; k += 0.5) if (s.r ? Math.hypot(o.x - s.x, o.z + k - s.z) < s.r + o.w : [-o.w, 0, o.w].some(q => D.coast(o.x + q, o.z + k) < 0.4)) return true; return false; };
    const wets = (o, f) => sheets.flatMap((s, i) => { if (!shows(s, o)) return []; const was = new Map([...s.b.batches].map(([k, q]) => [k, q.n])); s.b.push(o.x, o.y, o.z, 0, o.yaw || 0); f(s.b); s.b.pop(); return [[i, [...s.b.batches].flatMap(([k, q]) => q.n > (was.get(k) || 0) ? [[k, was.get(k) || 0, q.n]] : [])]]; }); /* which sheets, and which parts of them */
    D.MARKS.forEach(m => { const c = Math.cos(m.yaw), n = Math.sin(m.yaw); for (const [u, v, w, h, soft, kind, f] of MARK[m.id].parts) add({ x: m.x + u * c + v * n, y: 0, z: m.z - u * n + v * c, yaw: m.yaw, w, h, soft, kind, land: D.landAt(m.x, m.z) }, b => { b.push(-u, 0, -v); f(b); b.pop(); }); });
    for (const p of D.PROPS) add({ x: p.x, y: D.ground(p.x, p.z), z: p.z, w: Math.max(p.r, (ROUND[p.kind] || 0) * p.s), h: p.h, soft: p.soft, prop: p }, b => THING[p.kind](b, p));
    /* the strip along the shore, trees and such, never in front of a road or a stop */
    const EDGE = { forest: ['tree', 'fir', 'fir'], farm: ['tree', 'tree', 'pumpkin'], pond: ['tree', 'reeds', 'reeds'], toys: ['block', 'ball', 'rings'], clouds: ['puff', 'tree', 'puff'], mushrooms: ['toadstool', 'crystal', 'toadstool'], snow: ['fir', 'fir', 'rock'], rooftops: ['parasol', 'planter', 'planter'], lava: ['ember', 'char', 'rock'] }, HIGH = { char: 2.2, tree: 2.9, fir: 2.7, house: 2.5, toadstool: 1.7, reeds: 1.6 }, there = [];
    for (let i = 0; i < 1500 && there.length < 95; i++) {
      const x = (seeded(i + 60) * 2 - 1) * (BW - 1), z = (seeded(i + 90.3) * 2 - 1) * (BH - 1), c = D.coast(x, z); if (c < 0.75 || c > 1.7 || D.dry(x, z) > 0.1 || !off(x, z, 1.3)) continue;
      const land = D.landAt(x, z), k = EDGE[land][i % 3], s = k === 'house' ? 0.75 : k === 'pumpkin' ? 1.7 : 0.8 + seeded(i) * 0.5, h = (HIGH[k] || 0.8) * s; if (k === 'house' && c < 1.3 || there.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.5) || D.PROPS.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1)) continue;
      let hides = false; for (let q = 0.4; q < h * D.HIDE + 0.4; q += 0.5) hides = hides || D.nearest(x, z - q).d < D.WIDE + 0.2 || D.STOPS.some(p => Math.hypot(p.x - x, p.z - z + q) < D.PAD + 0.3); if (hides) continue;
      there.push([x, z]); add({ x, y: D.ground(x, z) - 0.05, z, w: (ROUND[k] || 0.7) * s, h, soft: true, kind: k, land }, b => THING[k](b, { land, i, s }));
    }
    /* something to be mirrored on the far side of each pool */
    for (const p of D.POOLS) if (p.land !== 'lava') for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i - 2.5) * 0.44 + (seeded(i + p.z) - 0.5) * 0.4, r = p.r + 0.4 + seeded(i + p.x) * 0.5, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, k = p.land === 'mushrooms' ? 'crystal' : 'reeds', s = 0.7 + seeded(i * 3 + p.x) * 0.6, h = 1.6 * s; if (D.coast(x, z) < 0.8 || D.nearest(x, z).d < D.WIDE + 0.8 || D.PROPS.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.5)) continue;
      let hides = false; for (let q = 0.4; q < h * D.HIDE + 0.4; q += 0.5) hides = hides || D.nearest(x, z - q).d < D.WIDE || D.STOPS.some(t => Math.hypot(t.x - x, t.z - z + q) < D.PAD + 0.2); if (!hides) add({ x, y: D.ground(x, z) - 0.03, z, w: 0.45, h, soft: true, kind: k, land: p.land }, b => THING[k](b, { land: p.land, i: i + 2, s }));
    }
    /* out at sea: a lighthouse on its islet, a paper boat, rocks */
    { const [x, z] = D.ISLETS[4]; for (const o of [b, sheets[0].b]) { o.push(x, D.ground(x, z) - 0.05, z); for (let k = 0; k < 4; k++) o.add('post', enamel(k % 2 ? '#ff7a6e' : '#fff8ea'), 0, k * 0.75, 0, 0.62 - k * 0.07, 0.76, 0.62 - k * 0.07); o.add('disc', enamel('#4a3a6a'), 0, 3, 0, 0.58, 0.1, 0.58).add('post', glow('#ffe08a', 3.5), 0, 3.1, 0, 0.27, 0.5, 0.27).add('cone', enamel('#4a3a6a'), 0, 3.6, 0, 0.45, 0.5, 0.45).pop(); } }
    for (const s of ROCKS) add({ x: s.x, y: D.SEA - 0.12, z: s.z, w: s.r, h: s.r, soft: true, kind: 'rock', land: 'sea' }, b => rock(b, 0, 0, 0, s.r, '#8d92a8', s.i));
    D.LAMPS.forEach(l => add({ x: l.x, y: 0, z: l.z, w: 0.2, h: 2.2, soft: true }, b => b.add('post', metal('#6d5a94'), 0, 0, 0, 0.06, 1.95, 0.06).add('disc', metal('#6d5a94'), 0, 1.93, 0, 0.2, 0.05, 0.2).add('round:ball', glow('#ffc062', 4), 0, 2.12, 0, 0.17, 0.19, 0.17)));
    /* fairy lights from house to house */
    { const m = D.MARKS.find(m => m.id === 'comet'), H = [...D.PROPS.filter(p => p.kind === 'house').map(p => [p.x, 2 * p.s + 0.1, p.z]), [m.x - 0.5, 2.7, m.z - 0.3]], done = new Set(); H.forEach((p, i) => { const near = H.map((q, j) => [Math.hypot(q[0] - p[0], q[2] - p[2]), j]).filter(q => q[1] !== i && q[0] < 13).sort((u, v) => u[0] - v[0]).slice(0, 2); for (const [l, j] of near) { const k = Math.min(i, j) + ':' + Math.max(i, j); if (!done.has(k)) { done.add(k); Town.lights(b, p, H[j], 0.25 + l * 0.02); } } }); }
    plants(b, add);
    return { things, sheets };
  }

  /* ---------- weather: each land has its kitchen's, in pieces big enough to see from up here ---------- */
  const TALL = 7, FEW = { leaf: 70, rain: 430, dust: 70, petal: 90, spore: 90, snow: 520, spark: 60, cinder: 120 }, SIZE = { leaf: 2, rain: 2.7, dust: 2.6, petal: 2.4, spore: 2.2, snow: 1.9, spark: 2.4, cinder: 2.4 };
  const skies = () => D.SITES.map((s, i) => {
    const b = new M.Parts(), p = PLACES[s.land], kind = p.weather[0], [cols, size, o] = FLAKES[kind], cx = s.x, cz = s.z, wide = 21, deep = 18, k = SIZE[kind];
    for (let n = 0; n < FEW[kind]; n++) { const q = k * (0.7 + seeded(n + 3) * 0.6); b.add('flake', paint(cols[n % cols.length], { ...o, kind: 'weather', seed: Math.floor(seeded(n) * 64) / 64 }), seeded(n * 1.7) * wide, seeded(n * 2.3 + 1) * TALL, seeded(n * 3.1 + 2) * deep, size[0] * q, size[1] * q, size[2] * q); }
    return { parts: b, ball: [cx, TALL / 2, cz, 13], air: { uWind: p.wind, uBox: [cx, TALL, TALL / 2, p.gust], uSpan: [wide, deep, kind === 'rain' ? 0 : 1.4], uRect: [0, cz, 0, cz], uGate: [cx, cz, wide / 2, deep / 2] } };
  });

  /* ---------- the animals of each land, mostly the ones that live round its kitchen ---------- */
  const DARK = Object.fromEntries(Object.entries(GROUND).map(([k, [a]]) => [k, paint(M.mix(a, '#0c0a24', 0.36), { rough: 1 })])), ROADSIDE = paint('#4c4370', { rough: 1 });
  /* x0, z0: what the camera looks at; d: how far away it is, or 0 to draw everything;
     a: how wide the picture is for its height. Only what is in the picture is
     made: the edges are those of the camera in World.board, with room for things that fly */
  function life(b, t, x0, z0, d, a = 1.8, bus = null) {
    const C = root.MSC.Critters, far = bus ? (x, z) => Math.hypot(bus[0] - x, bus[1] - z) : () => 99, turnTo = (x, z, yaw) => { const q = Math.atan2(bus[0] - x, bus[1] - z) - yaw; return Math.atan2(Math.sin(q), Math.cos(q)); };
    const seen = inView(x0, z0, d, a);
    D.SITES.forEach((site, n) => {
      if (!seen(site.x, site.z, 16)) return; let id = 0, leap = 0; const homes = D.HOMES[n], land = site.land, dark = DARK[land];
      const on = (x, y, z, yaw, s, f, ...a) => { const me = land + id++, up = leap; leap = 0; if (!seen(x, z)) return; const g = Math.max(D.SEA, D.ground(x, z)); b.object(me); const r = 0.23 * s * (1 - smooth((y - 0.5) / 1.3)) / (1 + up * 0.5); /* none under what flies: it would look like a hole */ if (r > 0.02) b.add('coin', D.nearest(x, z).d < D.WIDE + 0.2 ? ROADSIDE : dark, x, g + 0.05, z, r, 0.02, r * 0.85); b.push(x, g + y, z, 0, yaw, 0, s); f(b, ...a); b.pop(); };
      /* Walk about a home spot, one animal to each; f draws it in the pose it is in. They look at the bus when it is near, and jump
         aside, to the left or the right of it, when it comes at them. Others fly a wide circle over the land */
      const walk = (k, kind, s, f, more, h = homes[k]) => {
         if (!h || !seen(h.x, h.z, 2)) return; const w = C.wander(k + n * 5, t, C.walk(kind, s, { r: 0.85, ...more })); let x = h.x + w.x, z = h.z + w.z, y = 0; const q = far(x, z);
        if (q < 6) { w.p.face = [turnTo(x, z, w.yaw), 1 - smooth((q - 3.5) / 2.5)]; const u = Math.cos(bus[2]), v = -Math.sin(bus[2]), l = (x - bus[0]) * u + (z - bus[1]) * v, m = (x - bus[0]) * -v + (z - bus[1]) * u, c = 1 - smooth((Math.abs(m) - 1.7) / 1.3), side = Math.max(-1, Math.min(1, l / 0.4)), go = Math.max(0, 1.75 - Math.abs(l)) * c * side; x += u * go; z += v * go; y = Math.sin(Math.min(1, Math.abs(go) / 1.2) * Math.PI) * 0.5 + c * (1 - Math.abs(side)) * 2.5; /* right in front of it: up and over */ }
        leap = w.p.air; on(x, y, z, w.yaw, s, o => f(w.p));
      };
      const fly = (u, r, y, s, f, ...a) => on(site.x + Math.sin(u) * r, y + Math.sin(t * 0.9 + r) * 0.2, site.z + Math.cos(u) * r * 0.75, u + Math.PI / 2, s, f, ...a);
      D.BEACHES[n].forEach((h, i) => walk(10 + i, 'crab', 2.3, p => V.crab(b, n + i, t + n, p), { r: 0.5 }, h)); /* crabs on the sand */
      const part = k => D.PROPS.forEach((p, i) => { if (p.kind !== k || p.ghost || !seen(p.x, p.z, 2)) return; b.object(k + i); b.push(p.x, D.ground(p.x, p.z), p.z); MOVES[k](b, p, t); b.pop(); });
      if (land === 'forest') { for (let i = 0; i < 3; i++) walk(i, 'hopper', 2.3, p => V.hopper(b, ['#f2d5b4', '#fff1e2', '#e6b892'][i], t + i, p)); fly(t * 0.3, 5, 3.6, 2.4, V.bird, '#6fa8e8', t); fly(t * 0.3 - 0.25, 5.4, 3.3, 2.2, V.bird, '#ff9f7a', t + 1); part('owl'); }
      else if (land === 'farm') { for (let i = 0; i < 4; i++) walk(i, 'hen', 2.6, p => V.hen(b, i, t, p)); for (let i = 0; i < 2; i++) fly(t * 0.32 + i * 0.3, 5, 3.6, 2.3, V.bird, '#7a5ac8', t * 0.8 + i); part('windmill'); }
      else if (land === 'pond') { const w = D.POOLS.filter(p => p.land === 'pond'); if (w[0] && seen(w[0].x, w[0].z, 2)) for (let i = 0; i < 4; i++) { const a = t * 0.28 + Math.sin(t * 0.55) * 0.3 - i * 0.5 - (i ? 0.25 : 0), r = w[0].r * 0.56, x = w[0].x + Math.sin(a) * r, z = w[0].z + Math.cos(a) * r, under = bus ? 1 - smooth((Math.hypot(bus[0] - x, bus[1] - z) - 1.5) / 0.9) : 0; /* they dive when the bus comes */ b.object('duck' + i); b.push(x, 0.1 - under * 1.1, z, 0, a + Math.PI / 2, 0, 1.7); V.duck(b, ['#ff8fb4', '#9fe0d0', '#ffd95e', '#c9a2f0'][i], i ? 0.62 : 1.05, t + i, C.now(i, t, 8, 2.6, ['dabble', 'flap', 'wag'])); b.pop(); } for (let i = 0; i < 3; i++) walk(i, 'frog', 2.7, p => V.frog(b, t + i, p)); walk(3, 'crab', 2.6, p => V.crab(b, 0, t, p)); fly(t * 0.3, 4.6, 3.4, 2.2, V.bird, '#8fd0e0', t); }
      else if (land === 'toys') { part('train'); for (let i = 0; i < 3; i++) walk(i, 'mouse', 2.6, p => V.mouse(b, i, t, p)); for (let i = 0; i < 2; i++) fly(t * 0.4 + i * Math.PI, 4.6, 3.2, 2.6, V.glider, i, t); }
      else if (land === 'clouds') { fly(t * 0.16, 5, 4.6, 0.95, o => V.whale(o, t, C.whaleNow(1, t))); part('balloon'); on(site.x + 6, 3.6, site.z - 4, 0, 1.1, V.balloon, '#7db8ff', t + 2); for (let i = 0; i < 3; i++) fly(-t * 0.28 - i * 0.22, 5.4 - i % 2 * 0.7, 3.4, 2.2, (o, ...a) => { o.push(0, 0, 0, 0, Math.PI); V.bird(o, ...a); o.pop(); }, '#ff9fc0', t * 0.7 + i); }
      else if (land === 'mushrooms') { for (let i = 0; i < 4; i++) walk(i, 'snail', 2.8, p => V.snail(b, ['#ff9dd0', '#7cf0dc', '#ffb35c', '#b58cff'][i], t + i, p)); for (let i = 0; i < 3; i++) fly(t * 0.1 + i * 2.1, 4, 2.3 + i * 0.4, 1.5, V.jelly, i, t); for (let i = 0; i < 4; i++) fly(t * 0.24 + i * 1.6, 3 + i * 0.7, 1.5, 2.4, V.moth, ['#7cf0dc', '#ff9dd0', '#b0c0ff'][i % 3], t + i, true); }
      else if (land === 'snow') { for (let i = 0; i < 4; i++) walk(i, 'penguin', 2.3, p => V.penguin(b, t + i, p, i === 3 ? p.go : 0, root.MSC.Critters.CUPS[i]), i === 3 ? { pace: 0.7 } : null); fly(t * 0.3, 5, 3.4, 2.2, V.bird, '#ff8a7a', t); fly(t * 0.3 + 3, 4.6, 3.2, 2.2, V.bird, '#8fc1ff', t + 1); }
      else if (land === 'rooftops') { part('house'); part('laundry'); part('cart'); for (let i = 0; i < 4; i++) walk(i, 'sparrow', 3, p => V.sparrow(b, ['#ff8fae', '#7fc4f0', '#ffd35c', '#b58cff'][i], t + i, p)); for (let i = 0; i < 6; i++) { const u = (t * 0.05 + i / 6) % 1; b.object('lamp' + i, u < 0.01); b.push(site.x + Math.sin(i * 2.4) * 6, 0.8 + u * 5.5, site.z - 1 + Math.cos(i * 2.4) * 3.6, 0, t * 0.2, 0, 1.5 * Math.min(1, u * 8, (1 - u) * 8)).add('sack', paint('#ffb06a', { rough: 0.8, soft: 1, glow: 1.4, layer: 'cloth' }), 0, 0, 0, 0.2, 0.36, 0.2).add('dot', glow('#ffd35c', 4), 0, 0, 0, 0.07).pop(); } }
      else if (land === 'lava') {
        /* one big dragon: twice round its volcano, then it lands beside it, walks, rests and sleeps. When the bus comes at it, it takes off */
        const v = D.MARKS[n], X = 37.5, w = C.day(t + 20, { s: 3.7, yaw: 0, A: [X, 0, 18.9], B: [X, 0, 21.3], air: f => { const u = 0.35 - f * (2 * TAU - 0.55); return [v.x + 0.6 + Math.sin(u) * 3.6, 4.4 + Math.sin(f * 30) * 0.3, v.z + Math.cos(u) * 4.6]; }, plan: [['look', 1.5], ['walk', 0], ['fire', 3.4], ['look', 1.5], ['stretch', 2.6], ['lie', 2.8], ['sleep', 10], ['lie', 2], ['shake', 1.7], ['spin', 4.5], ['yawn', 2.2], ['flap', 1.4], ['fly', 44]] }), [x, y, z] = w.at, q = far(x, z), up = (1 - smooth((q - 2.4) / 1.2)) * (1 - w.fly) * (1 - smooth(y / 2));
        if (q < 7) w.p.face = [turnTo(x, z, w.yaw), (1 - smooth((q - 4.5) / 2.5)) * (1 - w.p.sleep)]; w.p.lie *= 1 - up; w.p.sleep *= 1 - up;
        on(x, y + up * 3.6, z, w.yaw, 3.7, o => { o.push(0, 0.25, 0, -w.pitch, 0, w.roll).push(0, -0.25, 0); V.dragon(o, 0, t, w.p, Math.max(w.fly, up)); o.pop().pop(); });
        D.POOLS.forEach((p, i) => { if (p.land === 'lava' && seen(p.x, p.z, 2)) for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, r = p.r * 0.45; b.object('blub' + i + k); V.splash(b, p.x + Math.sin(a) * r, 0.13, p.z + Math.cos(a) * r, 1.25, t, i * 7 + k); } });
        const m = D.MARKS[n]; b.object('crater'); V.erupt(b, m.x, 2.7, m.z, 1.5, t); part('vent');
      }
    });
  }
  const LOOK = { wind: [0.6, 0, 0.3, 0], box: [0, 10, 0, 1], span: [40, 40, 0], rect: [0, 0, 0, 0], cap: null, cliff: rgb('#7d7068'), second: rgb('#8a9a50') };

  for (const n of ['heart', 'ring', 'ball', 'disc']) M.define('round:' + n, { ...M.mesh(n) }); /* big or always in view: these keep their smooth outline */
  /* the snack bus. Origin: the ground under its middle; it looks towards +z */
  function bus(b, o) {
    const cream = enamel('#fff0d8'), plum = enamel('#7a4fb0'), pink = enamel('#ff8fae'), glass = paint('#28345c', { rough: 0.08, coat: 1 }), dark = paint('#2c2440', { rough: 0.8 }), t = o.t;
    /* on water the tires fold flat and shrink, and swimming rings blow up in their place */
    const f = o.float || 0, tire = 1 - smooth(f * 1.6), puffed = f < 0.3 ? 0 : (k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2)((f - 0.3) / 0.7);
    if (puffed > 0.02) for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) { b.push(x * 0.8, 0.2, z, 0, z > 0 ? -o.steer * 0.3 : 0, 0, 0.37 * puffed).add('donut', pink, 0, 0, 0); for (let i = 0; i < 4; i++) b.push(0, 0, 0, 0, i * TAU / 4 + 0.4).add('band', cream).pop(); b.pop(); }
    if (tire > 0.02) for (const x of [-0.6, 0.6]) for (const z of [-0.78, 0.78]) b.push(x, 0.28, z, 0, z > 0 ? -o.steer * 0.45 : 0, Math.sign(x) * f * 1.5, tire).push(0, 0, 0, o.spin).add('post', dark, 0.11, 0, 0, 0.28, 0.22, 0.28, 0, 0, Math.PI / 2).add('star', enamel('#ffd35c'), Math.sign(x) * 0.12, 0, 0, 0.17, 0.17, 0.12, 0, Math.PI / 2).pop().pop();
    b.push(0, 0.02 + Math.abs(Math.sin(t * 9)) * 0.012 * (1 + Math.abs(o.v) * 0.12), 0, -o.lean, 0, o.steer * o.v * 0.009, 1, 1, 1 + o.dash * 0.09);
    b.add(box(1.34, 0.62, 2.56, 0.2), plum, 0, 0.58, 0).add(box(1.38, 0.12, 2.6, 0.05), cream, 0, 0.82, 0).add(box(1.26, 0.66, 2.36, 0.2), cream, 0, 1.12, 0).add(box(1.3, 0.34, 1.7, 0.08), glass, 0, 1.13, -0.05).add(box(1.0, 0.36, 2.4, 0.09), glass, 0, 1.13, 0).add(box(1.36, 0.16, 2.46, 0.08), pink, 0, 1.45, 0);
    face(b, 0.62, 1.28, 0.62); for (const x of [-0.5, 0.5]) b.add('ball', glow('#ffe9a8', 4.5), x, 0.42, 1.26, 0.11, 0.11, 0.06).add('ball', glow(o.stop ? '#ff5a4a' : '#d8384a', o.stop ? 4.5 : 1.6), x, 0.56, -1.27, 0.1, 0.12, 0.05);
    b.add(box(1.2, 0.1, 0.12, 0.05), metal('#e8def5'), 0, 0.3, 1.27).add(box(1.2, 0.1, 0.12, 0.05), metal('#e8def5'), 0, 0.3, -1.27).add('round:heart', pink, 0, 0.62, -1.27, 0.2, 0.2, 0.12);
    for (let i = 0; i < 6; i++) b.add(box(0.42, 0.03, 0.29, 0.012), i % 2 ? cream : pink, 0.84, 1.33, -0.73 + i * 0.29, 1, 1, 1, 0, 0, -0.35); /* striped awning on the serving side */
    for (const x of [-0.66, 0.66]) for (let i = 0; i < 6; i++) b.add('ball', glow(['#ff8a6a', '#ffd35c', '#7cf0dc'][i % 3], 2 + Math.sin(t * 3 + i) * 0.6 > 2 ? 2.4 : 1.6), x, 1.4 - Math.abs(Math.sin(i * 1.3)) * 0.03, -1 + i * 0.4, 0.05);
    b.push(0, 1.86, 0.9, 0, 0, 0.4).add('post', metal('#6d5a94'), 0, -0.38, 0, 0.03, 0.2, 0.03).add('crescent', glow('#ffcf5c', 2.3), 0, 0, 0, 0.2).pop();
    o.chefs.forEach((id, i) => { const x = i % 2 ? -0.34 : 0.34, z = o.chefs.length < 3 ? -0.2 : i < 2 ? 0.2 : -0.62; b.add('ring', plum, x, 1.53, z, 0.31, 0.4, 0.31).push(x, 1.42 + (o.dash ? 0.05 : 0), z, 0, 0, 0, 0.92).call(M.chef, id, { t: t + i * 1.3, scarf: o.team[i], cheer: o.dash > 0 || o.cheer }).pop(); });
    b.pop();
  }
  /* ---------- the stops: a big pie to park on, in the shape and colours of its land, and a cake stall beside it ----------
     Before a kitchen is open its pie is raw dough, and the stall is shut with a lid over the cake. Then it is baked, and glows. Once
     the kitchen is done the pie is iced and decorated, the cake gets a second tier, and a candle for each star */
  const flutes = n => a => 0.94 + 0.07 * Math.abs(Math.cos(a * n / 2)), sq = a => 0.98 / (Math.abs(Math.sin(a)) ** 5 + Math.abs(Math.cos(a)) ** 5) ** 0.2;
  const PIE = { /* outline, crust, filling, icing, topping */
    forest: [a => 0.97 + 0.03 * Math.cos(a * 18), '#d9963f', '#f0d27c', '#7cc05a', '#e8453a'], farm: [flutes(8), '#c9782c', '#f39a3c', '#fff0d2', '#ff8a2a'],
    pond: [a => 1 - 0.5 * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - 0.7), Math.cos(a - 0.7))) / 0.24), '#4f9e62', '#8fd08a', '#fff4f0', '#ff8fb4'], toys: [sq, '#e58ab4', '#ffd0e2', '#8fd8e8', '#ffd35c'],
    clouds: [a => 0.88 + 0.13 * Math.abs(Math.cos(a * 3.5)), '#f2c98a', '#fbe3b8', '#ffffff', '#ff6f8f'], mushrooms: [a => 0.86 + 0.15 * Math.abs(Math.cos(a * 3)), '#8a62b8', '#5f6fd0', '#7cf0dc', '#ff9dd0'],
    snow: [a => 0.92 + 0.09 * Math.cos(a * 6), '#c98a52', '#cfe6fb', '#ffffff', '#7db8ff'], rooftops: [a => { const q = ((a % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4) - Math.PI / 8; return 0.94 / Math.cos(q); }, '#c8693c', '#f7c65a', '#fff0d8', '#d8402f'],
    lava: [a => 0.95 + 0.035 * Math.sin(a * 5) + 0.03 * Math.sin(a * 11 + 1), '#5b3428', '#ff8a2e', '#ffd35c', '#fff3e2']
  };
  const flatRing = (O, P) => M.finish(...M.grid(P.length, 72, (i, j) => { const a = j / 72 * TAU, r = P[i][0] * (P[i][0] ? O(a) : 1); return [Math.sin(a) * r, P[i][1], Math.cos(a) * r]; }, true));
  for (const l in PIE) { M.define('pie:' + l, flatRing(PIE[l][0], [[0, 0.055], [0.86, 0.055], [0.87, 0]].reverse())); M.define('crust:' + l, flatRing(PIE[l][0], [[1.0, 0], [1.02, 0.07], [0.98, 0.145], [0.91, 0.15], [0.85, 0.1], [0.83, 0.04]])); M.define('icing:' + l, flatRing(a => PIE[l][0](a) * (1 + 0.05 * Math.sin(a * 9)), [[0.8, 0.05], [0.79, 0.075], [0.6, 0.08], [0.585, 0.05]])); }
  const dull = c => paint(M.mix(c, '#d9cdbb', 0.84), { rough: 0.95, soft: 0.2 }), crusty = c => paint(c, { rough: 0.6, coat: 0.35, soft: 0.4 }), creamy = c => paint(c, { rough: 0.35, coat: 0.7, soft: 0.6 }), steel = metal('#d9dfee');
  function stop(b, s, land, k, stars, t, near, i) {
    const [O, crust, fill, ice, top] = PIE[land], R = D.PAD + 0.12, made = k > 0;
    b.object('pad' + i); b.push(s.x, 0, s.z).add('pie:' + land, made ? crusty(fill) : dull(fill), 0, 0, 0, R, 1, R).add('crust:' + land, made ? crusty(crust) : dull(crust), 0, 0, 0, R, 1, R);
    if (k === 1) { const q = (t * 0.55 + i * 0.3) % 1; b.add('round:ring', glow('#ffd35c', 2.2), 0, 0.07, 0, D.PAD * 0.72, 0.2, D.PAD * 0.72).add('round:ring', glow('#fff0a8', 2.4), 0, 0.06 - q * 0.03, 0, D.PAD * (0.2 + q * 0.48), 0.12, D.PAD * (0.2 + q * 0.48)); }
    if (k === 2) { b.add('icing:' + land, creamy(ice), 0, 0, 0, R, 1, R); for (let q = 0; q < 12; q++) { const a = (q + 0.5) / 12 * TAU, r = R * 0.93 * O(a), x = Math.sin(a) * r, z = Math.cos(a) * r; if (q % 2) b.add('dot', creamy(top), x, 0.17, z, 0.13); else b.add('dollop~', creamy(ice), x, 0.12, z, 0.17, 0.2, 0.17); } b.add('star~', near ? glow('#ffd35c', 2.2) : enamel('#ffd35c'), 0, 0.075, 0, 0.85, 0.85, 0.05, -Math.PI / 2, 0, 0); }
    else if (made) for (let q = 0; q < 8; q++) { const a = q / 8 * TAU, r = R * 0.52 * O(a); b.add('dot', creamy(top), Math.sin(a) * r, 0.06, Math.cos(a) * r, 0.13, 0.06, 0.13); }
    if (near && made) b.add('round:ring', glow('#fff0a8', 2.4), 0, 0.02, 0, R * (1.04 + Math.sin(t * 6) * 0.015), 0.3, R * (1.04 + Math.sin(t * 6) * 0.015));
    b.pop();
  }
  /* squash: how far it ducks because the bus drives over it */
  function stall(b, s, land, k, stars, t, i, squash) {
    const [, crust, fill, ice, top] = PIE[land], made = k > 0, wood_ = made ? wood('#b9825a') : wood('#8f8790'), c1 = made ? enamel(crust === '#5b3428' ? '#e8532a' : crust) : enamel('#a29bb0'), c2 = made ? enamel('#fff6e6') : enamel('#c9c4d2');
    b.object('stall' + i); b.push(s.cx, 0, s.cz, 0, Math.atan2(s.x - s.cx, Math.max(0.6, s.z - s.cz)) * 0.55).push(0, 0, 0, 0, 0, 0, 1 + squash * 0.2, 1 - squash * 0.88, 1 + squash * 0.2);
    b.add(box(1.4, 0.5, 0.8, 0.05) + '~', wood_, 0, 0.25, 0).add(box(1.5, 0.08, 0.9, 0.03) + '~', c2, 0, 0.53, 0); for (let q = -1; q < 2; q++) b.add(box(0.24, 0.36, 0.03, 0.01) + '~', q ? c1 : c2, q * 0.42, 0.25, 0.4);
    for (const x of [-0.66, 0.66]) b.add('post', c2, x, 0.5, -0.36, 0.04, 1.25, 0.04);
    for (let q = 0; q < 6; q++) b.add(box(0.26, 0.05, made ? 0.72 : 0.3, 0.02) + '~', q % 2 ? c1 : c2, (q - 2.5) * 0.26, made ? 1.72 : 1.72, made ? -0.1 : -0.32, 1, 1, 1, made ? 0.35 : 1.35).add('dot', q % 2 ? c1 : c2, (q - 2.5) * 0.26, made ? 1.6 : 1.57, made ? 0.24 : -0.28, 0.13, 0.08, 0.05);
    if (!made) { /* shut: a silver lid over the cake, and a board across */ b.add('dome~', steel, 0, 0.57, 0, 0.42, 0.42, 0.34, -Math.PI / 2).add('ball', steel, 0, 0.95, 0, 0.07); for (const q of [-1, 1]) b.add(box(1.5, 0.14, 0.05, 0.02) + '~', wood('#9a7a68'), 0, 0.3, 0.45, 1, 1, 1, 0, 0, q * 0.3); }
    else {
      b.add('post', creamy(fill), 0, 0.57, 0, 0.4, 0.26, 0.4).add('caketop~', creamy(ice), 0, 0.68, 0, 0.42, 0.2, 0.42); for (let q = 0; q < 6; q++) b.add('dot', creamy(top), Math.sin(q * 1.047) * 0.33, 0.88, Math.cos(q * 1.047) * 0.33, 0.07);
      if (k === 2) { b.add('post', creamy(M.mix(fill, '#ffffff', 0.3)), 0, 0.86, 0, 0.25, 0.22, 0.25).add('caketop~', creamy(top), 0, 0.94, 0, 0.27, 0.18, 0.27); const f = 1 + Math.sin(t * 15 + i) * 0.12; for (let q = 0; q < stars; q++) { const x = (q - (stars - 1) / 2) * 0.17; b.add('post', enamel('#fff6e6'), x, 1.1, 0, 0.028, 0.2, 0.028).add('drop~', glow('#ffb347', 4), x, 1.36, 0, 0.05 * f, 0.09 / f, 0.05 * f); }
        for (const x of [-0.72, 0.72]) b.push(x, 1.75, -0.36).add('post', c2, 0, 0, 0, 0.025, 0.5, 0.025).add('flake', glow(x < 0 ? '#ffd35c' : '#ff8fae', 0.9), 0.16 * (1 + Math.sin(t * 4 + x) * 0.1), 0.4, 0, 0.19, 0.11, 0.02, 0, Math.sin(t * 4 + x) * 0.3).pop(); }
      else b.push(0, 2.45 + Math.sin(t * 2.4 + i) * 0.12, 0, 0, t * 1.4, 0, 0.36).add('star~', glow('#ffd35c', 2.6)).pop();
    }
    b.pop().pop();
  }
  /* is a spot in the picture? x0, z0: where the camera looks, d: how far it is, 0 for the whole map; a: width of the screen by its height */
  const inView = (x0, z0, d, a) => { const wide = Math.max(27, 0.37 * d * a + 2); return (x, z, r = 0) => !d || Math.abs(x - x0) < wide + r && z - z0 > -0.48 * d - 4 - r && z - z0 < 0.3 * d + 6 + r; };
  /* what moves on the map besides the bus. state(i): 0 locked, 1 open and new, 2 done; stars(i): how many it has; bus: where the bus is */
  function signs(b, t, state, near, stars = () => 0, bus = [99, 99], view = () => true) {
    D.STOPS.forEach((s, i) => { if (!view(s.x, s.z, 3)) return; const land = D.SITES[s.n].land, k = state(i); stop(b, s, land, k, stars(i), t, near === i, i); stall(b, s, land, k, stars(i), t, i, smooth((D.STALL + 1.5 - Math.hypot(bus[0] - s.cx, bus[1] - s.cz)) / 0.8)); });
    { const m = D.MARKS.find(m => m.id === 'comet'); b.object('comet'); b.push(m.x, 4.6 + Math.sin(t * 1.3) * 0.2, m.z, 0, 0, 0.35).add('star', glow('#ffe08f', 3), 0, 0, 0, 0.62); for (let q = 1; q < 6; q++) b.add('ball', glow(q % 2 ? '#ffb0d8' : '#9fd0ff', 2), -q * 0.34, q * 0.02, 0, 0.2 - q * 0.028); b.pop(); }
  }
  /* the bus waits near the kitchen while its crew cooks: on open, level ground if there is any, else on a cloud */
  function park(b, place) {
    const { L, env } = place, wet = PLACES[env].water === undefined ? -99 : PLACES[env].water, near = []; let best = null;
    for (const [name, q] of b.batches) if (!/^(land|tuft|flake|bloom|dot)/.test(name)) for (let i = 0; i < q.n; i++) { const m = q.data.subarray(i * 36, i * 36 + 12), r = Math.max(Math.hypot(m[0], m[4], m[8]), Math.hypot(m[2], m[6], m[10])); if (r < 9) near.push([m[3], m[11], m[7], r * 0.7]); }
    if (env === 'toys') best = { x: -1.75, y: L.at(-1.75, L.cz), z: L.cz, yaw: 0 }; /* between the kitchen and the toy train */
    else if (env !== 'clouds' && env !== 'rooftops') for (let z = -3.6; z < L.h * 0.75; z += 0.4) for (let x = -3; x < L.w + 3.1; x += 0.4) {
      const d = L.out(x, z), y = L.at(x, z); if (d < 1.9 || d > 3.6 || y < wet + 0.2 || (z > 0 && y > -0.6) || (z < 0 && (x < 5 || x > L.w - 0.5))) continue; /* where the camera sees it, and not behind the order cards */
      let slope = 0; for (let k = 0; k < 8; k++) slope = Math.max(slope, Math.abs(L.at(x + Math.sin(k * 0.785) * 1.1, z + Math.cos(k * 0.785) * 1.1) - y)); if (slope > 0.5) continue;
      let free = 9; for (const p of near) if (p[2] > y - 0.6 && p[2] < y + 3.4) free = Math.min(free, Math.hypot(p[0] - x, p[1] - z) - p[3]); if (free < 0.85) continue; const good = Math.min(free, 1.6) - d * 0.25 - slope + (z < 0 ? 0.5 : 0); if (!best || good > best.good) best = { good, x, y: y + slope * 0.4, z };
    }
    if (!best && env === 'pond') { best = { x: L.w * 0.66, y: -0.3, z: -2.6 }; b.add('disc', paint('#4fae72', { rough: 0.5, coat: 0.6, soft: 0.3 }), best.x, -0.4, best.z, 1.8, 0.08, 1.6); }
    if (!best) { best = { x: L.w * 0.6, y: -1.4, z: -2.9 }; puff(b, best.x, best.y - 0.55, best.z, 1.25, paint('#e6daf8', { rough: 1, soft: 1, kind: 'cloud' }), 4); }
    b.push(best.x, best.y, best.z, 0, best.yaw !== undefined ? best.yaw : best.x < L.cx ? 0.9 : -0.9, 0, 0.92); bus(b, { t: 0, v: 0, steer: 0.3, spin: 0, lean: 0, dash: 0, stop: false, chefs: [], team: [] }); b.pop(); place.bus = best;
  }
  root.MSC.Route = { build, MOVES, park, tint, skies, life, bus, signs, GROUND, LOOK, PIE, inView };
})(typeof window !== 'undefined' ? window : globalThis);
