/* Midnight Snack Club - geometry and every 3D model. No GL here, so Node can test it.
   World: x right, y up, z towards the viewer. One unit is one tile. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, STRIDE = 36, CH = 0.56;                 // CH = counter height

  /* ---------- 3x4 matrices, stored as three rows ---------- */
  const ident = () => Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0);
  function mul(a, b, o) {
    for (let r = 0; r < 12; r += 4) {
      const x = a[r], y = a[r + 1], z = a[r + 2], w = a[r + 3];
      o[r] = x * b[0] + y * b[4] + z * b[8]; o[r + 1] = x * b[1] + y * b[5] + z * b[9];
      o[r + 2] = x * b[2] + y * b[6] + z * b[10]; o[r + 3] = x * b[3] + y * b[7] + z * b[11] + w;
    }
    return o;
  }
  /* turn order: around y, then x, then z */
  function trs(o, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), dx = Math.sin(rx), cy = Math.cos(ry), dy = Math.sin(ry), cz = Math.cos(rz), dz = Math.sin(rz);
    o[0] = (cy * cz + dy * dx * dz) * sx; o[1] = (dy * dx * cz - cy * dz) * sy; o[2] = dy * cx * sz; o[3] = tx;
    o[4] = cx * dz * sx; o[5] = cx * cz * sy; o[6] = -dx * sz; o[7] = ty;
    o[8] = (cy * dx * dz - dy * cz) * sx; o[9] = (dy * dz + cy * dx * cz) * sy; o[10] = cy * cx * sz; o[11] = tz;
    return o;
  }

  /* ---------- geometry ---------- */
  function finish(pos, idx, nor) {
    if (!nor) { /* weld, then smooth normals weighted by area */
      const seen = new Map(), map = [], p2 = [];
      for (let i = 0; i < pos.length; i += 3) {
        const k = Math.round(pos[i] * 2e4) + ',' + Math.round(pos[i + 1] * 2e4) + ',' + Math.round(pos[i + 2] * 2e4);
        if (!seen.has(k)) { seen.set(k, p2.length / 3); p2.push(pos[i], pos[i + 1], pos[i + 2]); }
        map.push(seen.get(k));
      }
      const i2 = [];
      for (let i = 0; i < idx.length; i += 3) { const a = map[idx[i]], b = map[idx[i + 1]], c = map[idx[i + 2]]; if (a !== b && b !== c && a !== c) i2.push(a, b, c); }
      pos = p2; idx = i2;
    }
    let vol = 0; const acc = new Float64Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      vol += pos[a] * nx + pos[a + 1] * ny + pos[a + 2] * nz;
      for (const q of [a, b, c]) { acc[q] += nx; acc[q + 1] += ny; acc[q + 2] += nz; }
    }
    if (nor) { vol = 0; for (let i = 0; i < acc.length; i++) vol += acc[i] * nor[i]; } /* open sheets, like a piece of ground, have no inside: their given normals say which way is out */
    const s = vol < 0 ? -1 : 1;
    if (s < 0) for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; }
    if (!nor) { nor = []; for (let i = 0; i < acc.length; i += 3) { const l = Math.hypot(acc[i], acc[i + 1], acc[i + 2]) || 1; nor.push(acc[i] * s / l, acc[i + 1] * s / l, acc[i + 2] * s / l); } }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
  }
  function grid(rows, cols, f, wrap) {
    const pos = [], idx = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) pos.push(...f(i, j));
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j < (wrap ? cols : cols - 1); j++) {
      const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols;
      idx.push(a, b, c, b, d, c);
    }
    return [pos, idx];
  }
  function spline(pts, n) {
    const out = [], at = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
      const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  let lite = false; /* true while making the lighter shape that scenery uses */
  function lathe(profile, o = {}) {
    if (lite && profile.length > 11) profile = profile.filter((q, i) => i % 2 === 0 || i === profile.length - 1);
    const p = (o.smooth === false ? profile : spline(profile, lite ? 2 : o.n || 4)).map(q => [Math.max(0, q[0]), q[1]]), full = o.seg || 28, seg = lite ? Math.max(8, Math.round(full * 0.55)) : full;
    return finish(...grid(p.length, seg, (i, j) => { const a = j / seg * TAU; return [p[i][0] * Math.sin(a), p[i][1], p[i][0] * Math.cos(a)]; }, true));
  }
  function rbox(w, h, d, r) {
    const half = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], K = lite ? 1 : 2;
    r = Math.min(r, ...half);
    const line = a => { const o = []; for (let i = 0; i <= K; i++) o.push(-half[a] + r * (1 - Math.cos(i / K * Math.PI / 2)) * 0.999); for (let i = K; i >= 0; i--) o.push(-o[i]); return o; };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, U = line(u), V = line(v), base = pos.length / 3;
      for (const b of V) for (const a of U) {
        const p = []; p[ax] = s * half[ax]; p[u] = a; p[v] = b;
        const inn = p.map((q, i) => Math.max(-(half[i] - r), Math.min(half[i] - r, q))), n = p.map((q, i) => q - inn[i]), l = Math.hypot(...n) || 1;
        pos.push(...inn.map((q, i) => q + n[i] / l * r)); nor.push(...n.map(q => q / l));
      }
      const c = U.length;
      for (let i = 0; i + 1 < V.length; i++) for (let j = 0; j + 1 < c; j++) { const a = base + i * c + j, b = a + 1, e = a + c, f = e + 1; if (s > 0) idx.push(a, b, f, a, f, e); else idx.push(a, f, b, a, e, f); }
    }
    return finish(pos, idx, nor);
  }
  /* a tube along points; radius may vary along it */
  function tube(pts, rad, seg = 10) {
    const n = pts.length, up = [0, 0, 1], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
    let side = null;
    const rows = pts.map((p, i) => {
      const d = unit(pts[Math.min(n - 1, i + 1)].map((q, k) => q - pts[Math.max(0, i - 1)][k]));
      let s = side ? side.map((q, k) => q - d[k] * (side[0] * d[0] + side[1] * d[1] + side[2] * d[2])) : cross(d, Math.abs(d[2]) > 0.9 ? [0, 1, 0] : up);
      side = s = unit(s); const v = cross(d, s), r = typeof rad === 'function' ? rad(i / (n - 1)) : rad;
      return { p, s, v, r };
    });
    const ends = [{ ...rows[0], r: 0 }, ...rows, { ...rows[n - 1], r: 0 }];
    return finish(...grid(ends.length, seg, (i, j) => { const q = ends[i], a = j / seg * TAU, c = Math.cos(a) * q.r, e = Math.sin(a) * q.r; return [0, 1, 2].map(k => q.p[k] + q.s[k] * c + q.v[k] * e); }, true));
  }
  const arc = (R, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * R, Math.sin(a) * R, 0]; });
  function ring(R, r, seg = 32) { if (lite) seg = 18; return finish(...grid(seg, 10, (i, j) => { const a = i / seg * TAU, b = j / 10 * TAU, q = R + Math.cos(b) * r; return [Math.cos(a) * q, Math.sin(b) * r, Math.sin(a) * q]; }, true).map((q, k) => { if (k) for (let j = 0; j < 10; j++) { const a = (seg - 1) * 10 + j, b = (seg - 1) * 10 + (j + 1) % 10; q.push(a, b, j, b, (j + 1) % 10, j); } return q; })); }
  /* a cushion shape from an outline: stars, hearts, leaves */
  function puffy(outline, depth, power = 0.5) {
    if (lite) { const step = outline.length % 5 ? 4 : 5; outline = outline.filter((q, i) => i % step === 0); }
    const n = outline.length, R = lite ? 2 : 6;
    const cx = outline.reduce((s, p) => s + p[0], 0) / n, cy = outline.reduce((s, p) => s + p[1], 0) / n;
    return finish(...grid(R * 2 + 1, n, (i, j) => { const k = i / R - 1, q = Math.sin((1 - Math.abs(k)) * Math.PI / 2), z = Math.sign(k) * depth * Math.pow(Math.max(0, 1 - q * q), power); return [cx + (outline[j][0] - cx) * q, cy + (outline[j][1] - cy) * q, z]; }, true));
  }
  const loop = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU));
  const starLine = (inner, pts = 5) => loop(pts * 10, a => { const k = Math.pow(Math.cos(a * pts) * 0.5 + 0.5, 1.3), r = inner + (1 - inner) * k; return [Math.sin(a) * r, Math.cos(a) * r]; });
  const heartLine = loop(44, a => [Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]);
  const leafLine = loop(32, a => { const y = 0.5 - Math.cos(a) * 0.5, s = Math.sin(a); return [Math.sign(s) * 0.36 * Math.pow(Math.abs(s), 1.1) * (1.25 - y * 0.6), y]; });

  const BODY = {
    flan: [[0, 0], [0.25, 0], [0.335, 0.05], [0.325, 0.17], [0.285, 0.36], [0.245, 0.5], [0.17, 0.565], [0, 0.575]],
    pip: [[0, 0], [0.2, 0.005], [0.325, 0.09], [0.345, 0.2], [0.27, 0.38], [0.16, 0.53], [0.07, 0.62], [0, 0.645]],
    mochi: [[0, 0], [0.19, 0.01], [0.32, 0.12], [0.35, 0.26], [0.305, 0.42], [0.18, 0.54], [0, 0.575]],
    nimbus: [[0, 0], [0.2, 0.01], [0.3, 0.1], [0.33, 0.25], [0.28, 0.4], [0.15, 0.5], [0, 0.53]],
    bao: [[0, 0], [0.26, 0], [0.36, 0.08], [0.365, 0.2], [0.31, 0.36], [0.2, 0.49], [0.09, 0.55], [0, 0.56]],
    cinna: [[0, 0], [0.27, 0], [0.315, 0.05], [0.325, 0.2], [0.32, 0.4], [0.27, 0.52], [0.15, 0.56], [0, 0.57]],
    ginger: [[0, 0], [0.22, 0], [0.31, 0.06], [0.315, 0.16], [0.295, 0.25], [0.32, 0.36], [0.27, 0.5], [0.14, 0.57], [0, 0.58]],
    dottie: [[0, 0], [0.2, 0.01], [0.32, 0.09], [0.35, 0.22], [0.31, 0.38], [0.2, 0.49], [0, 0.53]],
    toasty: [[0, 0], [0.3, 0], [0.34, 0.05], [0.34, 0.5], [0, 0.6]],
    minty: [[0, 0], [0.2, 0], [0.245, 0.03], [0.285, 0.18], [0.325, 0.34], [0.34, 0.4], [0.27, 0.5], [0.12, 0.57], [0, 0.58]],
    miette: [[0, 0], [0.14, 0], [0.215, 0.035], [0.25, 0.12], [0.257, 0.25], [0.255, 0.4], [0.24, 0.51], [0.195, 0.595], [0.12, 0.64], [0, 0.655]]
  };
  const RECIPE = {
    ball: () => { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; p.push([Math.sin(a), -Math.cos(a)]); } return lathe(p, { smooth: false, seg: 20 }); },
    dot: () => { const p = [], n = lite ? 5 : 7; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; p.push([Math.sin(a), -Math.cos(a)]); } return lathe(p, { smooth: false, seg: 12 }); },
    disc: () => lathe([[0, 0], [0.96, 0], [1, 0.25], [1, 0.75], [0.96, 1], [0, 1]], { smooth: false, seg: 32 }),
    post: () => lathe([[0, 0], [0.9, 0], [1, 0.03], [1, 0.97], [0.9, 1], [0, 1]], { smooth: false, seg: 16 }),
    cone: () => lathe([[0, 0], [0.92, 0], [1, 0.07], [0.5, 0.55], [0.09, 0.96], [0, 1]], { seg: 20 }),
    drop: () => lathe([[0, 0], [0.62, 0.08], [1, 0.42], [0.72, 0.8], [0.25, 1.25], [0, 1.6]], { seg: 16 }),
    pill: () => { const p = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([Math.sin(a) * 0.5, -0.5 - Math.cos(a) * 0.5]); } for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]); } return lathe(p, { smooth: false, seg: 14 }); },
    star: () => puffy(starLine(0.52), 0.3), heart: () => puffy(heartLine, 0.42), leaf: () => puffy(leafLine, 0.09), calyx: () => puffy(starLine(0.28), 0.12),
    crescent: () => tube(arc(1, 0.75, TAU - 0.75, 26), t => 0.02 + 0.42 * Math.pow(Math.sin(t * Math.PI), 0.8), 12),
    /* half a ball looking at +z, for eyes and cheeks set into a skin; and a coin with no underside, for spots on the ground */
    dome: () => { const seg = lite ? 10 : 20, n = lite ? 2 : 5; return finish(...grid(n + 1, seg, (i, j) => { const a = i / n * Math.PI / 2, c = j / seg * TAU; return [Math.sin(a) * Math.cos(c), Math.sin(a) * Math.sin(c), Math.cos(a)]; }, true)); },
    coin: () => { const n = 18, pos = [0, 1, 0], nor = [0, 1, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a), z = Math.cos(a), k = i * 3 + 1, q = (i + 1) % n * 3 + 1; pos.push(x, 1, z, x, 1, z, x, 0, z); nor.push(0, 1, 0, x, 0, z, x, 0, z); idx.push(0, k, q, k + 1, k + 2, q + 1, q + 1, k + 2, q + 2); } return finish(pos, idx, nor); },
    smile: () => tube(arc(1, Math.PI + 0.35, TAU - 0.35, lite ? 6 : 10), 0.23, lite ? 5 : 8), lid: () => tube(arc(1, 0.2, Math.PI - 0.2, lite ? 6 : 10), 0.24, lite ? 5 : 8), handle: () => tube(arc(1, -1.9, 1.9, 14), 0.24, 8), ring: () => ring(1, 0.12), /* a swimming ring, and a band round it */ donut: () => ring(1, 0.46), band: () => tube(arc(1, -0.3, 0.3, 4).map(([x, y]) => [x, 0, y]), 0.485, 12), thin: () => ring(1, 0.055), scarf: () => ring(1, 0.17),
    plate: () => lathe([[0, 0], [0.55, 0], [0.62, 0.03], [0.98, 0.14], [1, 0.17], [0.97, 0.19], [0.66, 0.09], [0.55, 0.07], [0, 0.07]], { n: 3, seg: 36 }),
    bowl: () => lathe([[0, 0], [0.42, 0], [0.5, 0.05], [0.85, 0.33], [1, 0.72], [0.98, 0.77], [0.93, 0.74], [0.78, 0.4], [0.4, 0.14], [0, 0.12]], { n: 3, seg: 32 }),
    sack: () => lathe([[0, 0], [0.75, 0], [1, 0.2], [0.98, 0.6], [0.62, 0.98], [0.78, 1.16], [0.7, 1.18], [0, 1.02]], { seg: 24 }),
    cap: () => lathe([[0, 0.05], [0.5, 0], [0.95, -0.04], [1, 0.1], [0.82, 0.5], [0.45, 0.76], [0, 0.84]], { seg: 28 }),
    tomato: () => lathe([[0, 0.06], [0.45, 0], [0.95, 0.3], [1, 0.72], [0.72, 1.2], [0.3, 1.3], [0, 1.18]], { seg: 28 }),
    berry: () => lathe([[0, 0], [0.32, 0.1], [0.82, 0.72], [0.92, 1.15], [0.62, 1.42], [0, 1.4]], { seg: 24 }),
    /* caramel poured over Flan: one smooth skin that follows the body and ends in a soft, wavy, rounded edge */
    caramel: () => RECIPE.glaze('flan'), cinnamon: () => tube(Array.from({ length: 46 }, (_, i) => { const a = i / 45 * TAU * 2.3, r = 0.08 + i / 45 * 0.8; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.15, 8),
    glaze: id => {
      const p = spline(BODY[id], 6).reverse(), len = [0]; for (let i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      const at = d => { let i = 1; while (i < p.length - 1 && len[i] < d) i++; const k = Math.min(1, (d - len[i - 1]) / (len[i] - len[i - 1] || 1)), a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const down = y => { let i = 1; while (p[i][1] > y) i++; return len[i - 1] + (len[i] - len[i - 1]) * (p[i - 1][1] - y) / (p[i - 1][1] - p[i][1]); }, rows = lite ? [0, 0.3, 0.6, 0.85, 0.96, 1] : [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.83, 0.9, 0.95, 0.985, 1], seg = lite ? 24 : 56;
      return finish(...grid(rows.length, seg, (i, j) => { const a = j / seg * TAU, s = rows[i], [r, y, nr, ny] = at(s * down({ flan: 0.45, cinna: 0.465, dottie: 0.435, minty: 0.43 }[id] + 0.017 * Math.cos(6 * a) + 0.009 * Math.cos(3 * a))), t = s > 0.82 ? 0.024 * Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.18) ** 2)) - 0.006 * (s - 0.82) / 0.18 : 0.024, q = Math.max(0, r + nr * t); return [q * Math.sin(a), y + ny * t, q * Math.cos(a)]; }, true));
    },
    peak: () => lathe([[1, 0], [0.8, 0.16], [0.62, 0.36], [0.36, 0.64], [0.14, 0.88], [0, 1]], { smooth: false, seg: 7 }),
    /* a chef's hat: a short band that widens upwards, and on it a puff of round lobes, like a little cloud. It stands on y 0 */
    toque: () => { const round = (n, r, y, a0, ...q) => Array.from({ length: n }, (_, i) => { const a = (i + a0) / n * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r, ...q]; });
      return sculpt([{ a: [0, 0, 0], b: [0, 0.08, 0], ra: 0.108, rb: 0.12 }, [0, 0.145, 0, 0.14, 0.07, 0.14, 0.02], ...round(7, 0.124, 0.142, 0, 0.082, 0.066, 0.082, 0.012), ...round(5, 0.066, 0.196, 0.5, 0.073, 0.056, 0.073, 0.012), [0, 0.218, 0, 0.056, 0.042, 0.056, 0.02]], 27); },
    /* for the baguette cat: an ear, a tail, and cuts across the loaf. A cut follows the body's own curve; arg: height, half its width, half its height */
    catEar: () => sculpt([{ a: [0, 0, 0], b: [0, 0.03, 0], ra: 0.09, rb: 0.078 }, { a: [0, 0.03, 0], b: [0, 0.1, 0], ra: 0.076, rb: 0.03, k: 0.03 }], 14),
    catTail: () => tube(spline([[0, 0, 0], [0.01, 0.01, -0.09], [0.05, 0.07, -0.16], [0.08, 0.17, -0.16], [0.06, 0.25, -0.12]], lite ? 2 : 4), t => 0.036 - t * 0.008, lite ? 7 : 12),
    cut: arg => { const [y0, w, h] = arg.split(',').map(Number), R = [[1, -0.012], [1, 0.004], [0.9, 0.009], [0.6, 0.012], [0, 0.013]], seg = lite ? 14 : 36; return finish(...grid(R.length, seg, (i, j) => { const v = j / seg * TAU, [q, up] = R[i], u = Math.cos(v) * q, x = u * w, y = y0 + Math.sin(v) * q * h * (1 - 0.2 * u * u) + x * 0.2, r = profileAt('miette', y)[0], a = x / r; return [Math.sin(a) * (r + up), y, Math.cos(a) * (r + up)]; }, true)); },
    /* words on a packet, 1 wide, round x 0 and y 0; only the letters needed so far */
    word: arg => {
      const L = { F: [0.6, [[0, 0], [0, 1], [0.6, 1]], [[0, 0.5], [0.45, 0.5]]], L: [0.55, [[0, 1], [0, 0], [0.55, 0]]], O: [0.66, [[0.33, 0], [0.08, 0.14], [0, 0.5], [0.08, 0.86], [0.33, 1], [0.58, 0.86], [0.66, 0.5], [0.58, 0.14], [0.33, 0]]], U: [0.6, [[0, 1], [0, 0.25], [0.14, 0.03], [0.3, 0], [0.46, 0.03], [0.6, 0.25], [0.6, 1]]], R: [0.6, [[0, 0], [0, 1], [0.4, 1], [0.58, 0.88], [0.58, 0.64], [0.4, 0.5], [0, 0.5]], [[0.28, 0.5], [0.6, 0]]], M: [0.8, [[0, 0], [0, 1], [0.4, 0.35], [0.8, 1], [0.8, 0]]], I: [0, [[0, 0], [0, 1]]], C: [0.6, [[0.6, 0.85], [0.33, 1], [0.08, 0.86], [0, 0.5], [0.08, 0.14], [0.33, 0], [0.6, 0.15]]], E: [0.55, [[0.55, 0], [0, 0], [0, 1], [0.55, 1]], [[0, 0.5], [0.45, 0.5]]], A: [0.7, [[0, 0], [0.35, 1], [0.7, 0]], [[0.14, 0.36], [0.56, 0.36]]], K: [0.58, [[0, 0], [0, 1]], [[0.55, 1], [0, 0.42]], [[0.2, 0.6], [0.58, 0]]] };
      const gap = 0.36, all = [...arg].reduce((s, q) => s + L[q][0] + gap, -gap), pos = [], nor = [], idx = []; let x = -all / 2;
      for (const q of arg) { for (const line of L[q].slice(1)) for (let i = 1; i < line.length; i++) { const [[ax, ay], [bx, by]] = [line[i - 1], line[i]], k = 0.06 / Math.hypot(bx - ax, by - ay), m = tube([[ax - (bx - ax) * k, ay - (by - ay) * k], [bx + (bx - ax) * k, by + (by - ay) * k]].map(p => [(p[0] + x) / all, (p[1] - 0.5) / all, 0]), 0.12 / all, 5), at = pos.length / 3; pos.push(...m.pos); nor.push(...m.nor); idx.push(...Array.from(m.idx, i => i + at)); } x += L[q][0] + gap; }
      return finish(pos, idx, nor);
    },
    /* an outline with no dents, pulled along x, with sharp edges. arg: width, then its corners as z and y */
    prism: arg => {
      const [w, ...n] = arg.split(',').map(Number), P = n.flatMap((v, i) => i % 2 ? [] : [[v, n[i + 1]]]), mid = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), pos = [], nor = [], idx = [];
      const face = (Q, N) => { const at = pos.length / 3, [a, b, c] = Q, u = b.map((v, i) => v - a[i]), v = c.map((v, i) => v - a[i]), turn = N[0] * (u[1] * v[2] - u[2] * v[1]) + N[1] * (u[2] * v[0] - u[0] * v[2]) + N[2] * (u[0] * v[1] - u[1] * v[0]) < 0; for (const q of Q) { pos.push(...q); nor.push(...N); } for (let i = 1; i + 1 < Q.length; i++) idx.push(at, at + (turn ? i + 1 : i), at + (turn ? i : i + 1)); };
      for (const s of [-1, 1]) face(P.map(([z, y]) => [s * w / 2, y, z]), [s, 0, 0]);
      P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let nz = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; if (nz * (p[0] - mid[0]) + ny * (p[1] - mid[1]) < 0) { nz = -nz; ny = -ny; } face([[-w / 2, p[1], p[0]], [w / 2, p[1], p[0]], [w / 2, q[1], q[0]], [-w / 2, q[1], q[0]]], [0, ny, nz]); });
      return finish(pos, idx, nor);
    },
    /* a counter top with a round hole, and the dish that hangs in it. Their top is y 0 */
    holed: () => { const Q = [[0.4, -0.1], [-0.5, -0.1], [-0.5, -0.014], [-0.488, 0], [0.4, 0], [0.4, -0.1]]; return finish(...grid(Q.length, 48, (i, j) => { const a = j / 48 * TAU, [q, y] = Q[i], r = q < 0 ? -q / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : q; return [r * Math.sin(a), y, r * Math.cos(a)]; }, true)); },
    dishwell: () => lathe([[0, -0.115], [0.3, -0.115], [0.4, -0.06], [0.425, 0.002], [0.418, 0.016], [0.395, 0.014], [0.36, -0.02], [0.3, -0.075], [0.22, -0.092], [0, -0.092]], { n: 3, seg: 40 }),
    arrow: () => tube([[-0.5, 0, -1], [-0.25, 0, -0.5], [0.5, 0, 0], [-0.25, 0, 0.5], [-0.5, 0, 1]].map(([x, y, z]) => [x, y, z]), 0.24, 6),
    stalk: () => tube(spline([[0, 0, 0], [0.01, 0.4, 0], [0.12, 0.8, 0], [0.3, 1, 0]], 5), t => 0.17 - t * 0.05, 8),
    hose: () => tube(spline([[0, 0, 0], [0.5, 0.1, 0], [0.75, -0.4, 0], [0.7, -1, 0]], 5), 0.12, 8)
  };
  /* Soft clay: round lumps that melt into each other, turned into one smooth skin. A lump is [x, y, z, rx, ry, rz, k, tilt]
     or, for limbs, { a, b, ra, rb, k }: a round stick from a to b. k: how softly it joins the ones before it */
  function clay(lumps) {
    const L = lumps.map(l => Array.isArray(l) ? { c: l.slice(0, 3), r: l.slice(3, 6), k: l[6] === undefined ? 0.06 : l[6], s: Math.sin(l[7] || 0), q: Math.cos(l[7] || 0) } : { ...l, k: l.k === undefined ? 0.04 : l.k });
    return (x, y, z) => {
      let d = 9;
      for (const l of L) {
        let e;
        if (l.c) { const X = x - l.c[0], v = y - l.c[1], w = z - l.c[2], Y = v * l.q + w * l.s, Z = w * l.q - v * l.s, a = X / l.r[0], b = Y / l.r[1], c = Z / l.r[2], n = Math.hypot(a, b, c), g = Math.hypot(a / l.r[0], b / l.r[1], c / l.r[2]); e = g < 1e-6 ? -Math.min(...l.r) : n * (n - 1) / g; }
        else { const ux = l.b[0] - l.a[0], uy = l.b[1] - l.a[1], uz = l.b[2] - l.a[2], t = Math.max(0, Math.min(1, ((x - l.a[0]) * ux + (y - l.a[1]) * uy + (z - l.a[2]) * uz) / (ux * ux + uy * uy + uz * uz))); e = Math.hypot(x - l.a[0] - ux * t, y - l.a[1] - uy * t, z - l.a[2] - uz * t) - (l.ra + (l.rb - l.ra) * t); }
        const h = Math.max(0, l.k - Math.abs(d - e)) / l.k; d = Math.min(d, e) - h * h * l.k * 0.25;
      }
      return d;
    };
  }
  const slope = (f, x, y, z) => { const e = 1e-3, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  /* the skin: one point in every small cube the surface passes through, pulled exactly onto it. thin: how flat those cubes are, for wings */
  function sculpt(lumps, fine = 24, thin = 1) {
    const f = clay(lumps), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const l of lumps) for (let k = 0; k < 3; k++) { const r = Array.isArray(l) ? [[l[k], l[7] ? Math.max(l[3], l[4], l[5]) : l[3 + k]]] : [[l.a[k], l.ra], [l.b[k], l.rb]]; for (const [c, q] of r) { lo[k] = Math.min(lo[k], c - q); hi[k] = Math.max(hi[k], c + q); } }
    const step = Math.max(...hi.map((v, k) => v - lo[k])) / (lite ? Math.round(fine * 0.46) : fine), side = [step, step * thin, step], n = hi.map((v, k) => Math.ceil((v - lo[k]) / side[k]) + 4), at = (k, i) => lo[k] + (i - 1.5) * side[k], A = n[0], B = n[0] * n[1], V = new Float32Array(B * n[2]), id = new Int32Array(B * n[2]).fill(-1), pos = [], nor = [], idx = [];
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) V[i + j * A + k * B] = f(at(0, i), at(1, j), at(2, k));
    const C = [0, 1, A, A + 1, B, B + 1, A + B, A + B + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++) {
      const o = i + j * A + k * B; let m = 0; const p = [0, 0, 0];
      for (const [a, b] of E) { const u = V[o + C[a]], w = V[o + C[b]]; if ((u < 0) === (w < 0)) continue; const t = u / (u - w); for (let q = 0; q < 3; q++) p[q] += (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; m++; }
      if (!m) continue; let P = [at(0, i) + p[0] / m * side[0], at(1, j) + p[1] / m * side[1], at(2, k) + p[2] / m * side[2]], g; for (let q = 0; q < 3; q++) { const d = f(...P); g = slope(f, ...P); const s = Math.max(-side[1], Math.min(side[1], d / Math.max(0.4, g[3]))); P = P.map((v, w) => v - g[w] * s); }
      g = slope(f, ...P); id[o] = pos.length / 3; pos.push(...P); nor.push(g[0], g[1], g[2]);
    }
    for (let k = 1; k + 1 < n[2]; k++) for (let j = 1; j + 1 < n[1]; j++) for (let i = 1; i + 1 < n[0]; i++) { const o = i + j * A + k * B; for (const [e, u, w] of [[1, A, B], [A, B, 1], [B, 1, A]]) { const a = V[o] < 0; if (a === (V[o + e] < 0)) continue; const q = [id[o], id[o - u], id[o - u - w], id[o - w]]; if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
    return finish(pos, idx, nor);
  }
  const coarse = n => lite ? Math.ceil(n * 0.6) : n; /* for lighter shapes */
  const shape = (name, f) => { RECIPE[name] = f; };
  const cache = new Map();
  function mesh(name) {
    if (name.endsWith('~')) { const had = cache.get(name), base = name.slice(0, -1); if (had) return had; if (cache.has(base) && cache.get(base).own) return mesh(base); const kept = cache.get(base); cache.delete(base); lite = true; let m; try { m = mesh(base); } finally { lite = false; cache.delete(base); if (kept) cache.set(base, kept); } m.name = name; cache.set(name, m); return m; }
    let m = cache.get(name);
    if (!m) {
      const [kind, arg] = name.split(':');
      m = kind === 'box' ? rbox(...arg.split(',').map(Number)) : kind === 'body' ? lathe(BODY[arg], { seg: 32 }) : RECIPE[kind](arg);
      m.name = name; cache.set(name, m);
    }
    return m;
  }
  const box = (w, h, d, r) => 'box:' + [w, h, d, r].join();
  function profileAt(id, y) { /* radius and slope of a body at a height */
    const p = BODY[id].p || (BODY[id].p = spline(BODY[id], 4)); let r = 0, s = 0;
    for (let i = 1; i < p.length; i++) if (p[i - 1][1] <= y && p[i][1] >= y && p[i][1] - p[i - 1][1] > 1e-5) { const k = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); r = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k; s = Math.atan2(p[i - 1][0] - p[i][0], p[i][1] - p[i - 1][1]); }
    return [r, s];
  }

  /* ---------- materials ---------- */
  const LAYER = { smooth: 0, planks: 1, wood: 2, ceramic: 3, metal: 4, cloth: 5, stone: 6, moss: 7, ice: 8, skin: 9, bark: 10, soil: 11, shingle: 12, brick: 13, snow: 14, foliage: 15, waves: 16 };
  const KIND = { solid: 0, toasted: 0.25 /* solid, and darker in front, as if baked there */, water: 1, glow: 2, cloud: 3, lava: 4, land: 5, grass: 6, weather: 7 };
  const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const paints = new Map();
  /* rough, metal, coat (clearcoat), layer + scale (texture), soft (light bleeding through), glow */
  function paint(hex, o) {
    const key = o ? hex + JSON.stringify(o) : hex;
    let m = paints.get(key);
    if (!m) {
      const n = parseInt(hex.slice(1), 16); o = o || {};
      m = Float32Array.of(lin(n >> 16), lin(n >> 8 & 255), lin(n & 255), o.glow || 0, o.rough === undefined ? 0.5 : o.rough, o.metal || 0, o.coat || 0, LAYER[o.layer || 'smooth'], o.scale || 1, o.soft || 0, KIND[o.kind || 'solid'], o.seed || 0);
      paints.set(key, m);
    }
    return m;
  }
  const vinyl = hex => paint(hex, { rough: 0.42, coat: 1, soft: 0.45 });         // chefs: glossy toy paint
  const enamel = hex => paint(hex, { rough: 0.38, coat: 1 });                    // pots, cupboards
  const food = hex => paint(hex, { rough: 0.5, coat: 0.55, soft: 0.35, layer: 'skin', scale: 2.2 });
  const matte = hex => paint(hex, { rough: 0.75, soft: 0.25, layer: 'skin', scale: 2 });
  const metal = hex => paint(hex, { rough: 0.32, metal: 1, layer: 'metal', scale: 1.6 });
  const cloth = hex => paint(hex, { rough: 0.9, soft: 0.2, layer: 'cloth', scale: 2.4 });
  const glow = (hex, g) => paint(hex, { rough: 0.6, glow: g, kind: 'glow' });
  const INK = paint('#1c1226', { rough: 0.25, coat: 1 }), WHITE = paint('#ffffff', { rough: 0.3, coat: 1, glow: 0.35 }), BLUSH = paint('#ff7f9c', { rough: 0.8, soft: 0.5 });
  const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  /* ---------- a list of parts, grouped by mesh, with last frame's matrices ---------- */
  class Parts {
    constructor() { this.batches = new Map(); this.stack = [ident()]; this.top = 0; this.tmp = ident(); this.out = ident(); this.past = new Map(); this.obj = null; this.frame = 0; this.count = 0; }
    clear() {
      for (const b of this.batches.values()) b.n = 0;
      this.top = 0; this.obj = null; this.count = 0; this.frame++;
      if (this.frame % 240 === 0) for (const [k, v] of this.past) if (v.frame < this.frame - 2) this.past.delete(k);
    }
    /* parts added after this belong to one moving thing; `still` forgets its motion (teleports) */
    object(key, still) {
      let o = this.past.get(key);
      if (!o) this.past.set(key, o = { m: new Float32Array(12 * 8), n: 0, i: 0, frame: -9 });
      o.valid = !still && o.frame === this.frame - 1 ? o.n : 0; o.i = 0; o.n = 0; o.frame = this.frame; this.obj = o;
    }
    push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      trs(this.tmp, x, y, z, rx, ry, rz, sx, sy, sz);
      const next = this.stack[this.top + 1] || (this.stack[this.top + 1] = ident());
      mul(this.stack[this.top], this.tmp, next); this.top++;
      return this;
    }
    pop() { this.top--; return this; }
    add(name, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
      let b = this.batches.get(name);
      if (!b) this.batches.set(name, b = { name, n: 0, data: new Float32Array(STRIDE * 8) });
      if ((b.n + 1) * STRIDE > b.data.length) { const d = new Float32Array(b.data.length * 2); d.set(b.data); b.data = d; }
      const m = mul(this.stack[this.top], trs(this.tmp, x, y, z, rx, ry, rz, sx, sy, sz), this.out), d = b.data, at = b.n * STRIDE, o = this.obj;
      d.set(m, at); d.set(m, at + 12);
      if (o) {
        const k = o.i * 12;
        if (k + 12 > o.m.length) { const q = new Float32Array(o.m.length * 2); q.set(o.m); o.m = q; }
        if (o.i < o.valid) for (let i = 0; i < 12; i++) d[at + 12 + i] = o.m[k + i];
        o.m.set(m, k); o.i++; o.n = o.i;
      }
      d.set(mat, at + 24); b.n++; this.count++;
      return this;
    }
  }

  /* ---------- faces ---------- */
  function face(b, y, z, s, o = {}) {
    b.push(0, y, z, o.tilt || 0);
    for (const k of [-1, 1]) {
      if (o.sleepy) b.add('lid', INK, k * s * 0.42, 0, 0.004, s * 0.13, s * 0.13, s * 0.13, 0, 0, Math.PI);
      else b.add('dot', INK, k * s * 0.42, 0, 0, s * 0.14, s * 0.19, s * 0.09).add('dot', WHITE, k * s * 0.42 + s * 0.045, s * 0.07, s * 0.07, s * 0.05);
      b.add('dot', BLUSH, k * s * 0.76, -s * 0.24, -s * 0.05 - (o.curve || 0), s * 0.17, s * 0.1, s * 0.05);
    }
    b.add('smile', INK, 0, -s * 0.12, 0.002, s * 0.15).pop();
  }

  /* ---------- ingredients. Origin: the middle of the underside ---------- */
  const raw = {
    tomato(b) { b.add('tomato', food('#f0402f'), 0, 0, 0, 0.21, 0.23, 0.21).add('calyx', food('#4fa75a'), 0, 0.29, 0, 0.13, 0.13, 0.13, -Math.PI / 2).add('stalk', food('#4fa75a'), 0, 0.28, 0, 0.09); face(b, 0.15, 0.2, 0.17); },
    pumpkin(b) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add('ball', food(i % 2 ? '#f28a25' : '#ff9d3a'), Math.sin(a) * 0.11, 0.16, Math.cos(a) * 0.11, 0.115, 0.155, 0.115); } b.add('stalk', food('#3f7f45'), 0, 0.28, 0, 0.13); face(b, 0.17, 0.222, 0.16); },
    mushroom(b) { b.add('ball', food('#fff0dc'), 0, 0.12, 0, 0.115, 0.14, 0.115).add('cap', food('#a873d6'), 0, 0.19, 0, 0.25, 0.22, 0.25); for (const [a, h, r] of [[0.4, 0.24, 0.05], [-0.7, 0.25, 0.04], [1.7, 0.25, 0.045], [3, 0.24, 0.05], [-2, 0.26, 0.04]]) b.add('dot', food('#f8ecff'), Math.sin(a) * 0.215, h + 0.03, Math.cos(a) * 0.215, r, r * 0.8, r); b.add('dot', food('#f8ecff'), 0.02, 0.365, 0.02, 0.055, 0.02, 0.055); face(b, 0.12, 0.108, 0.11); },
    fish(b) { b.add('ball', food('#5cb6ea'), -0.02, 0.15, 0, 0.23, 0.145, 0.13).add('ball', food('#d8f3ff'), -0.03, 0.115, 0.022, 0.18, 0.1, 0.118).add('heart', food('#3f8fc9'), 0.25, 0.16, 0, 0.12, 0.13, 0.1, 0, 0, Math.PI / 2).add('leaf', food('#3f8fc9'), 0, 0.26, 0, 0.13, 0.13, 0.4, 0, 0, -0.5); face(b, 0.17, 0.125, 0.15); },
    berry(b) { b.add('berry', food('#ff3f6a'), 0, 0, 0, 0.205, 0.2, 0.19).add('calyx', food('#58b35c'), 0, 0.285, 0, 0.16, 0.16, 0.16, -Math.PI / 2).add('stalk', food('#58b35c'), 0, 0.27, 0, 0.09); for (let i = 0; i < 12; i++) { const a = i * 2.4 + 0.9, y = 0.09 + (i % 4) * 0.05; if (Math.cos(a) > 0.55 && y > 0.1 && y < 0.22) continue; const r = 0.09 + y * 0.42; b.add('dot', matte('#ffe08a'), Math.sin(a) * r, y, Math.cos(a) * r * 0.93, 0.01, 0.016, 0.01); } face(b, 0.17, 0.168, 0.14); }
  };
  /* the same for what an oven bakes and a bowl makes. `raw.pumpkin`, `mushroom` and `fish` only decorate the lands */
  Object.assign(raw, {
    /* an open paper bag with its name and an ear of wheat on it, heaped with white flour */
    flour(b) {
      const bag = paint('#d9a566', { rough: 0.8 }), white = matte('#ffffff'); b.add(box(0.4, 0.34, 0.24, 0.035), bag, 0, 0.17, 0).add(box(0.43, 0.06, 0.27, 0.028), paint('#efc68c', { rough: 0.8 }), 0, 0.345, 0).add('ball', white, 0, 0.36, 0, 0.18, 0.115, 0.105).add('ball', white, -0.05, 0.42, 0.01, 0.09, 0.07, 0.07);
      b.add(box(0.37, 0.27, 0.02, 0.009), paint('#fffaf0', { rough: 0.6 }), 0, 0.17, 0.117).add('word:FLOUR', enamel('#b5442f'), 0, 0.245, 0.13, 0.32, 0.36, 0.18);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add('leaf', food('#dc9a26'), s * (0.125 + (i % 2) * 0.012), 0.045 + i * 0.026, 0.13, 0.055, 0.06, 0.2, 0, 0, i === 3 ? 0 : (i % 2 ? -0.6 : 0.6));
      face(b, 0.115, 0.13, 0.125);
    },
    egg(b) { b.add('ball', food('#ffe2c4'), 0, 0.19, 0, 0.175, 0.2, 0.17).add('ball', food('#ffe8cf'), 0, 0.26, 0, 0.13, 0.17, 0.125); face(b, 0.18, 0.172, 0.15); },
    /* a carton with a blue gable roof, its name and the patches of a cow */
    milk(b) {
      const w = paint('#ffffff', { rough: 0.25, coat: 1, soft: 0.4 }), blue = enamel('#2f86e0'), cow = enamel('#3a3142'); b.add(box(0.32, 0.32, 0.27, 0.025), w, 0, 0.16, 0).add('prism:0.31,-0.13,0,0.13,0,0.03,0.12,-0.03,0.12', blue, 0, 0.315, 0).add(box(0.31, 0.075, 0.035, 0.012), w, 0, 0.455, 0).add(box(0.324, 0.05, 0.274, 0.02), blue, 0, 0.03, 0);
      b.add('word:MILK', blue, 0, 0.245, 0.138, 0.26, 0.32, 0.2); for (const [x, y, z, r, h, d] of [[-0.158, 0.14, 0.05, 0.008, 0.06, 0.075], [0.158, 0.2, 0.03, 0.008, 0.07, 0.08], [0.158, 0.1, -0.08, 0.008, 0.035, 0.04], [-0.158, 0.25, -0.06, 0.008, 0.04, 0.05], [-0.12, 0.085, 0.133, 0.03, 0.026, 0.008], [0.122, 0.175, 0.133, 0.028, 0.022, 0.008]]) b.add('dot', cow, x, y, z, r, h, d);
      face(b, 0.135, 0.139, 0.12);
    },
    butter(b) { b.add(box(0.38, 0.03, 0.25, 0.012), paint('#e8f1ff', { rough: 0.4, coat: 0.6 }), 0, 0.015, 0).add(box(0.33, 0.17, 0.2, 0.035), food('#ffd84a'), 0, 0.115, 0).add(box(0.13, 0.18, 0.21, 0.035), cloth('#7fb6f0'), 0.105, 0.115, 0); b.push(-0.045, 0, 0).call(face, 0.13, 0.102, 0.13).pop(); },
    apple(b) { b.add('tomato', food('#8ccf3e'), 0, 0, 0, 0.21, 0.26, 0.21).add('stalk', food('#7a4a2a'), 0, 0.27, 0, 0.12).add('leaf', food('#4fa75a'), 0.03, 0.34, 0, 0.13, 0.13, 0.4, 0, 0.6, -0.9).add('ball', food('#ff8f7a'), 0.1, 0.17, 0.02, 0.112, 0.1, 0.13); face(b, 0.16, 0.2, 0.17); },
    choc(b) { b.push(0, 0.02, -0.03, -0.32); b.add(box(0.31, 0.37, 0.06, 0.015), food('#6b3a22'), 0, 0.19, 0); for (const x of [-0.075, 0.075]) for (const y of [0.24, 0.32]) b.add(box(0.12, 0.06, 0.03, 0.012), food('#83492c'), x, y, 0.035); b.add(box(0.33, 0.21, 0.075, 0.015), cloth('#e8546e'), 0, 0.1, 0); face(b, 0.115, 0.043, 0.16); b.pop(); },
    cream(b) { b.add(box(0.36, 0.24, 0.28, 0.05), enamel('#ff8fb2'), 0, 0.12, 0).add(box(0.39, 0.05, 0.31, 0.022), enamel('#ffd3e0'), 0, 0.235, 0).add('dollop', matte('#ffffff'), 0, 0.24, 0, 0.165, 0.24, 0.135).add(box(0.32, 0.17, 0.02, 0.009), paint('#ffffff', { rough: 0.5 }), 0, 0.115, 0.135).add('word:CREAM', enamel('#d63f74'), 0, 0.16, 0.148, 0.28, 0.32, 0.18); face(b, 0.085, 0.148, 0.11); },
    cheese(b) { b.push(0, 0.105, -0.02, 0, Math.PI); b.add('pizza', food('#ffc93a'), 0, 0, 0, 0.3, 0.105, 0.3).pop(); for (const [x, y, z, r] of [[-0.07, 0.211, 0.03, 0.045], [0.06, 0.211, -0.04, 0.034], [0.03, 0.211, 0.09, 0.028]]) b.add('dot', food('#e59a1e'), x, y, z, r, 0.006, r); face(b, 0.12, 0.15, 0.16); },
    dough(b) { b.add('bun', matte('#fbe6bd'), 0, 0, 0, 0.225, 0.24, 0.205); face(b, 0.12, 0.202, 0.17); },
    pastry(b) { for (let i = 0; i < 4; i++) b.add(box(0.36 - i * 0.012, 0.06, 0.27 - i * 0.01, 0.022), matte(i % 2 ? '#ffd873' : '#fff0c0'), (i % 2) * 0.012, 0.03 + i * 0.054, 0, 1, 1, 1, 0, i * 0.03); face(b, 0.12, 0.137, 0.16); },
    batter(b) { b.add('bowl', enamel('#ffb0c4'), 0, 0, 0, 0.25, 0.26, 0.25).add('disc', paint('#ffe48c', { rough: 0.25, coat: 1, soft: 0.5 }), 0, 0.14, 0, 0.215, 0.03, 0.215); face(b, 0.13, 0.232, 0.15, { tilt: 0.3 }); },
    choux(b) { b.add('dollop', matte('#ffd98a'), 0, 0, 0, 0.25, 0.34, 0.25); face(b, 0.115, 0.222, 0.15, { tilt: -0.3 }); }
  });
  const CUT = { tomato: ['#f0402f', '#ff8a78'], berry: ['#ff3f6a', '#ffa0b6'], apple: ['#8ccf3e', '#fff6d0'], choc: ['#6b3a22', '#8f5434'] };
  const BITS = [[-0.13, 0.02, -0.4], [0.12, -0.05, 0.5], [0.01, 0.1, 0.1], [-0.03, -0.11, 0.9], [0.14, 0.1, -0.3]];
  function chopped(b, type) {
    if (type === 'dough') return b.add('disc', matte('#fbe6bd'), 0, 0, 0, 0.27, 0.035, 0.25).add('disc', matte('#fff2d4'), 0, 0.03, 0, 0.22, 0.012, 0.2);
    if (type === 'pastry') return b.add(box(0.5, 0.03, 0.42, 0.012), matte('#ffe59a'), 0, 0.017, 0).add(box(0.44, 0.012, 0.36, 0.005), matte('#fff0c0'), 0, 0.036, 0);
    const [c, d] = CUT[type];
    BITS.forEach(([x, z, r], i) => { b.push(x, 0, z, 0, r).add(box(0.15, 0.09, 0.11, 0.03), food(c), 0, 0.05, 0).add(box(0.12, 0.02, 0.085, 0.008), food(d), 0, 0.096, 0).pop(); });
  }
  /* what comes out of the oven, k from 0 (pale dough) to 1 (golden) */
  let scorch = 0; /* see `charred` in src/art.js */
  const PALE = '#fbe6bd', bakedColor = (k, c) => mix(mix(PALE, c, Math.round(Math.min(1, Math.max(0, k)) * 6) / 6), '#1d1212', scorch);
  const baked = {
    loaf(b, k) { b.push(0, 0.095, 0, 0, Math.PI / 2, 0, 1.05, 0.75 + k * 0.3, 1.05).add('baguette', food(bakedColor(k, '#dc8f3c')), 0, 0, -0.105); for (const q of [-0.16, -0.05, 0.06, 0.17]) b.add('pill', matte(bakedColor(k, '#ffe3ad')), 0, 0.107, q, 0.022, 0.06, 0.014, Math.PI / 2, 0.7); b.pop(); },
    crust(b, k) { b.add('disc', matte(bakedColor(k, '#eebb6a')), 0, 0, 0, 0.27, 0.04, 0.27).add('crimp', food(bakedColor(k, '#d98d3c')), 0, 0.045, 0, 0.245, 0.24, 0.245); },
    croissant(b, k) { b.push(0, 0.085, -0.06, 0, 0, 0, 0.235, 0.17 + k * 0.045, 0.235).add('croissant', food(bakedColor(k, '#df9038'))).pop(); },
    shell(b, k) { b.add('tart', food(bakedColor(k, '#dd9a48')), 0, 0, 0, 0.255, 0.1, 0.255).add('disc', matte(bakedColor(k, '#f7d493')), 0, 0.08, 0, 0.21, 0.012, 0.21); },
    sponge(b, k) { b.add('disc', matte(bakedColor(k, '#f3bd62')), 0, 0, 0, 0.225, 0.07 + k * 0.07, 0.225).add('disc', food(bakedColor(k, '#dd9540')), 0, 0.065 + k * 0.07, 0, 0.21, 0.014, 0.21); },
    puff(b, k, o = {}) { const w = o.long ? 1.35 : 1, c = food(bakedColor(k, '#e2a04a')), gap = o.cream ? 0.06 : 0; b.push(0, 0, 0, 0, 0, 0, w, 1, o.long ? 0.8 : 1).add('henBody', c, 0, 0.1, 0, 0.2, 0.1, 0.2); if (gap) b.add('frill', matte('#ffffff'), 0, 0.1, 0, 0.205, 0.085, 0.205); b.add('lid2', c, 0, 0.11 + gap, 0, 0.19, 0.06 + k * 0.05, 0.19); if (o.choc) b.add('lid2', food('#5d301c'), 0, 0.135 + gap, 0, 0.165, 0.11, 0.165).add('dollop', matte('#ffffff'), 0, 0.24 + gap, 0, 0.05, 0.06, 0.05); b.pop(); }
  };
  const pancakes = b => [[0, 1, 0], [0.06, 0.96, 1]].forEach(([y, k, i]) => b.add('disc', matte(i % 2 ? '#e09a45' : '#f0ab55'), 0, y, 0, 0.235 * k, 0.062, 0.235 * k).add('disc', matte('#ffd28a'), 0, y + 0.057, 0, 0.19 * k, 0.012, 0.19 * k));
  function ingredient(b, it) { if (it.chopped) chopped(b, it.type); else raw[it.type](b); }

  /* ---------- plates and dishes ---------- */
  const has = (p, q) => p.includes(q), china = paint('#fbfaff', { rough: 0.3, coat: 1, soft: 0.2 }), SNOW = matte('#ffffff'), RIM = enamel('#2f5fe0'), RIM_DIRTY = paint('#6079b8', { rough: 0.5, coat: 0.4 });
  const round = (n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + a0; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };
  const wedgeOf = (b, x, y, z, a, c, d) => b.push(x, y, z, 0.35, a).add('ball', food(c), 0, 0, 0, 0.05, 0.035, 0.085).add('ball', food(d), 0.012, 0.012, 0, 0.042, 0.03, 0.075).pop();
  const berries = (b, list, y, s) => list.forEach(([x, z], i) => b.add('berry', food('#ff3f6a'), x, y + 1.35 * s, z, s, s, s, Math.PI, i * 2));
  function dish(b, p) {
    const cream = has(p, 'cream'), berry = has(p, 'berry:chop'), choc = has(p, 'choc:chop'), tomato = has(p, 'tomato:chop'), cheese = has(p, 'cheese'), apple = has(p, 'apple:chop'), base = p.find(q => baked[q]);
    b.push(0, 0.045, 0);
    if (base === 'puff') baked.puff(b, 1, { cream, choc, long: choc });
    else if (base) baked[base](b, 1);
    if (base === 'loaf') {
      if (cheese) for (const x of [-0.2, -0.07, 0.06, 0.19]) b.add(box(0.12, 0.022, 0.21, 0.01), food('#ffc93a'), x, 0.205, 0, 1, 1, 1, 0, 0.2).add(box(0.1, 0.07, 0.02, 0.008), food('#ffc93a'), x + 0.02, 0.175, 0.105);
      if (tomato) for (const x of [-0.2, -0.07, 0.06, 0.19]) b.push(x, 0.2, 0.01, 0.25, 0, -0.35).add('disc', food('#f0402f'), 0, 0, 0, 0.085, 0.025, 0.085).add('disc', food('#ff8a78'), 0, 0.02, 0, 0.06, 0.01, 0.06).pop();
    } else if (base === 'crust') {
      if (tomato) b.add('disc', food('#e2432c'), 0, 0.038, 0, 0.222, 0.012, 0.222);
      if (cheese) b.add('disc', food('#ffd35c'), 0, 0.045, 0, tomato ? 0.2 : 0.218, 0.017, tomato ? 0.2 : 0.218);
      if (tomato) { round(5, 0.125, (x, z) => b.add('disc', food('#f0402f'), x, 0.058, z, 0.052, 0.014, 0.052)); for (const [x, z, r] of [[0.01, 0.01, 0.4], [-0.06, 0.03, 2.4]]) b.add('leaf', food('#4fa75a'), x, 0.075, z, 0.09, 0.09, 0.3, -1.4, r); }
      else if (cheese) for (const [x, z] of [[-0.1, 0.04], [0.09, 0.08], [0.05, -0.1], [-0.05, -0.12], [0.0, 0.0]]) b.add('dot', food('#f0a63a'), x, 0.062, z, 0.04, 0.006, 0.033);
    } else if (base === 'croissant') {
      if (choc) for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.3; b.push(Math.sin(a) * 0.235, 0.165 - Math.abs(a) * 0.012, Math.cos(a) * 0.2 - 0.06, 0, a).add('pill', food('#5d301c'), 0, 0, 0, 0.018, 0.09, 0.016, Math.PI / 2 - 0.05, 0.35).pop(); }
    } else if (base === 'shell') {
      if (cream) round(8, 0.15, (x, z) => b.add('dollop', SNOW, x, 0.08, z, 0.062, 0.075, 0.062));
      if (apple) { round(9, 0.135, (x, z, a) => wedgeOf(b, x, 0.105, z, a + 1.2, '#7dbb35', '#fff0b8')); round(4, 0.045, (x, z, a) => wedgeOf(b, x, 0.13, z, a + 1.2, '#7dbb35', '#fff0b8')); }
      if (berry) berries(b, [[0, 0], [0.09, 0.02], [-0.08, 0.05], [0.0, -0.09], [0.03, 0.1]], 0.08, 0.062);
    } else if (base === 'sponge' && cream && choc) { /* lava cake: its middle has melted and runs over the edge */
      const hot = paint('#ff7a1f', { rough: 0.15, coat: 1, soft: 0.6, glow: 0.55 }); b.add('caketop', food('#5d301c'), 0, 0.055, 0, 0.226, 0.105, 0.226).add('disc', hot, 0, 0.158, 0, 0.145, 0.014, 0.145);
      for (const [a, h] of [[0.2, 0.1], [1.3, 0.06], [2.5, 0.09], [3.7, 0.07], [5.1, 0.11]]) b.push(0, 0, 0, 0, a).add('pill', hot, 0, 0.162, 0.17, 0.034, 0.075, 0.018, Math.PI / 2).add('pill', hot, 0, 0.155 - h * 0.5, 0.236, 0.032, h * 0.62, 0.02).pop(); b.add('dollop', SNOW, 0, 0.165, 0, 0.075, 0.09, 0.075);
    } else if (base === 'sponge') {
      if (cream || choc) b.add('caketop', cream ? paint('#fffaf2', { rough: 0.45, coat: 0.4, soft: 0.6 }) : food('#5d301c'), 0, 0.055, 0, 0.226, 0.105, 0.226);
      if (cream) round(6, 0.155, (x, z) => b.add('dollop', SNOW, x, 0.155, z, 0.055, 0.07, 0.055));
      if (berry) berries(b, [[0, 0.03], [-0.065, -0.035], [0.065, -0.035]], 0.16, 0.072);
      if (choc) round(6, 0.13, (x, z, a) => b.add(box(0.07, 0.045, 0.045, 0.01), food('#83492c'), x, 0.175, z, 1, 1, 1, 0, a));
      if (cream && !berry) b.add('dot', food('#ff3f6a'), 0, 0.18, 0, 0.045);
    } else if (!base) { /* toppings that wait for their bread */
      if (cream) b.add('dollop', SNOW, 0, 0, 0, 0.17, 0.17, 0.17);
      if (cheese) for (const x of [-0.05, 0.05]) b.add(box(0.2, 0.025, 0.2, 0.01), food('#ffc93a'), x, 0.02 + (x > 0) * 0.026, x, 1, 1, 1, 0, x * 5);
      if (choc || berry || tomato || apple) b.push(0, cream ? 0.1 : cheese ? 0.05 : 0, 0, 0, 0, 0, 0.85).call(chopped, choc ? 'choc' : berry ? 'berry' : tomato ? 'tomato' : 'apple').pop();
    }
    b.pop();
  }
  function plate(b, parts, dirty) {
    /* a broad blue rim round a white middle, so a plate stands out on any counter */
    b.add('plate', dirty ? RIM_DIRTY : RIM, 0, 0, 0, 0.365, 0.4, 0.365).add('disc', dirty ? paint('#d9c9b4', { rough: 0.6, coat: 0.3 }) : china, 0, 0.022, 0, 0.255, 0.016, 0.255).add('thin', enamel('#ffffff'), 0, 0.066, 0, 0.345, 0.1, 0.345);
    if (dirty) for (const [x, z, r] of [[-0.09, 0.03, 0.07], [0.08, 0.07, 0.085], [0.06, -0.09, 0.05]]) b.add('dot', matte('#8a5a36'), x, 0.03, z, r, 0.02, r * 0.7);
    else if (parts && parts.length) dish(b, parts);
  }

  /* ---------- cookware ---------- */
  const MIXED = { dough: '#f7deae', pastry: '#ffe48f', batter: '#ffdf80', choux: '#f8c866' };
  /* a mixing bowl. Loose things sink into the mix while the mixer turns */
  function bowl(b, it, t) {
    b.add('bowl', enamel('#7cc8e8'), 0, 0, 0, 0.29, 0.32, 0.29);
    const c = it.contents, done = it.state === 'done'; if (c.length) {
      const wet = c.includes('milk') || c.includes('egg'), q = done ? 1 : it.prog / (c.length * 1.8), col = c.includes('egg') && c.length > 2 ? MIXED.batter : c.includes('butter') ? MIXED.pastry : wet ? '#fffaf0' : '#ffffff';
      b.add('disc', paint(c.length > 1 ? col : wet ? '#fff6dc' : c[0] === 'butter' ? '#ffe48f' : '#ffffff', { rough: wet ? 0.25 : 0.9, coat: wet ? 1 : 0, soft: 0.6 }), 0, 0.12, 0, 0.23, 0.035, 0.23);
      if (done) b.add('bun', matte(col === '#fffaf0' ? MIXED.dough : col), 0, 0.13, 0, 0.2, 0.09, 0.2);
      else {
        const s = 1 - Math.min(1, q) * 0.7;
        if (c.includes('flour')) b.add('ball', matte('#ffffff'), 0, 0.15, -0.03, 0.15 * s, 0.07 * s, 0.13 * s);
        if (c.includes('butter')) for (const [x, z] of [[-0.09, 0.07], [0.02, 0.1], [0.1, 0.03]]) b.add(box(0.08, 0.06, 0.08, 0.015), food('#ffd84a'), x, 0.17, z, s, s, s, 0, x * 9);
        if (c.includes('egg')) b.add('dot', food('#ffa51f'), 0.07, 0.165, 0.09, 0.065 * s, 0.045 * s, 0.065 * s);
        if (c.includes('milk')) for (const [x, z] of [[-0.12, 0.08], [0.13, -0.05]]) b.add('dot', paint('#ffffff', { rough: 0.1, coat: 1 }), x, 0.155, z, 0.05 * s, 0.02, 0.05 * s);
      }
    }
  }
  /* a baking tray, and what is on it: it rises and turns golden */
  function tray(b, it) {
    const m = metal(it.state === 'burnt' ? '#5a5260' : '#aeb6cc'); b.add(box(0.7, 0.03, 0.58, 0.012), m, 0, 0.018, 0); for (const q of [-1, 1]) b.add(box(0.72, 0.05, 0.03, 0.01), m, 0, 0.035, q * 0.285).add(box(0.03, 0.05, 0.6, 0.01), m, q * 0.35, 0.035, 0);
    if (!it.contents.length) return;
    b.push(0, 0.034, 0);
    scorch = root.MSC.Art.charred(it); baked[it.contents[0]](b, it.state === 'cooking' ? it.prog / 7 : 1); scorch = 0;
    b.pop();
  }
  function extinguisher(b) {
    b.push(0, 0, 0, 0, 0, 0, 1.85).add('pill', enamel('#f0413f'), 0, 0.19, 0, 0.23, 0.17, 0.23).add('post', metal('#ffcf5c'), 0, 0.34, 0, 0.05, 0.1, 0.05).add(box(0.18, 0.04, 0.06, 0.015), metal('#cfd6ea'), 0.03, 0.44, 0).add('hose', paint('#2a2033', { rough: 0.5 }), 0.04, 0.4, 0, 0.19);
    b.add('post', enamel('#ffffff'), 0, 0.09, 0, 0.1165, 0.045, 0.1165); face(b, 0.22, 0.113, 0.13); b.pop();
  }
  function item(b, it, t) {
    if (it.kind === 'ing') ingredient(b, it);
    else if (it.kind === 'plate') plate(b, it.parts);
    else if (it.kind === 'dirty') for (let i = 0; i < Math.min(6, it.n); i++) b.push((i % 2) * 0.02, i * 0.055, 0, 0, i).call(plate, null, true).pop();
    else if (it.kind === 'bowl') bowl(b, it, t); else if (it.kind === 'tray') tray(b, it); else extinguisher(b);
  }
  Parts.prototype.call = function (f, ...a) { f(this, ...a); return this; };
  /* parts change when this changes, so motion history must not carry over */
  const itemState = it => it.kind === 'ing' ? it.type + !!it.chopped : it.kind === 'plate' ? 'p' + it.parts : it.kind === 'dirty' ? 'd' + it.n : it.kind + (it.contents || '') + (it.state || '') + !!it.hot;

  /* ---------- the spirits ---------- */
  const SKIN = { flan: ['#ffc94d', '#c06a24'], pip: ['#8fd873', '#4c9a55'], mochi: ['#ffb0ca', '#dd6a90'], nimbus: ['#a9ccff', '#6488d8'],
    bao: ['#fff1dc', '#e0ac74'], cinna: ['#e8ab66', '#a8622e'], ginger: ['#bd7036', '#7a3f1a'], dottie: ['#f0c07c', '#b9763a'], toasty: ['#c98440', '#8f5524'], minty: ['#ff9c8a', '#d65f5a'], miette: ['#f8ac10', '#c9701f'] };
  /* stick something on the body at a height and an angle, following the surface */
  /* how much larger than its model a chef stands in the kitchen, and at what height each holds things, clear of the head */
  const BIG = 1.12, HOLD = { flan: 0.845, pip: 0.885, mochi: 0.81, nimbus: 0.88, bao: 0.82, cinna: 0.855, ginger: 0.85, dottie: 0.88, toasty: 0.88, minty: 0.89, miette: 0.92 };
  const HAT = { flan: [0.565, -0.01, 1.1, -0.06], pip: [0.6, -0.01, 0.95, -0.05], mochi: [0.555, 0.03, 0.9, 0.04], nimbus: [0.59, -0.02, 1.1, -0.08],
    bao: [0.545, -0.01, 1.05, -0.06], cinna: [0.57, -0.01, 1.1, -0.06], ginger: [0.57, -0.01, 1.05, -0.06], dottie: [0.6, -0.01, 1, -0.05], toasty: [0.6, 0, 1.05, -0.04], minty: [0.61, -0.01, 1, -0.06], miette: [0.645, 0, 0.88, -0.02] }; /* how high, how far forward, how big, how tilted */
  function on(b, id, y, a, f, lift = 0) { if (id === 'toasty') { b.push(Math.sin(a) * 0.33, y, 0.178 + lift); f(b); b.pop(); return; } /* a slice of toast is flat */ const [r, s] = profileAt(id, y); b.push(Math.sin(a) * (r + lift), y, Math.cos(a) * (r + lift), 0, a).push(0, 0, 0, -s); f(b); b.pop().pop(); }
  /* o: walk, moving, carry, work ('chop'|'roll'|'wash'), t, scarf, cheer */
  /* a big kitchen knife, blade standing on its edge and pointing to +z, held at 0; and a rolling pin along x */
  function knife(b) { const s = paint('#e9f0ff', { rough: 0.22, metal: 0.25, coat: 1 }); b.add(box(0.03, 0.2, 0.4, 0.012), s, 0, -0.05, 0.27).add(box(0.026, 0.14, 0.14, 0.012), s, 0, -0.079, 0.45, 1, 1, 1, 0.785).add(box(0.055, 0.07, 0.22, 0.025), enamel('#7a4a9c'), 0, 0, -0.03); for (const z of [-0.09, 0.02]) b.add('dot', metal('#ffcf5c'), 0.028, 0, z, 0.014); }
  function pin(b, turn = 0) { const w = paint('#d9a062', { rough: 0.5, coat: 0.4, layer: 'wood', scale: 2 }); b.push(0, 0, 0, turn, 0, Math.PI / 2).add('post', w, 0, -0.18, 0, 0.065, 0.36, 0.065).add('post', enamel('#e8546e'), 0, -0.29, 0, 0.028, 0.58, 0.028).pop(); }
  function chef(b, id, o) {
    if (o.move) { const { move: m, ...rest } = o; b.push(m.x, m.y + 0.33 * m.tall, 0, m.pitch, 0, m.roll).push(0, 0, 0, 0, m.turn, 0, m.wide, m.tall, m.wide).push(0, -0.33, 0); chef(b, id, { ...rest, cheer: true }); b.pop().pop().pop(); return; }
    const [skin, dark] = SKIN[id], t = o.t || 0, w = o.walk || 0, mv = o.moving ? 1 : 0, step = Math.sin(w) * mv;
    const hop = o.cheer ? Math.abs(Math.sin(t * 7)) * 0.1 : mv * Math.abs(Math.sin(w)) * 0.05;
    const sq = 1 + (mv ? Math.sin(w * 2) * 0.05 : Math.sin(t * 2.6) * 0.018);
    for (const s of [-1, 1]) b.add('ball', vinyl(dark), s * 0.12, 0.045 + Math.max(0, s * step) * 0.07 + (o.cheer ? hop * 0.8 : 0), 0.03 + s * step * 0.12, 0.085, 0.055, 0.115);
    b.push(0, 0.07 + hop, 0, mv * 0.13 + (o.work ? 0.1 : 0), 0, step * 0.07, 1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    const cat = id === 'miette', body = id === 'ginger' ? matte(skin) : cat ? paint(skin, { rough: 0.3, coat: 1, soft: 0.35, kind: 'toasted' }) : vinyl(skin);
    if (id === 'nimbus') {
      b.add('ball', body, 0, 0.25, 0.02, 0.3, 0.25, 0.27);
      const puffs = [[0.24, 0.13, 0.02, 0.15], [-0.24, 0.13, 0.02, 0.15], [0.2, 0.36, -0.03, 0.17], [-0.19, 0.35, -0.02, 0.16], [0, 0.46, -0.03, 0.18], [0.11, 0.12, -0.17, 0.17], [-0.12, 0.14, -0.17, 0.17], [0.05, 0.33, -0.18, 0.18], [-0.13, 0.42, -0.12, 0.13], [0, 0.1, 0.12, 0.15]];
      puffs.forEach(([x, y, z, r], i) => { const k = r * (1 + Math.sin(t * 2 + i) * 0.02); b.add('ball', body, x, y, z, k); });
    } else if (id === 'toasty') { /* a crust, two round shoulders, and the soft inside in front and behind */
      b.add(box(0.62, 0.48, 0.3, 0.09), body, 0, 0.25, 0).add('pill', body, 0, 0.48, 0, 0.24, 0.35, 0.3, 0, 0, Math.PI / 2);
      const crumb = matte('#ffe3a8'); for (const s of [-1, 1]) b.add(box(0.53, 0.4, 0.05, 0.022), crumb, 0, 0.255, s * 0.145).add('pill', crumb, 0, 0.465, s * 0.145, 0.16, 0.285, 0.05, 0, 0, Math.PI / 2);
    } else b.add('body:' + id, body);
    if (id === 'bao') { for (let i = 0; i < 10; i++) on(b, id, 0.45, i / 10 * TAU, q => q.add('ball', matte('#ffe2bf'), 0, 0, -0.004, 0.024, 0.1, 0.022, 0, 0, 0.35)); b.add('scarf', paint('#d9a45c', { rough: 0.7, layer: 'wood' }), 0, 0.03, 0, 0.315, 0.3, 0.315); }
    if (id === 'cinna') { b.add('glaze:cinna', paint('#fff8ec', { rough: 0.2, coat: 1, soft: 0.6 })); for (const s of [-1, 1]) b.push(s * 0.315, 0.4, 0.02, 0, s * 0.95, 0, 0.15).add('disc', body, 0, 0, -0.5, 1, 0.75, 1, Math.PI / 2).add('cinnamon', vinyl('#8f4a20'), 0, 0, 0.24, 1, 1, 1).pop(); }
    if (id === 'ginger') { const ice = enamel('#fff8f0'); for (let i = 0; i < 18; i++) on(b, id, 0.455 + (i % 2) * 0.035, i / 18 * TAU, q => q.add('dot', ice, 0, 0, 0, 0.024)); for (const s of [-1, 1]) on(b, id, 0.41, s * 1.45, q => q.add('ball', enamel(s > 0 ? '#ff6a6a' : '#5fd08a'), 0, 0, 0, 0.05, 0.05, 0.035)); }
    if (id === 'dottie') {
      const pink = paint('#b98cf5', { rough: 0.16, coat: 1, soft: 0.6 }), C = ['#ffffff', '#ffd35c', '#ff8fae', '#7fe3d0']; b.add('glaze:dottie', pink).add('donut', body, 0, 0.545, 0, 0.18, 0.18, 0.18).add('donut', pink, 0, 0.56, 0, 0.18, 0.175, 0.18);
      for (let i = 0; i < 12; i++) on(b, id, 0.45 + (i % 3) * 0.012, i / 12 * TAU + 0.2, q => q.add('pill', enamel(C[i % 4]), 0, 0, 0.026, 0.022, 0.024, 0.022, 0, 0, i * 1.9));
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add('pill', enamel(C[(i + 1) % 4]), Math.sin(a) * 0.235, 0.6, Math.cos(a) * 0.235, 0.022, 0.024, 0.022, 1.3, a + i, 0); }
    }
    if (id === 'minty') {
      const cream = paint('#a9f0d2', { rough: 0.35, coat: 0.6, soft: 0.7 }); b.add('glaze:minty', cream).add('donut', cream, 0, 0.5, 0, 0.2, 0.14, 0.2).add('donut', cream, 0, 0.58, 0, 0.14, 0.12, 0.14);
      for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; if (Math.cos(a) < 0.55) on(b, id, 0.24, a, q => q.add('pill', vinyl('#ffc2b4'), 0, 0, -0.004, 0.03, 0.09, 0.02)); }
      on(b, id, 0.5, 1.2, q => q.add('ball', enamel('#e8304f'), 0, 0, 0.05, 0.065));
    }
    if (cat) { /* a loaf that stands: cuts in front and behind, where the crust burst open */
      const edge = vinyl('#b4581c'), crumb = paint('#ffddb8', { rough: 0.5, coat: 0.5, soft: 0.5 });
      [0.31, 0.215, 0.12].forEach((y, i) => { for (const r of i < 2 ? [0, Math.PI] : [0]) b.push(0, 0, 0, 0, r).add('cut:' + y + ',0.13,0.043', edge).push(0, 0, 0.003).add('cut:' + y + ',0.114,0.031', crumb).pop().pop(); });
      const fold = o.carry ? 1 : 0; /* the ears make room for what is held overhead */ for (const s of [-1, 1]) { const tw = Math.max(0, Math.sin(t * 1.7 + s)) ** 24 * 0.35; b.push(s * 0.15, 0.565 - fold * 0.02, -0.005, -fold * 1.0 - mv * 0.15, s * tw, -s * (0.32 + tw + fold * 0.5)).add('catEar', body, 0, 0, 0, 1, 1, 0.85).add('catEar', vinyl('#7a3f1a'), 0, 0.016, 0.024, 0.62, 0.72, 0.62).pop(); }
      b.push(0, 0.09, -0.225, 0, Math.sin(t * 2.2) * 0.3 + step * 0.35, Math.sin(t * 2.2 - 0.6) * 0.12).add('catTail', vinyl(skin)).add('ball', vinyl('#c9701f'), 0.06, 0.25, -0.12, 0.034).pop();
    }
    if (id === 'flan') {
      b.add('caramel', paint('#b85a1c', { rough: 0.16, coat: 1, soft: 0.6 }));
    }
    if (id === 'pip') {
      const s = Math.sin(t * 3) * 0.12 + step * 0.15; b.push(0, 0.585, 0, -mv * 0.15 - (o.carry ? 0.2 : 0), 0, o.carry ? s * 0.3 : s); /* the leaves stick out from under the hat */
      for (const q of [-1, 1]) b.add('leaf', food(q > 0 ? '#58b35c' : '#7fd07f'), q * 0.09, 0.02, 0, 0.25, 0.3, 0.35, 0.15, q * 0.3, o.carry ? q * -1.75 : q * -1.22 + s); b.pop();
    }
    if (id === 'mochi') for (const s of [-1, 1]) { b.push(s * 0.13, 0.5, -0.02, -mv * 0.35 - (o.carry ? 1.75 : 0) + Math.sin(t * 2 + s) * 0.05, 0, -s * (0.24 + Math.abs(step) * 0.18)); b.add('ball', body, 0, 0.19, 0, 0.082, 0.235, 0.06).add('ball', vinyl('#ff7ea6'), 0, 0.19, 0.03, 0.045, 0.165, 0.038).pop(); }
    if (id === 'mochi') b.add('ball', vinyl('#ffd9e6'), 0, 0.12, -0.33, 0.085);
    { const [y, z, k, lean] = HAT[id], flat = o.carry ? 0.3 : 1; /* what they carry is held overhead and presses the hat flat */
      b.push(0, y, z, o.carry ? -mv * 0.13 : lean - mv * 0.06, 0, o.carry ? 0 : Math.sin(t * 2.6) * 0.02 + step * 0.05, k, k * flat, k).add('toque', paint('#ffffff', { rough: 0.55, coat: 0.35, soft: 0.6 })).pop(); }
    /* face */
    const lift = id === 'nimbus' ? -0.018 : 0;
    if (cat) {
      for (const s of [-1, 1]) {
        on(b, id, 0.52, s * 0.4, q => o.cheer ? q.add('lid', INK, 0, -0.012, 0.003, 0.036, 0.04, 0.036) : ((t + 0.4) % 3.7 < 0.12) ? q.add('pill', INK, 0, 0, 0, 0.015, 0.034, 0.015, 0, 0, Math.PI / 2) : q.add('ball', INK, 0, 0, 0, 0.034, 0.038, 0.02).add('dot', WHITE, 0.011, 0.014, 0.017, 0.011));
        for (const k of [0, 1]) on(b, id, 0.495 - k * 0.032, s * 0.86, q => q.add('pill', INK, 0, 0, 0.002, 0.008, 0.034, 0.008, 0, 0, Math.PI / 2 + s * (0.14 - k * 0.3)));
        on(b, id, 0.472, s * 0.6, q => q.add('dot', paint('#ff8a5c', { rough: 0.8, soft: 0.5 }), 0, 0, 0, 0.034, 0.02, 0.01));
        on(b, id, 0.482, s * 0.082, q => q.add('smile', INK, 0, 0.012, 0.003, 0.0215, 0.0215, 0.02));
      }
      on(b, id, 0.462, 0, q => { const m = o.cheer || o.work ? 1 : 0.02; q.add('ball', paint('#8e1f3c', { rough: 0.4, coat: 1 }), 0, 0, -0.002, 0.024 * m, 0.024 * m, 0.012 * m); });
    } else for (const s of [-1, 1]) {
      on(b, id, 0.33, s * 0.38, q => o.cheer ? q.add('lid', INK, 0, -0.01, 0.004, 0.045, 0.05, 0.045) : ((t + 0.4) % 3.7 < 0.12) ? q.add('pill', INK, 0, 0, 0, 0.018, 0.045, 0.018, 0, 0, Math.PI / 2) : q.add('ball', INK, 0, 0, 0, 0.05, 0.067, 0.028).add('dot', WHITE, 0.017, 0.026, 0.022, 0.017).add('dot', WHITE, -0.015, -0.024, 0.023, 0.008), lift);
      on(b, id, 0.255, s * 0.72, q => q.add('dot', BLUSH, 0, 0, 0, 0.055, 0.034, 0.014), lift);
    }
    if (!cat) on(b, id, 0.255, 0, q => o.cheer || o.work ? q.add('ball', paint('#8e1f3c', { rough: 0.4, coat: 1 }), 0, -0.005, 0, 0.042, 0.046, 0.018).add('dot', vinyl('#ff7f9c'), 0, -0.025, 0.012, 0.026, 0.016, 0.01) : q.add('smile', INK, 0, 0.015, 0.002, 0.045), lift);
    /* scarf in the player's colour */
    if (o.scarf && id === 'toasty') b.add(box(0.67, 0.09, 0.36, 0.035), cloth(o.scarf), 0, 0.135, 0).add(box(0.1, 0.17, 0.035, 0.015), cloth(o.scarf), 0.17, 0.04, -0.19, 1, 1, 1, 0.25 + mv * 0.5, -0.4, 0.15);
    else if (o.scarf) { const y = cat ? 0.395 : 0.135, r = profileAt(id, y)[0]; b.add('scarf', cloth(o.scarf), 0, y, 0, r - 0.005, cat ? 0.21 : 0.3, r - 0.005).add(box(0.1, 0.17, 0.035, 0.015), cloth(o.scarf), cat ? 0.1 : 0.17, y - 0.095, -r + 0.02, 1, 1, 1, 0.25 + mv * 0.5, -0.4, 0.15); }
    /* hands */
    const hand = vinyl(skin), k = 0.072;
    if (o.carry) for (const s of [-1, 1]) b.add('ball', hand, s * 0.27, HOLD[id] / BIG - 0.175, 0.1, k);
    else if (o.work) {
      const c = Math.sin(t * 22) * (o.work === 'chop' ? 0.12 : 0.07);
      if (o.work === 'roll') for (const s of [-1, 1]) b.add('ball', hand, s * 0.27, 0.71, 0.46 + c, k); else if (o.work === 'chop') b.add('ball', hand, -0.2, 0.56, 0.42, k).add('ball', hand, 0.17, 0.84 + c, 0.36, k); else b.add('ball', hand, -0.15, 0.5, 0.4, k).add('ball', hand, 0.16, 0.6 + c, 0.36, k);
      if (o.work === 'chop') b.push(0.15, 0.85 + c, 0.4, 0.25 - c * 2, 0, 0, 1.2).call(knife).pop();
      else if (o.work === 'roll') b.push(0, 0.7, 0.48 + c).call(pin, c * 14).pop();
      else b.add(box(0.13, 0.06, 0.09, 0.025), paint('#ffd84f', { rough: 0.95, layer: 'stone', scale: 3 }), 0.14, 0.55 + c, 0.44);
    } else if (o.cheer) for (const s of [-1, 1]) b.add('ball', hand, s * (cat ? 0.31 : 0.36), 0.46 + Math.sin(t * 9 + s) * 0.04, 0.08, k);
    else for (const s of [-1, 1]) b.add('ball', hand, s * (cat ? 0.29 : 0.355), cat ? 0.24 : 0.17, 0.05 - s * step * 0.16, k);
    b.pop();
  }

  /* ---------- kitchens ---------- */
  const LOOK = { /* floor texture, counter texture, wall colour, surroundings */
    ember: { floor: 'stone', top: 'ceramic', env: 'lava' }, treehouse: { floor: 'planks', top: 'wood', env: 'forest' }, pumpkin: { floor: 'planks', top: 'wood', env: 'farm' }, pond: { floor: 'moss', top: 'wood', env: 'pond' }, attic: { floor: 'planks', top: 'ceramic', env: 'toys' },
    clouds: { floor: 'ceramic', top: 'ceramic', env: 'clouds' }, hollow: { floor: 'stone', top: 'stone', env: 'mushrooms' }, rink: { floor: 'ice', top: 'ceramic', env: 'snow' }, comet: { floor: 'ceramic', top: 'ceramic', env: 'rooftops' }
  };
  const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function flame(b, t, s, i) { /* a small proud fire */
    for (const [x, z, k, f] of [[-0.2, 0.05, 0.62, 1.3], [0.2, 0.03, 0.68, 2.1], [0, -0.05, 1, 0]]) {
      const h = k * (1 + Math.sin(t * 11 + f * 5 + i) * 0.14), l = Math.sin(t * 8 + f + i) * 0.13;
      b.add('drop', glow('#ff4a12', 3.2), x * s, 0, z * s, 0.2 * k * s, 0.42 * h * s, 0.17 * k * s, 0, 0, l).add('drop', glow('#ffc13a', 5), x * s, 0.01, (z + 0.07) * s, 0.12 * k * s, 0.26 * h * s, 0.12 * k * s, 0, 0, l);
    }
    for (const q of [-1, 1]) b.add('dot', INK, q * 0.07 * s, 0.17 * s, 0.17 * s, 0.03 * s, 0.045 * s, 0.02 * s);
  }
  const BELT = paint('#fbfaf7', { rough: 0.6, coat: 0.2 });
  function station(b, g, t, th, look) {
    const { x, y: z } = t, open = !g.solid(g.tile(x, z + 1)), side = enamel(th.side), panel = enamel(mix(th.side, '#ffffff', 0.18)), top = paint(th.top, { rough: look.top === 'wood' ? 0.55 : 0.4, coat: look.top === 'wood' ? 0.35 : 0.7, layer: look.top, scale: 1, seed: x * 3 + z * 7 });
    b.push(x + 0.5, 0, z + 0.5);
    if (t.type === 'wall') {
      const c = ['#ff8f7f', '#ffd35c', '#7ccfc4', '#a58be0'][(x + z) % 4], m = look.env === 'toys' ? enamel(c) : paint(mix(th.side, '#ffffff', 0.2), { rough: 0.85, layer: 'stone', seed: z });
      b.add(box(0.98, 0.98, 0.98, 0.07), m, 0, 0.49, 0); if (look.env === 'toys') b.add('star', enamel('#fff8ea'), 0, 0.98, 0, 0.26, 0.26, 0.12, -Math.PI / 2).add('star', enamel('#fff8ea'), 0, 0.5, 0.48, 0.26, 0.26, 0.12);
      b.pop(); return;
    }
    if (t.type === 'bin') { /* an open square tub that takes up its whole tile, with rubbish at the bottom */
      const tub = enamel('#6f5bb5'), lip = enamel('#a48ae6'), low = 0.3, h = CH - low; b.add(box(0.98, low, 0.98, 0.03), tub, 0, low / 2, 0).add(box(0.9, 0.02, 0.9, 0.004), paint('#191026', { rough: 0.95 }), 0, low + 0.01, 0);
      for (const s of [-1, 1]) b.add(box(0.98, h, 0.06, 0.02), tub, 0, low + h / 2 - 0.01, s * 0.46).add(box(0.06, h, 0.98, 0.02), tub, s * 0.46, low + h / 2 - 0.01, 0).add(box(1, 0.08, 0.12, 0.03), lip, 0, CH, s * 0.44).add(box(0.12, 0.08, 1, 0.03), lip, s * 0.44, CH, 0);
      b.add('rock1', matte('#f4efe4'), -0.17, low + 0.07, -0.12, 0.13, 0.1, 0.12, 0, 1).add('rock2', matte('#d9cfe6'), 0.2, low + 0.06, 0.15, 0.12, 0.09, 0.11, 0, 2).add('ball', food('#f04a3c'), 0.17, low + 0.06, -0.17, 0.09, 0.08, 0.09).add('pill', paint('#e8c069', { rough: 0.6 }), -0.14, low + 0.05, 0.18, 0.045, 0.14, 0.045, 0, 0.6, Math.PI / 2);
      if (open) for (let i = -2; i < 3; i++) b.add(box(0.05, 0.36, 0.03, 0.012), lip, i * 0.17, 0.27, 0.485);
      b.pop(); return;
    }
    if (t.type === 'sink') { /* a washing-up sink: a deep steel basin under a tall tap on the left, a rack for clean plates on the right.
         Water and dirty plates are in it only while there is something to wash: see World.furnish */
      const blue = enamel('#8fcdf8'), deep = enamel('#3d8fd6'), steel = metal('#e6ecf6'), inside = paint('#aebccb', { rough: 0.35, coat: 0.6 }), white = enamel('#ffffff'), low = CH - 0.36, h = CH - low;
      b.add(box(0.96, low, 0.94, 0.03), deep, 0, low / 2, 0).add(box(0.6, 0.02, 0.72, 0.004), inside, -0.15, low + 0.01, 0.06);
      b.add(box(0.05, h, 0.94, 0.012), inside, -0.45, low + h / 2 - 0.02, 0).add(box(0.6, h, 0.05, 0.012), inside, -0.15, low + h / 2 - 0.02, 0.43).add(box(0.6, h, 0.05, 0.012), inside, -0.15, low + h / 2 - 0.02, -0.3).add(box(0.36, h - 0.04, 0.94, 0.02), deep, 0.31, low + h / 2 - 0.02, 0).add(box(0.64, h - 0.03, 0.03, 0.006), deep, -0.165, low + h / 2 - 0.02, 0.458).add(box(0.03, h - 0.03, 0.94, 0.006), deep, -0.468, low + h / 2 - 0.02, 0).add(box(0.03, h, 0.72, 0.008), inside, 0.125, low + h / 2 - 0.02, 0.06).add(box(0.62, h - 0.04, 0.17, 0.02), deep, -0.17, low + h / 2 - 0.02, -0.4);
      b.add('disc', steel, -0.15, low + 0.022, 0.08, 0.085, 0.012, 0.085).add('disc', paint('#3b4454', { rough: 0.8 }), -0.15, low + 0.03, 0.08, 0.05, 0.012, 0.05); /* the plug hole */
      b.add(box(1, 0.08, 0.21, 0.03), blue, 0, CH - 0.02, -0.395).add(box(1, 0.08, 0.1, 0.03), blue, 0, CH - 0.02, 0.45).add(box(0.09, 0.08, 0.98, 0.03), blue, -0.455, CH - 0.02, 0).add(box(0.39, 0.08, 0.98, 0.03), blue, 0.305, CH - 0.02, 0);
      for (let q = -3; q < 4; q++) b.add('pill', white, 0.31, CH + 0.025, q * 0.105 + 0.05, 0.012, 0.15, 0.012, 0, 0, Math.PI / 2); for (const q of [-1, 1]) b.add('pill', white, 0.31 + q * 0.145, CH + 0.035, 0.05, 0.014, 0.36, 0.014, Math.PI / 2);
      b.add('post', steel, -0.15, CH, -0.39, 0.035, 0.42, 0.035).add('pill', steel, -0.15, CH + 0.42, -0.24, 0.036, 0.18, 0.036, Math.PI / 2).add('post', steel, -0.15, CH + 0.3, -0.08, 0.032, 0.12, 0.032); [['#f0503f', -0.31], ['#2f7fe0', 0.01]].forEach(([c, x]) => b.add('post', steel, x, CH, -0.39, 0.025, 0.08, 0.025).add('dot', enamel(c), x, CH + 0.1, -0.39, 0.05, 0.035, 0.05));
      b.add(box(0.15, 0.06, 0.1, 0.02), matte('#ffd84d'), 0.2, CH + 0.045, -0.4).add(box(0.15, 0.025, 0.1, 0.008), matte('#4fae5f'), 0.2, CH + 0.085, -0.4).add('post', enamel('#ff8fae'), 0.39, CH + 0.02, -0.4, 0.05, 0.14, 0.05).add('post', white, 0.39, CH + 0.16, -0.4, 0.02, 0.05, 0.02);
      if (open) b.add('disc', white, 0, 0.27, 0.475, 0.17, 0.02, 0.17, Math.PI / 2).add('disc', enamel('#2f5fe0'), 0, 0.27, 0.49, 0.13, 0.02, 0.13, Math.PI / 2).add('disc', white, 0, 0.27, 0.5, 0.085, 0.02, 0.085, Math.PI / 2);
      b.pop(); return;
    }
    const body = CH - (t.type === 'return' ? 0.1 : 0.06); b.add(box(0.96, body, 0.9, 0.04), side, 0, body / 2, -0.01);
    if (open && t.type !== 'oven') b.add(box(0.74, 0.3, 0.05, 0.02), panel, 0, 0.25, 0.43).add('dot', metal('#ffcf5c'), 0, 0.33, 0.475, 0.04);
    if (t.type !== 'crate' && t.type !== 'belt' && t.type !== 'hatch' && t.type !== 'return') b.add(box(1, 0.09, 1, 0.03), top, 0, CH - 0.045, 0);
    if (t.type === 'board') b.add(box(0.76, 0.05, 0.6, 0.022), paint('#e6a867', { rough: 0.6, coat: 0.25, layer: 'wood', scale: 1.3, seed: x + z }), 0, CH + 0.025, 0);
    if (t.type === 'mixer') { /* a stand mixer without its whisk, which turns: see World.furnish */
      const m = enamel('#ff8fa8'); b.add(box(0.8, 0.05, 0.86, 0.02), m, 0, CH + 0.02, 0).add(box(0.24, 0.46, 0.16, 0.05), m, 0, CH + 0.26, -0.37).add('pill', m, 0, CH + 0.58, -0.17, 0.17, 0.25, 0.13, Math.PI / 2).add('thin', enamel('#ffffff'), 0, CH + 0.69, -0.2, 0.07, 0.3, 0.07).add('disc', metal('#dfe6f5'), 0, CH + 0.44, 0.0, 0.055, 0.04, 0.055).add('dot', metal('#ffcf5c'), 0.12, CH + 0.56, -0.2, 0.035);
    }
    if (t.type === 'oven') { /* a red cooker. Its window slopes towards the camera and has no glass, so the tray inside is in full view */
      const red = enamel('#e2503f'), cream = enamel('#fff1dc'), steel = metal('#dfe4f0'), dark = paint('#3a2a36', { rough: 0.7 }), slope = Math.atan2(0.4, 0.64), long = Math.hypot(0.4, 0.64);
      b.add(box(0.96, 0.02, 0.96, 0.008), dark, 0, CH + 0.01, 0).add(box(0.98, 0.54, 0.06, 0.025), red, 0, CH + 0.27, -0.46); for (const q of [-1, 1]) b.add('prism:0.07,-0.47,0,0.48,0,0.48,0.1,-0.16,0.5,-0.47,0.5', red, q * 0.455, CH, 0).add('pill', red, q * 0.455, CH + 0.305, 0.16, 0.085, long / 2 - 0.02, 0.05, Math.PI / 2 + slope);
      b.add(box(0.99, 0.12, 0.34, 0.04), red, 0, CH + 0.485, -0.31).add(box(0.88, 0.1, 0.26, 0.03), cream, 0, CH + 0.51, -0.31).add(box(0.98, 0.1, 0.06, 0.025), red, 0, CH + 0.05, 0.475).add('pill', steel, 0, CH + 0.1, 0.53, 0.05, 0.36, 0.05, 0, 0, Math.PI / 2); for (const q of [-0.3, 0.3]) b.add('dot', steel, q, CH + 0.09, 0.505, 0.03, 0.03, 0.04);
      for (const q of [-0.34, -0.13]) b.add('post', enamel('#e2503f'), q, CH + 0.55, -0.3, 0.068, 0.045, 0.068).add(box(0.02, 0.015, 0.09, 0.005), cream, q, CH + 0.598, -0.29, 1, 1, 1, 0, q * 3); b.add(box(0.34, 0.025, 0.15, 0.01), dark, 0.22, CH + 0.562, -0.3); for (const q of [0, 1, 2]) b.add(box(0.05, 0.012, 0.08, 0.004), glow('#8dffb0', 1.3), 0.13 + q * 0.09, CH + 0.575, -0.3);
      if (open) b.add(box(0.86, 0.42, 0.05, 0.03), red, 0, 0.28, 0.43).add(box(0.62, 0.2, 0.03, 0.02), dark, 0, 0.23, 0.45).add(box(0.56, 0.14, 0.03, 0.015), glow('#ff8a3a', 0.8), 0, 0.23, 0.455).add('pill', steel, 0, 0.42, 0.5, 0.045, 0.32, 0.045, 0, 0, Math.PI / 2);
    }
    if (t.type === 'hatch') { /* the serving belt, turned so that it runs along +x: over the counter and out past the edge, through a gate at its end */
      const out = root.MSC.Rules.BELT_OUT, L = 1 + out, mid = out / 2, end = 0.44 + out, yellow = enamel('#ffcf4d'), purple = enamel('#8a5cf0');
      b.push(0, 0, 0, 0, Math.atan2(-t.dir[1], t.dir[0])).add(box(L, 0.06, 1, 0.002), BELT, mid, CH - 0.04, 0).add(box(out, 0.1, 0.94, 0.03), purple, 0.5 + mid, CH - 0.14, 0).add(box(0.12, 0.09, 1, 0.03), yellow, 0.46 + out, CH - 0.06, 0);
      [-1, 1].forEach((s, i) => { if (!t.rail[i]) return; b.add(box(L, 0.13, 0.08, 0.02), yellow, mid, CH - 0.015, s * 0.46).add(box(0.1, 0.5, 0.1, 0.03), purple, end, CH + 0.22, s * 0.44).add('post', purple, end - 0.1, 0.06, s * 0.36, 0.05, CH - 0.2, 0.05); });
      b.add(box(0.14, 0.14, 1, 0.04), purple, end, CH + 0.5, 0); for (let i = 0; i < 5; i++) b.add(box(0.02, 0.15, 0.18, 0.006), cloth(i % 2 ? '#ffffff' : '#ff8fae'), end - 0.02, CH + 0.36, (i - 2) * 0.19); b.add('star', glow('#ffd56a', 2.2), end, CH + 0.66, 0, 0.12);
      b.pop();
    }
    if (t.type === 'return') b.add('holed', enamel('#8fcdf8'), 0, CH, 0).add('dishwell', enamel('#3d8fd6'), 0, CH, 0).add('thin', enamel('#ffffff'), 0, CH + 0.012, 0, 0.405, 0.3, 0.405); /* blue like the sink, with a plate-shaped hollow */
    if (t.type === 'crate') {
      const w = paint('#b87843', { rough: 0.7, layer: 'wood', coat: 0.1, seed: x }), w2 = paint('#d39a5e', { rough: 0.7, layer: 'wood', coat: 0.1, seed: x + 3 });
      b.add(box(0.9, 0.06, 0.9, 0.02), w, 0, CH - 0.05, 0); for (const s of [-1, 1]) b.add(box(0.94, 0.2, 0.07, 0.02), w2, 0, CH + 0.05, s * 0.44).add(box(0.07, 0.2, 0.9, 0.02), w, s * 0.44, CH + 0.05, 0);
      /* one of its kind on every crate, as big as fits, leaning back a little to show its face */
      b.push(0, CH - 0.01, 0.1, -0.3, 0, 0, { flour: 1.45, milk: 1.45, cream: 1.45, butter: 1.75, cheese: 1.4, choc: 1.6 }[t.crate] || 1.6).call(ingredient, { type: t.crate }).pop();
    }
    if (t.type === 'belt') { const along = t.dir[0] !== 0; b.add(box(along ? 1 : 0.86, 0.06, along ? 0.86 : 1, 0.002), BELT, 0, CH - 0.04, 0); for (const s of [-1, 1]) b.add(box(along ? 1 : 0.08, 0.12, along ? 0.08 : 1, 0.02), enamel('#ff9f6e'), along ? 0 : s * 0.46, CH - 0.02, along ? s * 0.46 : 0); }
    b.pop();
  }
  function kitchen(b, g) {
    const th = g.level.theme, look = LOOK[g.level.stage] || LOOK.treehouse, ice = look.floor === 'ice';
    for (const t of g.tiles) {
      if (t.type === 'void') continue;
      const c = th.floor[(t.x + t.y) % 2], edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => { const n = g.tile(t.x + d[0], t.y + d[1]); return !n || n.type === 'void'; });
      b.add(box(0.99, 0.14, 0.99, ice ? 0.015 : 0.03), paint(c, { rough: ice ? 0.16 : 0.62, coat: ice ? 1 : look.floor === 'ceramic' ? 0.7 : look.floor === 'planks' ? 0.3 : 0, layer: look.floor, scale: look.floor === 'ceramic' ? 1 : 0.7, seed: t.x * 5 + t.y * 11 }), t.x + 0.5, -0.07, t.y + 0.5);
      b.add(box(1, 0.4, 1, 0.06), paint(mix(th.side, '#2a1a3a', 0.35), { rough: 0.8, layer: look.env === 'clouds' ? 'smooth' : look.env === 'pond' || look.env === 'forest' ? 'wood' : 'stone', seed: t.x + t.y }), t.x + 0.5, -0.34, t.y + 0.5);
      const deep = 0.5 + seeded(t.x * 9 + t.y) * 0.9;
      if (!edge && ['forest', 'clouds', 'rooftops'].includes(look.env)) b.add('ball', paint(mix(th.side, '#1c1230', 0.55), { rough: 0.95, layer: 'stone', scale: 0.6, seed: t.x }), t.x + 0.5, -0.25 - deep, t.y + 0.5, 0.8, deep, 0.8);
      if (g.solid(t)) station(b, g, t, th, look);
    }
    /* lanterns on the back corners */
    for (const [x, z] of lanterns(g)) b.push(x, 0, z).add('post', metal('#6d5a94'), 0, -0.3, 0, 0.045, 1.75, 0.045).add('disc', metal('#6d5a94'), 0, 1.42, 0, 0.13, 0.05, 0.13).add('ball', glow('#ffb347', 4.5), 0, 1.6, 0, 0.12, 0.15, 0.12).add('cone', metal('#6d5a94'), 0, 1.72, 0, 0.16, 0.14, 0.16).pop();
  }
  const lanterns = g => [[-0.35, -0.3], [g.w + 0.35, -0.3], [-0.35, g.h + 0.3], [g.w + 0.35, g.h + 0.3]];
  const puff = (b, x, y, z, s, m, n) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + n, r = i ? 0.75 : 0; b.add('ball', m, x + Math.sin(a) * r * s, y + (i ? -0.12 : 0.14) * s, z + Math.cos(a) * r * s * 0.8, s * (0.62 + seeded(n + i) * 0.28), s * (0.5 + seeded(n + i + 9) * 0.2), s * 0.62); } };
  function toadstool(b, x, y, z, s, c, lit) { b.push(x, y, z, 0, x, 0, s).add('sack', paint('#f3e6d2', { rough: 0.8, soft: 0.4, layer: 'skin' }), 0, 0, 0, 0.32, 1, 0.32).add('cap', lit ? paint(c, { rough: 0.4, coat: 1, soft: 0.6, glow: 0.35 }) : food(c), 0, 0.95, 0, 1, 0.95, 1); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.4 + (i % 3) * 0.2; b.add('dot', lit ? glow('#ffe9ff', 1.6) : food('#fff6e6'), Math.sin(a) * r, 1.72 - r * r * 0.72, Math.cos(a) * r, 0.11, 0.05, 0.11); } b.pop(); }
  function platform(b, p, kind, t) {
    b.push(p.x + p.w / 2, Math.sin(t * 2 + p.bx) * 0.02 - 0.03, p.y + p.h / 2);
    if (kind === 'water') { b.add('disc', paint('#4fbf78', { rough: 0.45, coat: 0.8, soft: 0.3, layer: 'skin' }), 0, -0.09, 0, p.w * 0.54, 0.09, p.h * 0.54).add('thin', paint('#8fe0a0', { rough: 0.5, coat: 0.6 }), 0, 0, 0, p.w * 0.5, 0.6, p.h * 0.5); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add('pill', paint('#8fe0a0', { rough: 0.5 }), Math.sin(a) * p.w * 0.25, 0, Math.cos(a) * p.h * 0.25, 0.03, p.w * 0.19, 0.012, Math.PI / 2, a); } }
    else if (kind === 'sky') { const c = paint('#ffffff', { rough: 1, soft: 1, kind: 'cloud' }); b.add('disc', c, 0, -0.16, 0, p.w * 0.52, 0.16, p.h * 0.52); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add('ball', c, Math.sin(a) * p.w * 0.43, -0.12, Math.cos(a) * p.h * 0.43, 0.32, 0.17, 0.28); } }
    else if (kind === 'lava') { const s = paint('#6d5560', { rough: 0.8, layer: 'stone', scale: 0.7 }); b.add(box(p.w * 0.98, 0.2, p.h * 0.98, 0.09), s, 0, -0.1, 0).add('rock1', s, 0, -0.3, 0, p.w * 0.46, 0.22, p.h * 0.46).add(box(p.w * 0.72, 0.03, p.h * 0.72, 0.012), paint('#8d7280', { rough: 0.85, layer: 'stone', scale: 0.7 }), 0, 0.005, 0); }
    else b.add(box(p.w, 0.16, p.h, 0.07), enamel('#ffb93a'), 0, -0.08, 0).add('star', paint('#fff0b0', { rough: 0.3, coat: 1, glow: 0.5 }), 0, 0, 0, 0.5, 0.5, 0.1, -Math.PI / 2).add('drop', glow('#ffb347', 3), -0.3, -0.12, 0, 0.12, 0.3 + Math.sin(t * 20) * 0.05, 0.12, Math.PI).add('drop', glow('#ffb347', 3), 0.3, -0.12, 0, 0.12, 0.3 + Math.cos(t * 23) * 0.05, 0.12, Math.PI);
    b.pop();
  }

  /* the little island on the title screen */
  function island(b) {
    b.add('disc', paint('#5fae62', { rough: 0.9, layer: 'moss', scale: 0.8, soft: 0.3 }), 0, -0.3, 0, 5.7, 0.3, 2.7);
    for (const [y, r, h] of [[-0.85, 5.3, 0.75], [-1.7, 3.9, 0.95], [-2.6, 2.3, 1]]) b.add('ball', paint('#7a5560', { rough: 0.9, layer: 'stone', scale: 0.6 }), 0, y, 0, r, h, r * 0.46);
    b.push(0, 0, -0.75, 0, 0, 0, 2.6).call(plate, ['sponge', 'cream', 'berry:chop']).pop();
    for (const [x, z, s, f, r] of [[-3.5, -0.7, 2, 'flour', 0.4], [3.6, -0.8, 2.3, 'cream', -0.3], [-2.2, -1.3, 1.9, 'milk', 0.2], [2.1, -1.35, 1.8, 'berry', -0.2]]) b.push(x, 0, z, 0, r, 0, s).call(raw[f]).pop();
    b.push(-5.2, 0, 0.1, 0, 0, 0, 1.3).add('post', metal('#6d5a94'), 0, 0, 0, 0.045, 1.2, 0.045).add('ball', glow('#ffb347', 5), 0, 1.3, 0, 0.13, 0.16, 0.13).pop();
    b.push(5.2, 0, 0.1, 0, 0, 0, 1.3).add('post', metal('#6d5a94'), 0, 0, 0, 0.045, 1.2, 0.045).add('ball', glow('#ffb347', 5), 0, 1.3, 0, 0.13, 0.16, 0.13).pop();
    const c = paint('#d9cdf5', { rough: 1, soft: 1, kind: 'cloud' });
    for (let i = 0; i < 46; i++) { const a = i / 46 * TAU * 5.3, r = 7 + i * 0.75; puff(b, Math.sin(a) * r, -4.2 - seeded(i) * 1.6 - r * 0.03, Math.cos(a) * r, 1.8 + r * 0.09, c, i); }
  }

  root.MSC = root.MSC || {};
  root.MSC.Models = { rbox, sculpt, shape, coarse, clay, tube, spline, BLUSH, Parts, STRIDE, CH, mesh, box, paint, enamel, glow, metal, cloth, vinyl, INK, WHITE, item, itemState, ingredient, plate, chef, SPIRITS: Object.keys(SKIN), BIG, HOLD, flame, kitchen, lanterns, platform, island, raw, baked, pancakes, chopped, knife, pin, LOOK, finish, grid, lathe, define: (name, m) => { m.name = name; m.own = true; cache.set(name, m); return m; }, face, food, matte, toadstool, puff, lin, mul, ident, trs, mix, seeded, LAYER };
})(typeof window !== 'undefined' ? window : globalThis);
