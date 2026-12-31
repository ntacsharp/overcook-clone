/* Midnight Snack Club - all drawings. Units: 1 = one tile. Everything is vector, nothing is loaded. */
(function (root) {
  'use strict';
  const INK = '#3b2747';
  const TAU = Math.PI * 2;

  /* ---------- small helpers ---------- */
  function blob(c, x, y, rx, ry, fill, line) {
    c.beginPath();
    c.ellipse(x, y, rx, ry === undefined ? rx : ry, 0, 0, TAU);
    paint(c, fill, line);
  }
  function box(c, x, y, w, h, r, fill, line) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(c, fill, line);
  }
  function paint(c, fill, line) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.lineWidth = line === true ? 0.045 : line; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
  }
  function path(c, pts, fill, line) {
    c.beginPath();
    pts(c);
    paint(c, fill, line);
  }
  function stroke(c, color, width, pts) {
    c.beginPath();
    pts(c);
    c.lineWidth = width; c.strokeStyle = color; c.lineJoin = c.lineCap = 'round';
    c.stroke();
  }
  function star(c, x, y, r, fill, line, inner) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * (inner || 0.55) : r;
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
    paint(c, fill, line);
  }
  function heart(c, x, y, s, fill, line) {
    path(c, p => {
      p.moveTo(x, y + s * 0.8);
      p.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.8, y - s * 1.2, x, y - s * 0.4);
      p.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.2, x, y + s * 0.8);
      p.closePath();
    }, fill, line);
  }
  /* tiny happy face, used on food and appliances */
  function face(c, x, y, s, mood) {
    c.fillStyle = INK;
    if (mood === 'sleepy') {
      stroke(c, INK, s * 0.12, p => { p.arc(x - s * 0.4, y - s * 0.05, s * 0.14, 0.2, Math.PI - 0.2); });
      stroke(c, INK, s * 0.12, p => { p.arc(x + s * 0.4, y - s * 0.05, s * 0.14, 0.2, Math.PI - 0.2); });
    } else {
      blob(c, x - s * 0.4, y, s * 0.13, s * 0.17, INK);
      blob(c, x + s * 0.4, y, s * 0.13, s * 0.17, INK);
    }
    if (mood === 'worried') blob(c, x, y + s * 0.26, s * 0.12, s * 0.15, INK);
    else stroke(c, INK, s * 0.11, p => { p.arc(x, y + s * 0.1, s * 0.17, 0.2, Math.PI - 0.2); });
    c.globalAlpha *= 0.55;
    blob(c, x - s * 0.7, y + s * 0.2, s * 0.17, s * 0.11, '#ff7f9c');
    blob(c, x + s * 0.7, y + s * 0.2, s * 0.17, s * 0.11, '#ff7f9c');
    c.globalAlpha /= 0.55;
  }

  /* a word on a packet. Drawn large and shrunk, because letters smaller than a pixel do not work everywhere */
  function label(c, s, x, y, size, col) { c.save(); c.translate(x, y); c.scale(0.01, 0.01); c.font = '900 ' + size * 100 + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); }

  /* ---------- ingredients: raw, chopped or rolled, baked ---------- */
  const raw = {
    flour(c) {
      blob(c, 0, -0.18, 0.19, 0.12, '#ffffff', 0.04); path(c, p => { p.moveTo(-0.24, 0.26); p.lineTo(-0.23, -0.14); p.lineTo(0.23, -0.14); p.lineTo(0.24, 0.26); p.closePath(); }, '#d9a566', true); box(c, -0.25, -0.18, 0.5, 0.08, 0.03, '#efc68c', 0.03);
      box(c, -0.2, -0.07, 0.4, 0.29, 0.03, '#fffaf0'); label(c, 'FLOUR', 0, 0.005, 0.125, '#b5442f'); face(c, 0, 0.12, 0.13); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) blob(c, s * 0.165, 0.1 + i * 0.045, 0.018, 0.028, '#dc9a26');
    },
    egg(c) { path(c, p => { p.moveTo(0, -0.26); p.bezierCurveTo(0.15, -0.26, 0.21, -0.02, 0.21, 0.06); p.bezierCurveTo(0.21, 0.3, -0.21, 0.3, -0.21, 0.06); p.bezierCurveTo(-0.21, -0.02, -0.15, -0.26, 0, -0.26); }, '#ffe2c4', true); face(c, 0, 0.05, 0.17); },
    milk(c) {
      path(c, p => { p.moveTo(-0.19, -0.1); p.lineTo(-0.13, -0.24); p.lineTo(0.13, -0.24); p.lineTo(0.19, -0.1); p.closePath(); }, '#2f86e0', true); box(c, -0.14, -0.3, 0.28, 0.07, 0.02, '#ffffff', 0.035); box(c, -0.19, -0.1, 0.38, 0.37, 0.03, '#ffffff', true);
      blob(c, -0.14, 0.17, 0.045, 0.055, '#3a3142'); blob(c, 0.145, 0.08, 0.035, 0.05, '#3a3142'); box(c, -0.17, 0.215, 0.34, 0.04, 0.01, '#2f86e0'); label(c, 'MILK', 0, -0.03, 0.13, '#2f86e0'); face(c, 0, 0.1, 0.12);
    },
    butter(c) { box(c, -0.26, -0.1, 0.52, 0.28, 0.06, '#ffd84a', true); box(c, 0.07, -0.1, 0.19, 0.28, 0.05, '#7fb6f0', 0.03); face(c, -0.09, 0.03, 0.14); },
    berry(c) {
      path(c, p => { p.moveTo(0, 0.25); p.bezierCurveTo(-0.3, 0.05, -0.27, -0.16, 0, -0.14); p.bezierCurveTo(0.27, -0.16, 0.3, 0.05, 0, 0.25); }, '#ff5c7f', true);
      star(c, 0, -0.15, 0.13, '#69bd6b', 0.03, 0.4);
      for (const [x, y] of [[-0.15, -0.03], [0.15, -0.03], [0.07, 0.16], [-0.07, 0.16]]) blob(c, x, y, 0.014, 0.02, '#ffe08a');
      face(c, 0, 0.03, 0.15);
    },
    apple(c) { path(c, p => { p.moveTo(0, -0.12); p.bezierCurveTo(-0.16, -0.24, -0.33, -0.02, -0.2, 0.17); p.quadraticCurveTo(-0.1, 0.27, 0, 0.21); p.quadraticCurveTo(0.1, 0.27, 0.2, 0.17); p.bezierCurveTo(0.33, -0.02, 0.16, -0.24, 0, -0.12); }, '#9bd84e', true); stroke(c, '#7a4a2a', 0.05, p => { p.moveTo(0, -0.12); p.lineTo(0.03, -0.24); }); blob(c, 0.12, -0.21, 0.08, 0.04, '#5fb56a', 0.025); face(c, 0, 0.05, 0.18); },
    tomato(c) { blob(c, 0, 0.02, 0.25, 0.22, '#f4604f', true); blob(c, -0.1, -0.07, 0.05, 0.035, '#ffb3a3'); star(c, 0, -0.18, 0.12, '#5fb56a', 0.03, 0.4); face(c, 0, 0.05, 0.19); },
    choc(c) { box(c, -0.18, -0.25, 0.36, 0.5, 0.04, '#7a4429', true); for (const x of [-0.13, 0.02]) for (const y of [-0.21, -0.1]) box(c, x, y, 0.11, 0.08, 0.02, '#96593a'); box(c, -0.19, 0.01, 0.38, 0.24, 0.03, '#e8546e', 0.035); face(c, 0, 0.11, 0.14); },
    cream(c) { blob(c, 0, -0.08, 0.17, 0.09, '#fff', 0.04); blob(c, 0, -0.16, 0.11, 0.08, '#fff', 0.04); blob(c, 0, -0.23, 0.05, 0.05, '#fff', 0.035); box(c, -0.22, -0.05, 0.44, 0.3, 0.05, '#ff8fb2', true); label(c, 'CREAM', 0, 0.03, 0.12, '#ffffff'); face(c, 0, 0.13, 0.13); },
    cheese(c) { path(c, p => { p.moveTo(-0.27, 0.02); p.lineTo(0.2, -0.2); p.quadraticCurveTo(0.27, -0.1, 0.27, 0); p.lineTo(0.27, 0.2); p.lineTo(-0.27, 0.2); p.closePath(); }, '#ffcf45', true); stroke(c, '#e5a52a', 0.025, p => { p.moveTo(-0.25, 0.03); p.lineTo(0.26, 0.01); }); blob(c, 0.14, -0.07, 0.04, 0.03, '#e5a52a'); face(c, 0, 0.09, 0.15); },
    dough(c) { path(c, p => { p.moveTo(-0.26, 0.18); p.bezierCurveTo(-0.32, -0.26, 0.32, -0.26, 0.26, 0.18); p.quadraticCurveTo(0, 0.24, -0.26, 0.18); }, '#fbe6bd', true); face(c, 0, 0.04, 0.18); },
    pastry(c) { for (let i = 0; i < 4; i++) box(c, -0.24, 0.11 - i * 0.09, 0.48, 0.1, 0.03, i % 2 ? '#ffd873' : '#fff0c0', 0.035); face(c, 0, 0.02, 0.16); },
    batter(c) { path(c, p => { p.moveTo(-0.26, -0.07); p.bezierCurveTo(-0.24, 0.28, 0.24, 0.28, 0.26, -0.07); p.closePath(); }, '#ffb0c4', true); blob(c, 0, -0.07, 0.26, 0.09, '#ffe48c', 0.04); face(c, 0, 0.07, 0.17); },
    choux(c) { blob(c, 0, 0.1, 0.25, 0.13, '#ffd98a', true); blob(c, 0, -0.05, 0.17, 0.1, '#ffd98a', 0.04); blob(c, 0.01, -0.17, 0.09, 0.08, '#ffd98a', 0.04); face(c, 0, 0.1, 0.15); }
  };
  const PIECE = { tomato: ['#f4604f', '#ff9483'], berry: ['#ff5c7f', '#ffa9bb'], apple: ['#9bd84e', '#fff6d0'], choc: ['#7a4429', '#a5673f'] };
  function chopped(c, type) {
    if (type === 'dough') { blob(c, 0, 0.03, 0.29, 0.2, '#fbe6bd', true); blob(c, 0, 0.02, 0.22, 0.14, '#fff2d4'); return; }
    if (type === 'pastry') { box(c, -0.28, -0.15, 0.56, 0.36, 0.05, '#ffe59a', true); box(c, -0.22, -0.1, 0.44, 0.25, 0.04, '#fff0c0'); return; }
    const [a, b] = PIECE[type];
    for (const [x, y, r] of [[-0.14, -0.05, -0.4], [0.13, -0.07, 0.5], [0, 0.03, 0.1], [-0.13, 0.12, 0.3], [0.14, 0.11, -0.3]]) {
      c.save(); c.translate(x, y); c.rotate(r);
      box(c, -0.1, -0.07, 0.2, 0.14, 0.05, a, 0.035);
      box(c, -0.06, -0.04, 0.12, 0.055, 0.025, b);
      c.restore();
    }
  }
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => { const u = parseInt(a.slice(i, i + 2), 16), v = parseInt(b.slice(i, i + 2), 16); return Math.round(u + (v - u) * k).toString(16).padStart(2, '0'); }).join('');
  /* k: 0 pale dough, 1 golden */
  let scorch = 0; /* 0 fine, 1 black: how far the thing being drawn has burnt */
  const tone = (a, b, k) => mix(mix(a, b, k), '#2a1c1c', scorch);
  const baked = {
    loaf(c, k) { blob(c, 0, 0.03, 0.31, 0.12, tone('#fbe6bd', '#dc8f3c', k), true); for (const x of [-0.16, -0.05, 0.06, 0.17]) stroke(c, tone('#ffe3ad', '#ffe3ad', 1), 0.035, p => { p.moveTo(x - 0.03, 0.06); p.lineTo(x + 0.03, -0.04); }); },
    crust(c, k) { blob(c, 0, 0.03, 0.29, 0.19, tone('#fbe6bd', '#d98d3c', k), true); blob(c, 0, 0.02, 0.23, 0.14, tone('#fff2d4', '#f3c67c', k)); },
    croissant(c, k) { const f = tone('#fbe6bd', '#df9038', k); for (const [x, y, r] of [[-0.25, 0.1, 0.07], [0.25, 0.1, 0.07], [-0.17, 0.02, 0.11], [0.17, 0.02, 0.11], [0, -0.02, 0.15]]) blob(c, x, y, r, r * 0.95, f, 0.035); },
    shell(c, k) { path(c, p => { p.moveTo(-0.28, -0.02); p.lineTo(-0.21, 0.17); p.lineTo(0.21, 0.17); p.lineTo(0.28, -0.02); p.closePath(); }, tone('#fbe6bd', '#dd9a48', k), true); blob(c, 0, -0.02, 0.28, 0.12, tone('#fff2d4', '#f7d493', k), 0.04); },
    sponge(c, k) { box(c, -0.24, -0.06, 0.48, 0.22, 0.06, tone('#fbe6bd', '#f3bd62', k), true); blob(c, 0, -0.05, 0.24, 0.08, tone('#fbe6bd', '#dd9540', k), 0.035); },
    puff(c, k) { blob(c, 0, 0.09, 0.24, 0.11, tone('#fbe6bd', '#e2a04a', k), true); blob(c, 0, 0, 0.2, 0.13, tone('#fbe6bd', '#e2a04a', k), 0.04); }
  };
  function ingredient(c, it) { if (it.chopped) chopped(c, it.type); else raw[it.type](c); }

  /* ---------- dishes on a plate. parts look like "loaf" or "berry:chop" ---------- */
  function dish(c, parts) {
    const has = p => parts.includes(p), cream = has('cream'), berry = has('berry:chop'), choc = has('choc:chop'), tomato = has('tomato:chop'), cheese = has('cheese'), apple = has('apple:chop'), base = parts.find(p => baked[p]);
    const row = (xs, y, r, col) => { for (const x of xs) blob(c, x, y + Math.abs(x) * 0.15, r, r * 0.75, col, 0.022); };
    if (base === 'sponge' && (cream || choc)) { baked.sponge(c, 1); path(c, p => { p.moveTo(-0.25, -0.05); p.quadraticCurveTo(-0.25, 0.08, -0.17, 0.02); p.quadraticCurveTo(-0.08, 0.12, 0, 0.03); p.quadraticCurveTo(0.09, 0.12, 0.17, 0.02); p.quadraticCurveTo(0.25, 0.08, 0.25, -0.05); p.bezierCurveTo(0.2, -0.17, -0.2, -0.17, -0.25, -0.05); }, cream && !choc ? '#ffffff' : '#6b3a22', 0.035); if (cream && choc) { blob(c, 0, -0.07, 0.15, 0.05, '#ff7a1f'); for (const [x, h] of [[-0.11, 0.1], [0.04, 0.15], [0.13, 0.08]]) box(c, x - 0.025, -0.08, 0.05, h, 0.025, '#ff7a1f'); blob(c, 0, -0.12, 0.08, 0.05, '#ffffff', 0.022); return; } }
    else if (base === 'puff' && cream) { blob(c, 0, 0.12, 0.24, 0.09, '#e2a04a', true); blob(c, 0, 0.04, 0.23, 0.07, '#ffffff', 0.035); blob(c, 0, -0.05, 0.2, 0.1, choc ? '#6b3a22' : '#e2a04a', 0.04); }
    else if (base) baked[base](c, 1);
    if (base === 'loaf') { if (cheese) for (const x of [-0.17, 0, 0.17]) box(c, x - 0.07, -0.08, 0.14, 0.14, 0.02, '#ffcf45', 0.022); if (tomato) row([-0.19, -0.06, 0.07, 0.19], -0.05, 0.07, '#f4604f'); }
    if (base === 'crust') { if (tomato) blob(c, 0, 0.02, 0.23, 0.14, '#e2432c'); if (cheese) blob(c, 0, 0.02, tomato ? 0.2 : 0.23, tomato ? 0.115 : 0.14, '#ffd35c'); if (tomato) for (const [x, y] of [[-0.1, 0], [0.09, -0.03], [0.03, 0.08]]) blob(c, x, y, 0.05, 0.035, '#f4604f', 0.018); }
    if (base === 'croissant' && choc) for (const x of [-0.16, -0.08, 0, 0.08, 0.16]) stroke(c, '#6b3a22', 0.035, p => { p.moveTo(x - 0.03, 0.05); p.lineTo(x + 0.03, -0.09); });
    if (base === 'shell') { if (cream) row([-0.16, 0, 0.16], -0.06, 0.08, '#ffffff'); if (apple) for (let i = -2; i < 3; i++) { blob(c, i * 0.09, -0.04 + (i % 2) * 0.03, 0.065, 0.05, '#fff0b8', 0.02); stroke(c, '#7dbb35', 0.02, p => p.arc(i * 0.09, -0.04 + (i % 2) * 0.03, 0.055, Math.PI, TAU)); } }
    if (berry && base) row([-0.1, 0.1, 0], base === 'shell' ? -0.1 : -0.15, 0.065, '#ff5c7f');
    if (choc && base === 'sponge') row([-0.13, 0, 0.13], -0.13, 0.05, '#a5673f');
    if (!base) { if (cream) { blob(c, 0, 0.04, 0.17, 0.1, '#ffffff', 0.03); blob(c, 0, -0.06, 0.1, 0.08, '#ffffff', 0.03); } if (cheese) box(c, -0.13, -0.06, 0.26, 0.17, 0.03, '#ffcf45', 0.03); const top = parts.find(p => p.endsWith(':chop')); if (top) { c.save(); c.scale(0.8, 0.7); chopped(c, top.split(':')[0]); c.restore(); } }
  }
  function plate(c, parts, dirty) {
    blob(c, 0, 0.09, 0.36, 0.2, '#2348b0', true);
    blob(c, 0, 0.06, 0.36, 0.19, dirty ? '#7e93c8' : '#3f6cf0', 0.035);
    blob(c, 0, 0.06, 0.25, 0.125, dirty ? '#e2d4c0' : '#ffffff');
    if (dirty) { blob(c, -0.09, 0.05, 0.07, 0.035, '#a98563'); blob(c, 0.08, 0.09, 0.09, 0.04, '#c0986b'); blob(c, 0.1, 0.01, 0.04, 0.02, '#a98563'); }
    else if (parts) { c.save(); c.translate(0, -0.02); dish(c, parts); c.restore(); }
  }

  /* ---------- mixing bowl, tray, extinguisher ---------- */
  function bowl(c, it, t) {
    const n = it.contents, done = it.state === 'done';
    path(c, p => { p.moveTo(-0.3, -0.1); p.bezierCurveTo(-0.27, 0.3, 0.27, 0.3, 0.3, -0.1); p.closePath(); }, '#7cc8e8', true); blob(c, 0, -0.1, 0.3, 0.11, '#4f93b8', 0.04);
    if (n.length) blob(c, 0, -0.09, 0.25, 0.08, n.length > 1 ? (n.includes('butter') ? '#ffe48f' : n.includes('egg') ? '#ffdf80' : '#f7deae') : n[0] === 'butter' ? '#ffd84a' : n[0] === 'egg' ? '#ffb52f' : '#ffffff');
    if (done) blob(c, 0, -0.13, 0.19, 0.08, n.includes('butter') ? '#ffe9a6' : '#fbe6bd', 0.03);
    if (it.hot) { const a = t * 12; stroke(c, INK, 0.07, p => { p.moveTo(Math.cos(a) * 0.1, -0.09 + Math.sin(a) * 0.03); p.lineTo(0, -0.42); }); stroke(c, '#dfe6ff', 0.035, p => { p.moveTo(Math.cos(a) * 0.1, -0.09 + Math.sin(a) * 0.03); p.lineTo(0, -0.42); }); }
    face(c, 0, 0.07, 0.16, it.hot || done ? '' : 'sleepy');
  }
  /* a bake darkens in steps while it is forgotten in the oven */
  const charred = it => it.state === 'burnt' ? 0.92 : it.state === 'done' ? Math.round((it.danger || 0) * 6) / 6 * 0.6 : 0;
  function tray(c, it) {
    box(c, -0.36, -0.12, 0.72, 0.34, 0.05, it.state === 'burnt' ? '#6a6272' : '#aeb6cc', 0.045); box(c, -0.3, -0.07, 0.6, 0.23, 0.04, '#c6cde0');
    if (!it.contents.length) return;
    scorch = charred(it); baked[it.contents[0]](c, it.state === 'cooking' ? Math.round(it.prog / 7 * 6) / 6 : 1); scorch = 0;
  }
  function extinguisher(c) {
    c.save(); c.translate(0, -0.14); c.scale(1.7, 1.7);
    box(c, -0.12, -0.14, 0.24, 0.38, 0.1, '#ff6b6b', true);
    box(c, -0.06, -0.24, 0.12, 0.12, 0.03, '#ffd86e', 0.04);
    stroke(c, INK, 0.05, p => { p.moveTo(0.05, -0.19); p.quadraticCurveTo(0.27, -0.2, 0.22, 0.03); });
    box(c, -0.12, 0.12, 0.24, 0.05, 0, '#ffffff'); face(c, 0, 0.03, 0.13); c.restore();
  }
  function item(c, it, t) {
    if (it.kind === 'ing') ingredient(c, it);
    else if (it.kind === 'plate') plate(c, it.parts);
    else if (it.kind === 'dirty') for (let i = 0; i < it.n; i++) { c.save(); c.translate(0, -i * 0.08); plate(c, null, true); c.restore(); }
    else if (it.kind === 'bowl') bowl(c, it, t);
    else if (it.kind === 'tray') tray(c, it);
    else if (it.kind === 'ext') extinguisher(c);
  }

  /* ---------- chefs: eleven original snack spirits ---------- */
  const CHEFS = [
    { id: 'flan', name: 'Flan', color: '#ffd16b', dark: '#d98a3a', blurb: 'Wobbly, warm, always hungry', move: 'Jelly wobble' },
    { id: 'pip', name: 'Pip', color: '#a5de8f', dark: '#5da862', blurb: 'A seed with big plans', move: 'Leaf copter' },
    { id: 'mochi', name: 'Mochi', color: '#ffc1d5', dark: '#e2809f', blurb: 'Soft ears, sharp knife', move: 'Bunny backflip' },
    { id: 'nimbus', name: 'Nimbus', color: '#bcd8ff', dark: '#7d9fe0', blurb: 'Rains only when happy', move: 'Happy rain' },
    { id: 'bao', name: 'Bao', color: '#fff1dc', dark: '#e0ac74', blurb: 'Full of steam and good advice', move: 'Steam balloon' },
    { id: 'cinna', name: 'Cinna', color: '#ecb473', dark: '#a8622e', blurb: 'Always on a roll', move: 'Cartwheel' },
    { id: 'ginger', name: 'Ginger', color: '#d48a4c', dark: '#8a4a20', blurb: 'Crisp steps, sweet heart', move: 'Robot dance' },
    { id: 'dottie', name: 'Dottie', color: '#f3c888', dark: '#b9763a', blurb: 'Never the hole story', move: 'Dizzy spin' },
    { id: 'toasty', name: 'Toasty', color: '#ffe3a8', dark: '#a8682e', blurb: 'Up before everyone else', move: 'Toaster jump' },
    { id: 'minty', name: 'Minty', color: '#ffa898', dark: '#d65f5a', blurb: 'Cool head, warm oven', move: 'Frosting twirl' },
    { id: 'miette', name: 'Miette', color: '#f9b41a', dark: '#c9701f', blurb: 'Naps in the bread basket', move: 'Big cat stretch' }
  ];

  /* ---------- each chef's own move, done when they are picked ---------- */
  const MOVE_TIME = 1.9, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, part = (k, a, b) => ease((k - a) / (b - a)), hill = (k, a, b) => k <= a || k >= b ? 0 : Math.sin((k - a) / (b - a) * Math.PI);
  /* k runs from 0 to 1. x to the side, y up; turn, roll and pitch about the middle; wide and tall stretch it. All begin and end at rest */
  const MOVES = {
    flan: k => { const q = Math.pow(1 - k, 1.4) * Math.min(1, k * 12); return { tall: 1 + Math.sin(k * TAU * 5) * 0.34 * q, roll: Math.sin(k * TAU * 3.5) * 0.3 * q }; },
    pip: k => ({ y: (part(k, 0.08, 0.4) - part(k, 0.68, 0.96)) * 0.42 + hill(k, 0.35, 0.72) * Math.sin(k * 40) * 0.03, turn: part(k, 0.02, 0.98) * TAU * 5, roll: hill(k, 0.1, 0.9) * Math.sin(k * 14) * 0.14, tall: 1 - hill(k, 0, 0.14) * 0.25 + hill(k, 0.14, 0.5) * 0.12 }),
    mochi: k => ({ y: hill(k, 0.18, 0.68) * 0.55 + hill(k, 0.76, 0.92) * 0.1, pitch: -part(k, 0.2, 0.66) * TAU, tall: 1 - hill(k, 0, 0.2) * 0.35 + hill(k, 0.18, 0.4) * 0.2 - hill(k, 0.66, 0.8) * 0.3 }),
    nimbus: k => ({ y: (part(k, 0, 0.3) - part(k, 0.75, 1)) * 0.36, x: Math.sin(k * TAU * 2) * 0.13 * hill(k, 0, 1), wide: 1 + hill(k, 0, 1) * 0.16, tall: 1 + hill(k, 0, 1) * 0.08 + Math.sin(k * 60) * 0.015 * hill(k, 0.2, 0.8) }),
    bao: k => { const up = part(k, 0, 0.42), go = part(k, 0.46, 0.96), big = up * (1 - go); return { wide: 1 + big * 0.36, tall: 1 + big * 0.24, y: big * 0.06 + hill(k, 0.46, 0.96) * 0.3, x: Math.sin(go * TAU * 2) * 0.3 * (1 - go), turn: go * TAU * 3, roll: Math.sin(go * TAU * 2) * 0.35 * (1 - go) + (up - go) * Math.sin(k * 70) * 0.03 }; },
    cinna: k => { const a = part(k, 0.04, 0.44), c = part(k, 0.54, 0.96); return { x: (a - c) * 0.62, roll: (a - c) * TAU, y: (hill(k, 0.04, 0.44) + hill(k, 0.54, 0.96)) * 0.12, tall: 1 - hill(k, 0.42, 0.56) * 0.16 }; },
    ginger: k => { const n = Math.min(7, Math.floor(k * 8)), q = ease((k * 8 - n) * 2.3), P = [[0, 0, 0], [0.6, 0.2, 0.12], [-0.6, -0.2, -0.12], [0.6, -0.2, 0.12], [-0.6, 0.2, -0.12], [Math.PI, 0, 0], [Math.PI, 0.22, 0], [TAU, 0, 0], [TAU, 0, 0]], A = P[n], B = P[n + 1], m = i => A[i] + (B[i] - A[i]) * q; return { turn: m(0), roll: m(1), x: m(2), y: Math.sin(q * Math.PI) * 0.07 }; },
    dottie: k => { const w = hill(k, 0, 1); return { turn: part(k, 0, 1) * TAU * 7, roll: Math.sin(k * TAU * 3) * 0.3 * w, pitch: Math.cos(k * TAU * 3) * 0.2 * w, y: w * 0.05, x: Math.sin(k * TAU * 1.5) * 0.12 * w }; },
    toasty: k => ({ y: -part(k, 0, 0.12) * 0.1 + part(k, 0.26, 0.3) * 0.1 + hill(k, 0.28, 0.74) * 0.58 + hill(k, 0.76, 0.9) * 0.1, tall: 1 - (part(k, 0, 0.12) - part(k, 0.26, 0.31)) * 0.42 + hill(k, 0.29, 0.5) * 0.22 - hill(k, 0.72, 0.84) * 0.24, turn: part(k, 0.3, 0.72) * TAU, roll: Math.sin(k * 90) * 0.03 * hill(k, 0.08, 0.28) }),
    minty: k => { const q = part(k, 0.05, 0.6); return { turn: q * TAU * 3, tall: 1 + hill(k, 0.05, 0.7) * 0.32, wide: 1 - hill(k, 0.05, 0.7) * 0.16, y: hill(k, 0.1, 0.62) * 0.16, pitch: hill(k, 0.68, 1) * 0.5 }; },
    /* low and long, then up on the toes with a shiver, and a happy hop */
    miette: k => { const low = part(k, 0.02, 0.2) - part(k, 0.28, 0.42), up = part(k, 0.3, 0.46) - part(k, 0.62, 0.72); return { tall: 1 - low * 0.4 + up * 0.38, pitch: low * 0.45 - up * 0.12, roll: up * Math.sin(k * 75) * 0.05 + low * Math.sin(k * 22) * 0.12, y: hill(k, 0.7, 0.92) * 0.34, turn: part(k, 0.68, 0.94) * TAU }; }
  };
  /* how a chef stands so many seconds after being picked; null once the move is over */
  function move(id, sec) { if (!(sec >= 0 && sec < MOVE_TIME)) return null; const m = MOVES[id](sec / MOVE_TIME), tall = m.tall || 1; return { x: 0, y: 0, turn: 0, roll: 0, pitch: 0, ...m, tall, wide: m.wide || 1 / Math.sqrt(tall) }; }
  /* the party after a round with stars: everyone's own move over and over, the second chef half a beat later */
  function dance(id, sec, i) { const q = sec - 0.3 - i * 0.6; return q < 0 ? null : move(id, q % (MOVE_TIME + 0.7)); }
  /* a dish went out: a jump with a full turn, from the seconds of cheering that are left (it starts at 1.2) */
  function hooray(left) { const k = (1.2 - left) / 0.65; return left > 0 && k < 1 ? { x: 0, y: hill(k, 0, 1) * 0.3, turn: ease(k) * TAU, roll: 0, pitch: 0, tall: 1 + hill(k, 0, 0.6) * 0.12, wide: 1 } : null; }
  /* the bodies of the bakery's own chefs, for the flat look */
  const tub = (c, top, bottom, h, col) => path(c, p => { p.moveTo(-top + 0.08, -h); p.lineTo(top - 0.08, -h); p.quadraticCurveTo(top, -h, top, -h + 0.1); p.lineTo(bottom, -0.07); p.quadraticCurveTo(bottom - 0.01, 0.01, bottom - 0.1, 0.01); p.lineTo(-bottom + 0.1, 0.01); p.quadraticCurveTo(-bottom + 0.01, 0.01, -bottom, -0.07); p.lineTo(-top, -h + 0.1); p.quadraticCurveTo(-top, -h, -top + 0.08, -h); }, col, true);
  const drip = (c, w, y, h, col) => path(c, p => { p.moveTo(-w, y); p.quadraticCurveTo(-w - 0.01, y - h, -w + 0.12, y - h); p.lineTo(w - 0.12, y - h); p.quadraticCurveTo(w + 0.01, y - h, w, y); for (let i = 0; i < 4; i++) { const x = w - (i + 0.5) * w / 2; p.quadraticCurveTo(x, y + (i % 2 ? -0.03 : 0.06), x - w / 4, y); } }, col, 0.04);
  const bits = (c, list) => list.forEach(([x, y, a], i) => { c.save(); c.translate(x, y); c.rotate(a); box(c, -0.03, -0.011, 0.06, 0.022, 0.011, ['#ffffff', '#ffd35c', '#ff8fae', '#7fe3d0'][i % 4]); c.restore(); });
  const BUILD = {
    bao: (c, col, dark) => { path(c, p => { p.moveTo(0, -0.6); p.bezierCurveTo(0.2, -0.58, 0.38, -0.32, 0.37, -0.14); p.bezierCurveTo(0.36, 0.03, -0.36, 0.03, -0.37, -0.14); p.bezierCurveTo(-0.38, -0.32, -0.2, -0.58, 0, -0.6); }, col, true); for (const s of [-1.6, -0.8, 0, 0.8, 1.6]) stroke(c, dark, 0.022, p => { p.moveTo(s * 0.05, -0.56); p.quadraticCurveTo(s * 0.13, -0.5, s * 0.14, -0.42); }); },
    cinna: (c, col, dark) => { for (const s of [-1, 1]) { blob(c, s * 0.33, -0.36, 0.13, 0.13, col, true); stroke(c, dark, 0.032, p => { for (let i = 0; i < 26; i++) { const a = i / 25 * TAU * 1.8, q = 0.01 + i / 25 * 0.09; p[i ? 'lineTo' : 'moveTo'](s * 0.33 + Math.cos(a) * q * s, -0.36 + Math.sin(a) * q); } }); } tub(c, 0.3, 0.32, 0.6, col); drip(c, 0.31, -0.47, 0.16, '#fff8ec'); },
    ginger: (c, col) => { tub(c, 0.3, 0.31, 0.6, col); stroke(c, '#fff8f0', 0.03, p => { for (let i = 0; i <= 10; i++) p[i ? 'lineTo' : 'moveTo'](-0.25 + i * 0.05, -0.45 - (i % 2) * 0.05); }); },
    dottie: (c, col) => { blob(c, 0, -0.26, 0.34, 0.28, col, true); drip(c, 0.3, -0.41, 0.14, '#b98cf5'); box(c, -0.24, -0.68, 0.48, 0.17, 0.085, '#b98cf5', 0.045); bits(c, [[-0.17, -0.6, 0.6], [-0.06, -0.63, -0.5], [0.07, -0.59, 0.9], [0.17, -0.62, -0.8], [-0.2, -0.45, 1], [-0.07, -0.47, -0.4], [0.09, -0.46, 0.5], [0.21, -0.45, -1]]); },
    toasty: (c, col, dark) => { const slice = (w, h, q, y, f, line) => path(c, p => { p.moveTo(-w, y); p.lineTo(-w, y - h); p.bezierCurveTo(-w - q, y - h - q * 2, 0, y - h - q * 2.4, 0, y - h - q * 1.2); p.bezierCurveTo(0, y - h - q * 2.4, w + q, y - h - q * 2, w, y - h); p.lineTo(w, y); p.closePath(); }, f, line); slice(0.31, 0.46, 0.08, 0.01, dark, true); slice(0.25, 0.4, 0.06, -0.04, col, 0); },
    minty: (c, col) => { tub(c, 0.32, 0.25, 0.44, col); for (const x of [-0.24, -0.16, 0.16, 0.24]) stroke(c, '#ffd3c8', 0.03, p => { p.moveTo(x * 1.12, -0.34); p.lineTo(x * 0.92, -0.05); }); for (const [y, w, h] of [[-0.43, 0.34, 0.1], [-0.53, 0.26, 0.09], [-0.62, 0.18, 0.08]]) blob(c, 0, y, w, h, '#a9f0d2', 0.045); blob(c, 0.24, -0.56, 0.06, 0.06, '#e8304f', 0.035); },
    /* the baguette cat: a tall loaf, toasted in the middle */
    miette: (c, col, dark) => { for (const s of [-1, 1]) { path(c, p => { p.moveTo(s * 0.07, -0.62); p.quadraticCurveTo(s * 0.13, -0.79, s * 0.18, -0.76); p.quadraticCurveTo(s * 0.24, -0.68, s * 0.23, -0.52); p.closePath(); }, col, true); path(c, p => { p.moveTo(s * 0.12, -0.64); p.quadraticCurveTo(s * 0.155, -0.73, s * 0.175, -0.71); p.quadraticCurveTo(s * 0.205, -0.66, s * 0.2, -0.58); p.closePath(); }, '#7a3f1a'); }
      const g = c.createRadialGradient(0, -0.32, 0.04, 0, -0.32, 0.34); g.addColorStop(0, '#ee8a2c'); g.addColorStop(0.55, '#f39c28'); g.addColorStop(1, col); box(c, -0.25, -0.68, 0.5, 0.69, 0.23, g, true); }
  };
  /* o: {fx,fy facing, walk phase, moving, carry, work, t, scarf, blink, cheer} */
  function chef(c, id, o) {
    if (o.move) { const m = o.move, { move: _, ...rest } = o, c0 = Math.cos(m.turn); c.save(); c.translate(m.x, -m.y - 0.33 * m.tall); c.rotate(m.roll + m.pitch); c.scale(m.wide * (Math.abs(c0) < 0.12 ? 0.12 : c0), m.tall); c.translate(0, 0.33); chef(c, id, { ...rest, cheer: true, fx: 0 }); c.restore(); return; }
    const def = CHEFS.find(d => d.id === id), cat = id === 'miette';
    const t = o.t || 0, bob = o.moving ? Math.abs(Math.sin(o.walk)) : 0;
    const squash = o.moving ? 1 + Math.sin(o.walk * 2) * 0.05 : 1 + Math.sin(t * 2.6) * 0.025;
    const back = o.fy < -0.35, side = o.fx;
    /* feet */
    const step = o.moving ? Math.sin(o.walk) * 0.08 : 0;
    blob(c, -0.12, 0.02 - Math.max(0, step), 0.09, 0.06, def.dark, 0.04);
    blob(c, 0.12, 0.02 - Math.max(0, -step), 0.09, 0.06, def.dark, 0.04);
    c.save();
    c.translate(0, -0.04 - bob * 0.07);
    c.rotate((o.moving ? Math.sin(o.walk) * 0.06 : 0) + side * 0.05);
    c.scale(1 / squash, squash);
    /* body */
    if (id === 'flan') {
      path(c, p => { p.moveTo(-0.22, -0.55); p.quadraticCurveTo(-0.25, -0.62, -0.13, -0.62); p.lineTo(0.13, -0.62); p.quadraticCurveTo(0.25, -0.62, 0.23, -0.55); p.lineTo(0.33, -0.09); p.quadraticCurveTo(0.34, 0.01, 0.2, 0.01); p.lineTo(-0.2, 0.01); p.quadraticCurveTo(-0.34, 0.01, -0.33, -0.09); p.closePath(); }, def.color, true);
      path(c, p => { p.moveTo(-0.262, -0.44); p.quadraticCurveTo(-0.28, -0.645, -0.13, -0.645); p.lineTo(0.13, -0.645); p.quadraticCurveTo(0.28, -0.645, 0.262, -0.44); p.quadraticCurveTo(0.2, -0.385, 0.13, -0.425); p.quadraticCurveTo(0.065, -0.455, 0, -0.42); p.quadraticCurveTo(-0.065, -0.385, -0.13, -0.425); p.quadraticCurveTo(-0.2, -0.455, -0.262, -0.44); }, '#b8622f', true);
      blob(c, -0.12, -0.56, 0.07, 0.025, '#e09a5c');
    } else if (id === 'pip') {
      path(c, p => { p.moveTo(0, -0.66); p.bezierCurveTo(0.2, -0.62, 0.35, -0.3, 0.32, -0.14); p.bezierCurveTo(0.3, 0.04, -0.3, 0.04, -0.32, -0.14); p.bezierCurveTo(-0.35, -0.3, -0.2, -0.62, 0, -0.66); }, def.color, true);
      const sway = Math.sin(t * 3 + (o.walk || 0)) * 0.05;
      /* a leaf to each side, from under the hat */
      for (const s of [-1, 1]) path(c, p => { p.moveTo(s * 0.08, -0.6); p.quadraticCurveTo(s * 0.26, -0.74 - sway * s, s * 0.44, -0.6 - sway * s); p.quadraticCurveTo(s * 0.26, -0.5 - sway * s, s * 0.08, -0.6); }, s < 0 ? '#6fc06c' : '#8bd77f', 0.04);
    } else if (id === 'mochi') {
      const ear = Math.sin((o.walk || 0) + t * 2) * 0.12;
      for (const s of [-1, 1]) {
        c.save(); c.translate(s * 0.14, -0.5); c.rotate(s * 0.28 + ear * s);
        blob(c, 0, -0.19, 0.085, 0.24, def.color, true);
        if (!back) blob(c, 0, -0.17, 0.04, 0.15, '#ff9dbb');
        c.restore();
      }
      blob(c, 0, -0.28, 0.33, 0.3, def.color, true);
    } else if (BUILD[id]) BUILD[id](c, def.color, def.dark);
    else {
      c.beginPath();
      const puffs = [[-0.21, -0.17, 0.17], [0.21, -0.17, 0.17], [-0.15, -0.39, 0.18], [0.15, -0.41, 0.19], [0, -0.52, 0.17], [0, -0.16, 0.2]];
      for (const [x, y, r] of puffs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
      c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke(); c.fillStyle = def.color; c.fill();
      blob(c, -0.12, -0.52, 0.08, 0.05, '#ffffff');
    }
    /* chef's hat */
    c.save(); c.translate(side * 0.02, { flan: -0.61, pip: -0.63, mochi: -0.55, nimbus: -0.64, bao: -0.57, cinna: -0.6, ginger: -0.6, dottie: -0.68, toasty: -0.6, minty: -0.68, miette: -0.66 }[id]); c.rotate(side * 0.05 - (o.carry ? 0.35 : 0)); if (id === 'mochi' || cat) c.scale(0.85, 0.85);
    { const P = [[-0.105, -0.15, 0.075], [0.105, -0.15, 0.075], [0, -0.14, 0.085], [-0.06, -0.215, 0.07], [0.06, -0.215, 0.07]], hat = () => { c.beginPath(); c.moveTo(-0.085, 0.02); c.lineTo(-0.105, -0.12); c.lineTo(0.105, -0.12); c.lineTo(0.085, 0.02); c.closePath(); for (const [x, y, r] of P) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } };
      hat(); c.lineWidth = 0.085; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#fffdf8'; c.fill(); for (const x of [-0.045, 0.045]) stroke(c, '#d9d3e6', 0.016, p => { p.moveTo(x, -0.08); p.quadraticCurveTo(x * 1.1, -0.13, x * 1.6, -0.16); }); }
    c.restore();
    /* scarf in the player's colour */
    if (cat) for (const y of [-0.27, -0.175, -0.08]) if (!back || y < -0.1) path(c, p => { const x = back ? 0 : side * 0.06; p.moveTo(x - 0.15, y + 0.022); p.quadraticCurveTo(x - 0.04, y - 0.055, x + 0.15, y - 0.03); p.quadraticCurveTo(x + 0.05, y + 0.05, x - 0.15, y + 0.022); }, '#ffe6c4'), stroke(c, '#b4581c', 0.018, p => { const x = back ? 0 : side * 0.06; p.moveTo(x - 0.15, y + 0.022); p.quadraticCurveTo(x - 0.04, y - 0.055, x + 0.15, y - 0.03); p.quadraticCurveTo(x + 0.05, y + 0.05, x - 0.15, y + 0.022); });
    if (cat && o.scarf) for (const [m, w] of [[INK, 0.1], [o.scarf, 0.058]]) stroke(c, m, w, p => { p.moveTo(-0.22, -0.4); p.quadraticCurveTo(0, -0.35, 0.22, -0.4); });
    else if (o.scarf) {
      stroke(c, INK, 0.135, p => { p.moveTo(-0.26, -0.13); p.quadraticCurveTo(0, -0.04, 0.26, -0.13); });
      stroke(c, o.scarf, 0.085, p => { p.moveTo(-0.26, -0.13); p.quadraticCurveTo(0, -0.04, 0.26, -0.13); });
      if (back) blob(c, 0.05, -0.05, 0.05, 0.08, o.scarf, 0.035);
    }
    /* face */
    if (!back && cat) {
      const ex = side * 0.07, ey = -0.52 + Math.max(0, o.fy) * 0.01, shut = (t % 3.7) < 0.13;
      for (const s of [-1, 1]) {
        if (o.cheer || shut) stroke(c, INK, 0.028, p => { p.arc(ex + s * 0.095, ey + 0.012, 0.03, Math.PI + 0.2, -0.2); }); else { blob(c, ex + s * 0.095, ey, 0.029, 0.033, INK); blob(c, ex + s * 0.095 + 0.009, ey - 0.012, 0.01, undefined, '#fff'); }
        stroke(c, INK, 0.018, p => { p.arc(ex + s * 0.021, ey + 0.032, 0.021, 0.1, Math.PI - 0.1); }); for (const k of [0, 1]) stroke(c, INK, 0.013, p => { p.moveTo(ex + s * 0.155, ey + 0.022 + k * 0.03); p.lineTo(ex + s * 0.205, ey + 0.012 + k * 0.042); });
      }
      if (o.cheer || o.work) blob(c, ex, ey + 0.066, 0.02, 0.02, '#a83d55', 0.016);
    } else if (!back) {
      const ex = side * 0.09, ey = -0.3 + Math.max(0, o.fy) * 0.015;
      const shut = (t % 3.7) < 0.13;
      if (o.cheer) for (const s of [-1, 1]) stroke(c, INK, 0.04, p => { p.arc(ex + s * 0.115, ey + 0.02, 0.045, Math.PI + 0.2, -0.2); });
      else for (const s of [-1, 1]) {
        if (shut) stroke(c, INK, 0.035, p => { p.moveTo(ex + s * 0.115 - 0.035, ey); p.lineTo(ex + s * 0.115 + 0.035, ey); });
        else { blob(c, ex + s * 0.115, ey, 0.045, 0.058, INK); blob(c, ex + s * 0.115 + 0.014, ey - 0.022, 0.016, undefined, '#fff'); }
      }
      if (o.cheer || o.work) blob(c, ex, ey + 0.08, 0.04, 0.045, '#a83d55', 0.025);
      else stroke(c, INK, 0.028, p => { p.arc(ex, ey + 0.055, 0.04, 0.2, Math.PI - 0.2); });
      c.globalAlpha *= 0.6;
      blob(c, ex - 0.2, ey + 0.065, 0.05, 0.032, '#ff7f9c'); blob(c, ex + 0.2, ey + 0.065, 0.05, 0.032, '#ff7f9c');
      c.globalAlpha /= 0.6;
    }
    /* hands */
    const reach = o.carry ? 0.17 : 0;
    const chopY = o.work ? Math.sin(t * 22) * 0.07 : 0;
    const hx = o.carry || o.work ? 0.2 : cat ? 0.28 : 0.33, hy = o.carry ? -0.2 : -0.17;
    blob(c, -hx + side * reach, hy + (o.work ? 0.03 : -step * 0.5), 0.065, 0.06, def.color, 0.04);
    blob(c, hx + side * reach, hy + chopY + (o.work ? 0 : step * 0.5), 0.065, 0.06, def.color, 0.04);
    if (o.work === 'chop') {
      c.save(); c.translate(hx + side * reach, hy + chopY - 0.05); c.rotate(side * 0.6);
      path(c, p => { p.moveTo(-0.05, -0.05); p.lineTo(-0.05, -0.36); p.quadraticCurveTo(0.13, -0.3, 0.13, -0.05); p.closePath(); }, '#eef2ff', 0.035); box(c, -0.035, -0.06, 0.07, 0.14, 0.03, '#8a5a9c', 0.03); c.restore();
    }
    if (o.work === 'roll') { c.save(); c.translate(side * reach, hy + chopY + 0.04); box(c, -0.28, -0.025, 0.56, 0.05, 0.025, '#e8546e', 0.03); box(c, -0.17, -0.06, 0.34, 0.12, 0.05, '#d9a062', 0.035); c.restore(); }
    c.restore();
  }

  root.MSC = root.MSC || {};
  root.MSC.Art = { INK, TAU, blob, box, path, stroke, paint, star, heart, face, item, ingredient, dish, plate, chef, CHEFS, move, dance, hooray, charred, MOVE_TIME, raw, chopped };
})(typeof window !== 'undefined' ? window : globalThis);
