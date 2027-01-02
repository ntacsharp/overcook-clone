/* Bakery Rush - how to make a dish, drawn by hand like a treasure map: a trail winds from step to step, and the X is the serving belt. */
(function (root) {
  'use strict';
  const { Data, Art, Render } = root.MSC, { INK, TAU } = Art;
  const WIDE = 1600, HIGH = 1060;
  const SEPIA = '#4b2c20', TRAIL = '#b8402e', HAND = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive';

  /* What to do, in order. from: what goes in, to: what comes out. The steps of the bake make one line and end on a plate;
     toppings (side) join it there */
  function steps(recipe) {
    const base = recipe.parts.find(p => Data.BAKES[p]), bake = Data.BAKES[base], mix = bake.from, list = [];
    list.push({ at: 'mixer', title: 'Mix', hint: ['All in one bowl.', 'It mixes by itself.'], from: Data.MIXES[mix].map(type => ({ type })), to: { type: mix } });
    if (bake.rolled) list.push({ at: 'board', title: 'Roll flat', hint: ['Put it on a board,', 'press {use}.'], from: [{ type: mix }], to: { type: mix, chopped: true } });
    list.push({ at: 'oven', title: 'Bake', hint: ['On the tray. Take it', 'out before it burns!'], from: [list[list.length - 1].to], to: { bake: base } });
    const toppings = recipe.parts.filter(p => p !== base).map(p => { const [type, chop] = p.split(':'); return { type, chopped: !!chop }; });
    for (const q of toppings.filter(q => q.chopped)) list.push({ at: 'board', side: true, title: 'Chop', hint: ['Put it on a board,', 'press {use}.'], from: [{ type: q.type }], to: q });
    const loose = toppings.filter(q => !q.chopped);
    list.push({ at: 'plate', title: 'Plate it', hint: toppings.length ? ['Toppings go on', 'in any order.'] : ['Put it on', 'a clean plate.'], from: [{ bake: base }, ...toppings], loose, to: { dish: recipe.parts } });
    list.push({ at: 'hatch', title: 'Serve', hint: ['Put the plate on', 'the white belt.'], from: [{ dish: recipe.parts }] });
    return list;
  }
  const nameOf = q => q.type ? Data.INGREDIENTS[q.type].name : '';
  /* the same page in words, for those who cannot see the drawing */
  const words = (recipe, use) => recipe.name + '. ' + steps(recipe).map((s, i) => (i + 1) + ', ' + s.title + (s.from.some(nameOf) ? ' ' + s.from.map(nameOf).filter(Boolean).join(' and ') : '') + ': ' + s.hint.join(' ').replace('{use}', use)).join(' ');

  /* Where everything goes. Numbers only, so that it can be checked without a canvas. The trail runs along the top, round the right
     edge, and back to the X at the bottom left; toppings join it at the plate from below */
  function layout(recipe) {
    const list = steps(recipe), line = list.filter(s => !s.side), rolled = line.length > 4, things = [], trails = [], stations = [], no = s => list.indexOf(s) + 1;
    const at = rolled ? [[500, 410], [890, 310], [1310, 365], [925, 695], [300, 800]] : [[700, 365], [1290, 350], [925, 695], [300, 800]], n = at.length;
    line.forEach((s, i) => stations.push({ s, no: no(s), x: at[i][0], y: at[i][1] }));
    const from = line[0].from, start = { x: 185, y: 330, r: from.length > 2 ? 142 : 118 };
    from.forEach((q, i) => { const u = (from.length > 2 ? [-90, 30, 150][i] : [160, -20][i]) * Math.PI / 180, r = from.length > 2 ? 74 : 56; things.push({ q, x: start.x + Math.cos(u) * r, y: start.y + Math.sin(u) * r, size: from.length > 2 ? 112 : 128 }); });
    /* a trail from a to b, bent by c and d. What is carried along it lies beside it, `off` away to its left */
    const go = (a, c, d, b, q, off = 0, u = 0.5) => { trails.push([a, c, d, b]); if (q) { const [x, y, dx, dy] = along([a, c, d, b], u); things.push({ q, x: x + dy * off, y: y - dx * off, size: q.dish ? 120 : 96 }); } };
    const [m, r] = at, k = at[n - 3], p = at[n - 2], e = at[n - 1];
    if (rolled) {
      go([start.x + start.r + 8, 300], [350, 250], [400, 300], [m[0] - 92, m[1] - 20]);
      go([m[0] + 90, m[1] + 15], [650, 470], [720, 420], [r[0] - 92, r[1] + 20], line[0].to, 62, 0.45);
      go([r[0] + 92, r[1] - 15], [1060, 210], [1140, 260], [k[0] - 92, k[1] - 25], line[1].to, -62, 0.45);
    } else {
      go([start.x + start.r + 8, 320], [400, 430], [500, 420], [m[0] - 92, m[1] + 15]);
      go([m[0] + 92, m[1] - 15], [900, 190], [1040, 260], [k[0] - 92, k[1] - 15], line[0].to, -66);
    }
    go([k[0] + 92, k[1] + 10], [1580, 400], [1560, 660], [p[0] + 96, p[1] - 30], line[n - 3].to, 66, 0.72);
    go([p[0] - 92, p[1] - 15], [690, 560], [560, 860], [e[0] + 145, e[1] - 20], line[n - 2].to, -76, 0.45);
    const side = list.find(s => s.side), { loose } = line[n - 2];
    if (side) { const x = 1235, y = 850; stations.push({ s: side, no: no(side), x, y }); things.push({ q: side.from[0], x: 1470, y: 800, size: 124, name: true }); go([1402, 850], [1385, 875], [1365, 880], [x + 92, y + 15]); go([x - 92, y + 5], [1110, 925], [1055, 890], [p[0] + 124, p[1] + 52], side.to, 66, 0.45); }
    loose.forEach(q => { things.push({ q, x: 700, y: 900, size: 124, name: true }); go([768, 890], [815, 885], [790, 800], [p[0] - 92, p[1] + 48]); });
    return { list, stations, things, trails, start, bare: !side };
  }
  /* a point of a curve, and the way it goes there */
  function along([a, c, d, b], u) { const v = 1 - u, f = i => v * v * v * a[i] + 3 * v * v * u * c[i] + 3 * v * u * u * d[i] + u * u * u * b[i], g = i => 3 * v * v * (c[i] - a[i]) + 6 * v * u * (d[i] - c[i]) + 3 * u * u * (b[i] - d[i]), l = Math.hypot(g(0), g(1)) || 1; return [f(0), f(1), g(0) / l, g(1) / l]; }

  /* one piece of this kitchen standing alone, with the tools and the tray that belong to it */
  function alone(game, recipe, s) {
    const at = s.at === 'plate' ? 'counter' : s.at, real = game.tiles.find(t => t.type === at && (at !== 'counter' || !t.item)) || game.tiles.find(t => t.type === at) || { type: at, dir: [0, 1], rail: [true, true] };
    const t = { ...real, x: 20, y: 20, /* the lamps at the corners stay out of sight */ item: at === 'mixer' ? { kind: 'bowl', contents: [], state: 'empty', prog: 0 } : at === 'oven' ? { kind: 'tray', contents: [], state: 'empty', prog: 0 } : at === 'counter' ? { kind: 'plate', parts: recipe.parts } : null, fire: 0, prog: 0, dirty: 0, clean: 0 };
    if (at === 'hatch') Object.assign(t, { dir: [1, 0], rail: [true, true] });
    /* a board shows the one tool this step needs */
    const tool = new Set(at === 'board' ? [s.to.type === 'dough' ? 'crust' : s.to.type === 'pastry' ? 'shell' : s.to.type + ':chop'] : []);
    return [Object.create(game, { tiles: { value: [t] }, tile: { value: () => undefined }, menuParts: { value: tool }, embers: { value: [] }, platforms: { value: [] }, w: { value: 40 }, h: { value: 40 } }), t];
  }

  const line = (c, w, col, ...p) => Art.stroke(c, col, w, q => { q.moveTo(...p[0]); for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], [X, Y] = p[i]; if (i < p.length - 1) q.quadraticCurveTo(X, Y, (X + p[i + 1][0]) / 2, (Y + p[i + 1][1]) / 2); else q.lineTo(X, Y); } });
  /* dashes of uneven length, then an arrowhead in two strokes */
  function trail(c, t) {
    const P = Array.from({ length: 81 }, (_, i) => along(t, i / 80)); let run = 0, on = true, left = 26, from = P[0];
    const flush = to => { if (on) line(c, 9, TRAIL, from, to); };
    for (let i = 1; i < P.length - 3; i++) { run += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (run < left) continue; flush(P[i]); on = !on; from = P[i]; run = 0; left = on ? 22 + (i * 7) % 11 : 17; }
    const [x, y, dx, dy] = P[80]; line(c, 9, TRAIL, [x - dx * 24, y - dy * 24], [x, y]); for (const q of [-1, 1]) line(c, 9, TRAIL, [x - dx * 27 - dy * 20 * q, y - dy * 27 + dx * 20 * q], [x, y]);
  }
  const wheat = (c, x, y, k) => { c.save(); c.translate(x, y); c.scale(k, k); for (const [q, h] of [[-16, 40], [0, 54], [16, 42]]) { line(c, 3, SEPIA, [q * 0.4, 0], [q * 0.7, -h * 0.5], [q, -h]); for (let i = 0; i < 3; i++) for (const e of [-1, 1]) Art.blob(c, q + e * 5, -h + i * 10, 4.5, 6.5, '#e9b949', 2); } c.restore(); };
  /* little things in the empty corners, as on any good map */
  function doodles(c, bare) {
    /* a compass with a whisk for a needle */
    c.save(); c.translate(112, 590); c.lineCap = 'round'; for (const r of [56, 48]) Art.stroke(c, SEPIA, 3, q => q.arc(0, 0, r, 0, TAU)); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); Art.path(c, q => { q.moveTo(0, -44); q.lineTo(9, -9); q.lineTo(0, 0); q.closePath(); }, '#c9534a', 2.5); Art.path(c, q => { q.moveTo(0, -44); q.lineTo(-9, -9); q.lineTo(0, 0); q.closePath(); }, '#f6e3b8', 2.5); c.restore(); } c.restore();
    write(c, 'N', 112, 514, 26);
    for (const [x, y, k] of [[1120, 108, 1.1], [1178, 129, 0.85], [1070, 138, 0.75]]) { c.save(); c.translate(x, y); c.scale(k, k); Art.path(c, q => { q.moveTo(-34, 22); q.quadraticCurveTo(-14, -34, 0, -34); q.quadraticCurveTo(16, -32, 36, 22); }, '#fdf6e4', 4); line(c, 3, SEPIA, [-12, -12], [-4, -4], [3, -14], [12, -5]); c.restore(); } /* hills of flour */
    wheat(c, 480, 1012, 0.9); wheat(c, 536, 1016, 0.7); wheat(c, 88, 1004, 0.9); wheat(c, 1512, 990, 0.9);
    if (!bare) return;
    /* nothing to chop: our bus comes along the road */
    c.save(); c.translate(1260, 850); c.scale(1.4, 1.4);
    line(c, 4, SEPIA, [-172, 74], [-90, 66], [0, 70], [90, 76], [176, 66]); for (const x of [-120, -60, 0, 60, 120]) line(c, 4, '#c79a5b', [x - 12, 88], [x + 12, 88]);
    for (const [x, y, r] of [[-128, 50, 13], [-150, 38, 9], [-164, 54, 7]]) Art.blob(c, x, y, r, r * 0.85, '#fdf6e4', 3); /* flour dust */
    c.rotate(-0.03); const box = (x, y, w, h, r, f) => Art.path(c, q => q.roundRect(x, y, w, h, r), f, 4.5);
    box(-98, 2, 196, 50, 16, '#9a68cf'); box(-92, -48, 184, 56, 18, '#fff3dc'); box(-98, -62, 196, 20, 10, '#ff8fae'); box(-98, 2, 196, 9, 4, '#fff3dc');
    for (const x of [-78, -32]) box(x, -34, 38, 28, 6, '#a9d6e2'); box(56, -36, 32, 32, 7, '#a9d6e2');
    for (let i = 0; i < 4; i++) Art.path(c, q => { q.moveTo(10 + i * 10, -38); q.lineTo(20 + i * 10, -38); q.lineTo(20 + i * 10, -24); q.quadraticCurveTo(15 + i * 10, -17, 10 + i * 10, -24); q.closePath(); }, i % 2 ? '#fff3dc' : '#ff8fae', 2.5); /* the awning */
    for (const x of [64, 84]) Art.blob(c, x, 22, 3.6, 4.6, SEPIA, 0); Art.stroke(c, SEPIA, 3, q => q.arc(74, 25, 6, 0.3, Math.PI - 0.3)); Art.blob(c, 100, 34, 6, 7, '#ffd35c', 3);
    for (const x of [-56, 56]) { Art.blob(c, x, 52, 21, 21, '#5b4a66', 4.5); Art.star(c, x, 52, 11, '#ffd35c', 2.5); }
    line(c, 4, SEPIA, [0, -62], [0, -78]); Art.path(c, q => { q.arc(0, -96, 18, 0.6, TAU - 0.9); q.quadraticCurveTo(-6, -98, 15, -86); q.closePath(); }, '#ffd35c', 4);
    c.restore();
  }
  function write(c, s, x, y, size, col = SEPIA, align = 'center', tilt = 0) { c.save(); c.translate(x, y); c.rotate(tilt); c.font = '700 ' + size + 'px ' + HAND; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 0, 0); const w = c.measureText(s).width; c.restore(); return w; }

  /* smooth noise that repeats every 256 steps */
  const SIDE = 256; let cloud = null;
  function noise() {
    if (cloud) return cloud; const out = new Float32Array(SIDE * SIDE), rnd = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, soft = u => u * u * (3 - 2 * u);
    for (const [cell, w] of [[64, 0.5], [32, 0.3], [16, 0.2]]) { const n = SIDE / cell; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const X = Math.floor(x / cell), Y = Math.floor(y / cell), u = soft(x / cell - X), v = soft(y / cell - Y), q = (i, j) => rnd((X + i) % n, (Y + j) % n, cell); out[y * SIDE + x] += w * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v); } }
    return cloud = out;
  }
  /* Turns a clean drawing into one made by hand: lines tremble, colours are washed on unevenly in slanted strokes, and below it
     lies old paper with folds and torn, browned edges. All pixels at once, when a page is opened */
  function age(c, W, H) {
    const k = W / WIDE, art = c.getImageData(0, 0, W, H), A = art.data, page = c.createImageData(W, H), P = page.data, N = noise(), at = (x, y) => N[((y | 0) & 255) * SIDE + ((x | 0) & 255)];
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const X = x / k, Y = y / k, big = at(X * 0.27 + 31, Y * 0.27 + 7), mid = at(X + 90, Y + 140), grain = at(X * 23.7 + Y * 7.1, Y * 29.3 + X * 3.3);
      const edge = Math.min(X, Y, WIDE - X, HIGH - Y) - 6 - at(X * 1.7, Y * 1.7) * 20; if (edge < 0) continue;
      /* paper */
      const fold = Math.min(Math.abs(X - 533 + big * 8), Math.abs(X - 1067 - big * 8), Math.abs(Y - 530 + big * 8)), burnt = Math.exp(-edge / 26) * 0.75, shade = 0.9 + big * 0.14 + (grain - 0.5) * 0.07 - (fold < 3 ? 0.06 : 0) - burnt * 0.5;
      let r = 246 * shade, g = (224 - burnt * 26) * shade, b = (177 - burnt * 52) * shade;
      /* the drawing, read from a little beside this spot */
      const sx = Math.round(x + (at(X * 1.3, Y * 1.3 + 50) - 0.5) * 15 * k), sy = Math.round(y + (at(X * 1.3 + 120, Y * 1.3) - 0.5) * 15 * k), q = sx < 0 || sy < 0 || sx >= W || sy >= H ? -1 : (sy * W + sx) * 4;
      if (q >= 0 && A[q + 3]) {
        const R = A[q], G = A[q + 1], B = A[q + 2], lum = (R * 0.3 + G * 0.59 + B * 0.11) / 255, ink = Math.max(0, Math.min(1, (0.42 - lum) * 6)), strokes = Math.max(0, Math.sin((X * 0.8 + Y) * 0.42 + mid * 9)) ** 3;
        const wash = A[q + 3] / 255 * (ink * (0.86 + grain * 0.14) + (1 - ink) * Math.max(0.35, 0.98 - mid * 0.34 - strokes * 0.3));
        /* dark violet outlines become brown ink */
        const f = 1 - ink, IR = R * f + (62 + R * 0.25) * ink, IG = G * f + (34 + G * 0.25) * ink, IB = B * f + (22 + B * 0.2) * ink, wet = f * 0.45;
        r += (IR * (1 - wet) + IR * r / 250 * wet - r) * wash; g += (IG * (1 - wet) + IG * g / 235 * wet - g) * wash; b += (IB * (1 - wet) + IB * b / 200 * wet - b) * wash;
      }
      P[o] = r; P[o + 1] = g; P[o + 2] = b; P[o + 3] = Math.min(1, edge / 1.5) * 255;
    }
    c.putImageData(page, 0, 0);
  }

  /* cv: a canvas, drawn to fill it. o: { game, use: what the Use key is called, head: a line above the name } */
  function draw(cv, recipe, o) {
    const c = cv.getContext('2d', { willReadFrequently: true }), { stations, things, trails, start, bare } = layout(recipe), k = cv.width / WIDE;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.scale(k, k); c.lineCap = c.lineJoin = 'round';
    const show = (q, x, y, z) => { c.save(); c.translate(x, y); c.scale(z * (q.dish ? 1 : 1.35), z * (q.dish ? 1 : 1.35)); if (q.dish) Art.plate(c, q.dish); else if (q.bake) Art.dish(c, [q.bake]); else Art.ingredient(c, q); c.restore(); };
    doodles(c, bare);
    write(c, o.head, 72, 56, 28, TRAIL, 'left'); const w = write(c, recipe.name, 70, 112, 64, SEPIA, 'left'); line(c, 5, TRAIL, [72, 162], [72 + w * 0.3, 154], [72 + w * 0.7, 167], [72 + w, 157]);
    /* where the trail begins: everything for the bowl, in one ring */
    c.fillStyle = 'rgba(150, 200, 214, .5)'; c.beginPath(); c.arc(start.x, start.y, start.r, 0, TAU); c.fill(); for (const d of [0, 5]) Art.stroke(c, SEPIA, 3, q => q.ellipse(start.x + d, start.y - d, start.r, start.r - d, 0.3, 0.2 * d, TAU + 0.2 * d - 0.3));
    for (const t of trails) trail(c, t);
    for (const s of stations) {
      const [g, t] = alone(o.game, recipe, s.s), serve = s.s.at === 'hatch', z = serve ? 118 : 142;
      if (serve) for (const q of [-1, 1]) line(c, 17, TRAIL, [s.x - 205, s.y - 42 * q], [s.x - 168, s.y + 4], [s.x - 125, s.y + 44 * q]);
      c.save(); c.translate(s.x, s.y); c.rotate((s.no % 2 - 0.5) * 0.07); c.scale(z, z); c.translate((serve ? -1 : -0.5) - 20 + (serve ? 0.15 : 0), -20.35); Render.station(c, g, t); c.restore();
      const size = 40, tw = (c.font = '700 ' + size + 'px ' + HAND, c.measureText(s.s.title).width), x = s.x - (tw + 62) / 2, y = s.y - (s.s.at === 'oven' ? 144 : 126); Art.blob(c, x + 25, y, 27, 26, '#f7c948', 4.5); write(c, String(s.no), x + 25, y + 1, 34); write(c, s.s.title, x + 62, y, size, SEPIA, 'left', -0.02);
      s.s.hint.forEach((h, i) => write(c, h.replace('{use}', o.use), s.x, s.y + 124 + i * 32, 25));
    }
    for (const q of things) { show(q.q, q.x, q.y, q.size); if (q.name) write(c, nameOf(q.q), q.x, q.y + 76, 27); }
    c.setTransform(1, 0, 0, 1, 0, 0); age(c, cv.width, cv.height);
  }
  root.MSC.Guide = { WIDE, HIGH, steps, words, layout, along, draw };
})(typeof window !== 'undefined' ? window : globalThis);
