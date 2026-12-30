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

  /* ---------- ingredients: raw, chopped, cooked ---------- */
  const raw = {
    leaf(c) {
      for (const [x, y, r, col] of [[-0.13, 0.02, 0.18, '#5fb56a'], [0.13, 0.02, 0.18, '#5fb56a'], [0, -0.1, 0.19, '#7fd07f'], [0, 0.07, 0.2, '#a6e69a']]) blob(c, x, y, r, r * 0.92, col, 0.035);
      face(c, 0, 0.07, 0.17);
    },
    tomato(c) {
      blob(c, 0, 0.02, 0.25, 0.22, '#f4604f', true);
      blob(c, -0.1, -0.07, 0.05, 0.035, '#ffb3a3');
      star(c, 0, -0.18, 0.12, '#5fb56a', 0.03, 0.4);
      face(c, 0, 0.05, 0.19);
    },
    pumpkin(c) {
      blob(c, -0.14, 0.03, 0.15, 0.2, '#ef8b32', 0.04); blob(c, 0.14, 0.03, 0.15, 0.2, '#ef8b32', 0.04);
      blob(c, 0, 0.03, 0.16, 0.22, '#ffa64a', 0.04);
      stroke(c, '#4d8a4e', 0.08, p => { p.moveTo(0, -0.18); p.quadraticCurveTo(0.01, -0.27, 0.09, -0.27); });
      face(c, 0, 0.05, 0.17);
    },
    mushroom(c) {
      box(c, -0.1, -0.02, 0.2, 0.25, 0.09, '#fff0dc', true);
      path(c, p => { p.moveTo(-0.28, 0.03); p.bezierCurveTo(-0.28, -0.34, 0.28, -0.34, 0.28, 0.03); p.quadraticCurveTo(0, 0.1, -0.28, 0.03); }, '#b98bdc', true);
      blob(c, -0.12, -0.09, 0.05, 0.04, '#f3e2ff'); blob(c, 0.08, -0.15, 0.045, 0.035, '#f3e2ff'); blob(c, 0.17, -0.03, 0.035, 0.03, '#f3e2ff');
      face(c, 0, 0.11, 0.12);
    },
    rice(c) {
      path(c, p => { p.moveTo(-0.2, 0.2); p.bezierCurveTo(-0.32, 0.02, -0.17, -0.12, -0.12, -0.15); p.lineTo(0.12, -0.15); p.bezierCurveTo(0.17, -0.12, 0.32, 0.02, 0.2, 0.2); p.closePath(); }, '#e9d2ad', true);
      blob(c, 0, -0.17, 0.16, 0.06, '#ffffff', 0.035);
      stroke(c, '#d9695f', 0.045, p => { p.moveTo(-0.15, -0.12); p.lineTo(0.15, -0.12); });
      face(c, 0, 0.05, 0.17);
    },
    nori(c) {
      c.save(); c.rotate(-0.12);
      box(c, -0.2, -0.2, 0.4, 0.4, 0.05, '#2f6b57', true);
      for (let i = 0; i < 3; i++) stroke(c, '#4c9077', 0.022, p => { p.moveTo(-0.14, -0.12 + i * 0.03); p.lineTo(0.14, -0.12 + i * 0.03); });
      face(c, 0, 0.05, 0.17); c.restore();
    },
    fish(c) {
      path(c, p => { p.moveTo(0.14, 0.02); p.lineTo(0.31, -0.14); p.quadraticCurveTo(0.27, 0.02, 0.31, 0.17); p.closePath(); }, '#5aa7d8', true);
      blob(c, -0.05, 0.02, 0.24, 0.17, '#7cc7ee', true);
      blob(c, -0.05, 0.1, 0.15, 0.06, '#d8f3ff');
      face(c, -0.09, 0, 0.17);
    },
    tortilla(c) {
      blob(c, 0, 0.02, 0.27, 0.24, '#f7d98d', true);
      for (const [x, y] of [[-0.14, -0.1], [0.13, -0.09], [0.17, 0.1], [-0.17, 0.12]]) blob(c, x, y, 0.035, 0.025, '#dba95a');
      face(c, 0, 0.03, 0.19);
    },
    batter(c) {
      path(c, p => { p.moveTo(-0.26, -0.07); p.bezierCurveTo(-0.24, 0.28, 0.24, 0.28, 0.26, -0.07); p.closePath(); }, '#8fd3cf', true);
      blob(c, 0, -0.07, 0.26, 0.09, '#fff0b8', 0.04);
      face(c, 0, 0.07, 0.17);
    },
    berry(c) {
      path(c, p => { p.moveTo(0, 0.25); p.bezierCurveTo(-0.3, 0.05, -0.27, -0.16, 0, -0.14); p.bezierCurveTo(0.27, -0.16, 0.3, 0.05, 0, 0.25); }, '#ff5c7f', true);
      star(c, 0, -0.15, 0.13, '#69bd6b', 0.03, 0.4);
      for (const [x, y] of [[-0.15, -0.03], [0.15, -0.03], [0.07, 0.16], [-0.07, 0.16]]) blob(c, x, y, 0.014, 0.02, '#ffe08a');
      face(c, 0, 0.03, 0.15);
    }
  };
  const PIECE = { leaf: ['#7fd07f', '#a6e69a'], tomato: ['#f4604f', '#ff9483'], pumpkin: ['#ffa64a', '#ffc988'], mushroom: ['#c9a2e6', '#fff0dc'], fish: ['#ff9f87', '#ffd0bf'], berry: ['#ff5c7f', '#ffa9bb'] };
  function chopped(c, type) {
    const [a, b] = PIECE[type];
    for (const [x, y, r] of [[-0.14, -0.05, -0.4], [0.13, -0.07, 0.5], [0, 0.03, 0.1], [-0.13, 0.12, 0.3], [0.14, 0.11, -0.3]]) {
      c.save(); c.translate(x, y); c.rotate(r);
      box(c, -0.1, -0.07, 0.2, 0.14, 0.05, a, 0.035);
      box(c, -0.06, -0.04, 0.12, 0.055, 0.025, b);
      c.restore();
    }
  }
  const cooked = {
    fish(c) { box(c, -0.21, -0.1, 0.42, 0.21, 0.09, '#e58a4e', true); for (let i = -1; i < 2; i++) stroke(c, '#a9552f', 0.03, p => { p.moveTo(i * 0.11 - 0.03, -0.05); p.lineTo(i * 0.11 + 0.03, 0.05); }); },
    mushroom(c) { for (const [x, y] of [[-0.12, -0.03], [0.12, -0.04], [0, 0.07]]) blob(c, x, y, 0.12, 0.08, '#a8713f', 0.035), blob(c, x, y - 0.01, 0.06, 0.03, '#d9a970'); },
    batter(c) { blob(c, 0, 0.06, 0.25, 0.12, '#c97f3a', true); blob(c, 0, 0, 0.25, 0.12, '#f2b45f', true); blob(c, 0, -0.01, 0.18, 0.07, '#ffd28a'); },
    rice(c) { blob(c, 0, 0.02, 0.23, 0.17, '#ffffff', true); for (const [x, y] of [[-0.1, 0], [0.05, -0.06], [0.1, 0.05], [-0.02, 0.08]]) blob(c, x, y, 0.028, 0.016, '#dfe3f3'); }
  };
  function ingredient(c, it) {
    if (it.cooked && cooked[it.type]) cooked[it.type](c);
    else if (it.chopped) chopped(c, it.type);
    else raw[it.type](c);
  }

  /* ---------- dishes on a plate. parts look like "leaf:chop" ---------- */
  function has(parts, p) { return parts.includes(p); }
  function soupColor(parts) { return has(parts, 'soup:stew') ? '#c98a55' : has(parts, 'soup:mushroom') ? '#cdb0dc' : '#ffb055'; }
  function dish(c, parts) {
    if (!parts.length) return;
    const soup = parts.find(p => p.startsWith('soup:'));
    if (soup) {
      path(c, p => { p.moveTo(-0.27, -0.06); p.bezierCurveTo(-0.24, 0.2, 0.24, 0.2, 0.27, -0.06); p.closePath(); }, '#fff8ea', true);
      blob(c, 0, -0.06, 0.27, 0.1, soupColor(parts), 0.04);
      if (soup === 'soup:pumpkin') star(c, 0, -0.06, 0.07, '#fff3c9');
      else blob(c, -0.07, -0.07, 0.06, 0.03, '#fff0dc', 0.02), blob(c, 0.09, -0.05, 0.06, 0.03, soup === 'soup:stew' ? '#ffa64a' : '#fff0dc', 0.02);
      return;
    }
    if (has(parts, 'tortilla')) {
      path(c, p => { p.arc(0, 0.09, 0.27, Math.PI, 0); p.closePath(); }, '#e9bd63', true);
      const fill = [['leaf:chop', '#7fd07f'], ['fish:fry', '#e58a4e'], ['mushroom:fry', '#a8713f'], ['tomato:chop', '#f4604f']].filter(f => has(parts, f[0]));
      fill.forEach((f, i) => { for (let k = -2; k < 3; k++) blob(c, k * 0.085, -0.1 - (2 - Math.abs(k)) * 0.03 + i * 0.05, 0.065, 0.055, f[1], 0.025); });
      path(c, p => { p.arc(0, 0.13, 0.26, Math.PI, 0); p.closePath(); }, '#f7d98d', true);
      face(c, 0, 0.04, 0.14);
      return;
    }
    if (has(parts, 'batter:fry')) {
      for (let i = 0; i < 3; i++) blob(c, 0, 0.09 - i * 0.075, 0.23, 0.1, i % 2 ? '#e8a34f' : '#f2b45f', 0.035);
      blob(c, 0, -0.07, 0.15, 0.05, '#ffe49b');
      if (has(parts, 'berry:chop')) for (const x of [-0.09, 0.02, 0.11]) blob(c, x, -0.13 + Math.abs(x) * 0.3, 0.055, 0.05, '#ff5c7f', 0.025);
      return;
    }
    if (has(parts, 'rice:boil')) {
      path(c, p => { p.moveTo(0, -0.25); p.quadraticCurveTo(0.08, -0.25, 0.23, 0.08); p.quadraticCurveTo(0.25, 0.17, 0.15, 0.17); p.lineTo(-0.15, 0.17); p.quadraticCurveTo(-0.25, 0.17, -0.23, 0.08); p.quadraticCurveTo(-0.08, -0.25, 0, -0.25); }, '#ffffff', true);
      if (has(parts, 'nori')) box(c, -0.1, 0.03, 0.2, 0.14, 0.02, '#2f6b57', 0.03);
      if (has(parts, 'fish:fry')) blob(c, 0, -0.22, 0.1, 0.05, '#e58a4e', 0.03);
      face(c, 0, -0.04, 0.13);
      return;
    }
    /* loose parts and salads */
    const LOOSE = { leaf: ['#7fd07f', '#a6e69a'], tomato: ['#f4604f', '#ff9483'], fish: ['#e58a4e', '#ffc38f'], mushroom: ['#a8713f', '#d9a970'], berry: ['#ff5c7f', '#ffa9bb'], nori: ['#2f6b57', '#4c9077'] };
    parts.forEach((p, i) => {
      const col = LOOSE[p.split(':')[0]] || ['#ddd', '#fff'];
      const n = parts.length === 1 ? 6 : 4;
      for (let k = 0; k < n; k++) {
        const a = k * TAU / n + i * 0.75, r = 0.13 - i * 0.03;
        blob(c, Math.cos(a) * r, Math.sin(a) * r * 0.6 - i * 0.05, 0.085, 0.065, k % 2 ? col[0] : col[1], 0.028);
      }
    });
  }
  function plate(c, parts, dirty) {
    blob(c, 0, 0.09, 0.33, 0.19, '#cfd6f2', true);
    blob(c, 0, 0.06, 0.33, 0.18, '#ffffff', 0.035);
    blob(c, 0, 0.06, 0.22, 0.11, '#eaf0ff');
    if (dirty) { blob(c, -0.09, 0.05, 0.07, 0.035, '#a98563'); blob(c, 0.08, 0.09, 0.09, 0.04, '#c0986b'); blob(c, 0.1, 0.01, 0.04, 0.02, '#a98563'); }
    else if (parts) { c.save(); c.translate(0, -0.02); dish(c, parts); c.restore(); }
  }

  /* ---------- pot, pan, extinguisher ---------- */
  function bubbles(c, t, n, col) {
    for (let i = 0; i < n; i++) {
      const q = (t * 1.4 + i * 0.37) % 1;
      c.globalAlpha = 1 - q;
      blob(c, Math.sin(i * 2.4) * 0.17, -0.13 + Math.cos(i * 3.1) * 0.05, 0.03 + q * 0.03, undefined, col);
      c.globalAlpha = 1;
    }
  }
  function pot(c, it, t) {
    const burnt = it.state === 'burnt', full = it.contents.length;
    stroke(c, INK, 0.13, p => { p.moveTo(-0.34, -0.03); p.lineTo(0.34, -0.03); });
    stroke(c, '#ffd86e', 0.06, p => { p.moveTo(-0.34, -0.03); p.lineTo(0.34, -0.03); });
    path(c, p => { p.moveTo(-0.28, -0.12); p.lineTo(-0.25, 0.14); p.quadraticCurveTo(-0.23, 0.22, -0.12, 0.22); p.lineTo(0.12, 0.22); p.quadraticCurveTo(0.23, 0.22, 0.25, 0.14); p.lineTo(0.28, -0.12); p.closePath(); }, '#7d8fe0', true);
    const col = burnt ? '#40303a' : it.contents[0] === 'rice' ? '#f6f8ff' : it.contents.includes('mushroom') ? (it.contents.includes('pumpkin') ? '#c98a55' : '#cdb0dc') : '#ffb055';
    blob(c, 0, -0.12, 0.28, 0.1, '#5868b8', 0.04);
    if (full) {
      blob(c, 0, -0.11, 0.235, 0.075, col);
      if (it.hot && !burnt) bubbles(c, t, 4, '#ffffff');
    }
    face(c, 0, 0.06, 0.17, burnt ? 'worried' : it.hot ? '' : 'sleepy');
  }
  function pan(c, it, t) {
    const burnt = it.state === 'burnt';
    stroke(c, INK, 0.13, p => { p.moveTo(0.2, 0.08); p.lineTo(0.42, 0.2); });
    stroke(c, '#ff9f87', 0.06, p => { p.moveTo(0.2, 0.08); p.lineTo(0.42, 0.2); });
    blob(c, -0.02, 0.07, 0.3, 0.17, '#c9647c', true);
    blob(c, -0.02, 0.03, 0.3, 0.16, '#e77f93', 0.04);
    blob(c, -0.02, 0.04, 0.23, 0.11, '#6b4257');
    if (it.contents.length) {
      c.save(); c.translate(-0.02, 0.01); c.scale(0.8, 0.75);
      if (burnt) blob(c, 0, 0.02, 0.2, 0.11, '#241a22', 0.03);
      else if (it.state === 'done') ingredient(c, { type: it.contents[0], cooked: true });
      else if (it.contents[0] === 'batter') blob(c, 0, 0.03, 0.23, 0.12, '#fff0b8');
      else ingredient(c, { type: it.contents[0], chopped: true });
      c.restore();
      if (it.hot && !burnt) bubbles(c, t, 3, '#ffe9b8');
    }
  }
  function extinguisher(c) {
    box(c, -0.12, -0.14, 0.24, 0.38, 0.1, '#ff6b6b', true);
    box(c, -0.06, -0.24, 0.12, 0.12, 0.03, '#ffd86e', 0.04);
    stroke(c, INK, 0.05, p => { p.moveTo(0.05, -0.19); p.quadraticCurveTo(0.27, -0.2, 0.22, 0.03); });
    face(c, 0, 0.05, 0.13);
  }
  function item(c, it, t) {
    if (it.kind === 'ing') ingredient(c, it);
    else if (it.kind === 'plate') plate(c, it.parts);
    else if (it.kind === 'dirty') for (let i = 0; i < it.n; i++) { c.save(); c.translate(0, -i * 0.08); plate(c, null, true); c.restore(); }
    else if (it.kind === 'pot') pot(c, it, t);
    else if (it.kind === 'pan') pan(c, it, t);
    else if (it.kind === 'ext') extinguisher(c);
  }

  /* ---------- chefs: four original snack spirits ---------- */
  const CHEFS = [
    { id: 'flan', name: 'Flan', color: '#ffd16b', dark: '#d98a3a', blurb: 'Wobbly, warm, always hungry' },
    { id: 'pip', name: 'Pip', color: '#a5de8f', dark: '#5da862', blurb: 'A seed with big plans' },
    { id: 'mochi', name: 'Mochi', color: '#ffc1d5', dark: '#e2809f', blurb: 'Soft ears, sharp knife' },
    { id: 'nimbus', name: 'Nimbus', color: '#bcd8ff', dark: '#7d9fe0', blurb: 'Rains only when happy' }
  ];
  /* o: {fx,fy facing, walk phase, moving, carry, work, t, scarf, blink, cheer} */
  function chef(c, id, o) {
    const def = CHEFS.find(d => d.id === id);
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
    } else {
      c.beginPath();
      const puffs = [[-0.21, -0.17, 0.17], [0.21, -0.17, 0.17], [-0.15, -0.39, 0.18], [0.15, -0.41, 0.19], [0, -0.52, 0.17], [0, -0.16, 0.2]];
      for (const [x, y, r] of puffs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
      c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke(); c.fillStyle = def.color; c.fill();
      blob(c, -0.12, -0.52, 0.08, 0.05, '#ffffff');
    }
    /* chef's hat */
    c.save(); c.translate(side * 0.02, { flan: -0.61, pip: -0.63, mochi: -0.55, nimbus: -0.64 }[id]); c.rotate(side * 0.05 - (o.carry ? 0.35 : 0)); if (id === 'mochi') c.scale(0.8, 0.8);
    path(c, p => { p.moveTo(-0.13, 0.02); p.lineTo(-0.13, -0.09); p.bezierCurveTo(-0.29, -0.12, -0.25, -0.33, -0.1, -0.28); p.bezierCurveTo(-0.06, -0.38, 0.06, -0.38, 0.1, -0.28); p.bezierCurveTo(0.25, -0.33, 0.29, -0.12, 0.13, -0.09); p.lineTo(0.13, 0.02); p.closePath(); }, '#fffdf8', true);
    stroke(c, o.scarf || '#ff8fae', 0.05, p => { p.moveTo(-0.125, -0.02); p.lineTo(0.125, -0.02); });
    for (const x of [-0.05, 0.05]) stroke(c, '#d9d3e6', 0.018, p => { p.moveTo(x, -0.1); p.lineTo(x * 1.3, -0.19); });
    c.restore();
    /* scarf in the player's colour */
    if (o.scarf) {
      stroke(c, INK, 0.135, p => { p.moveTo(-0.26, -0.13); p.quadraticCurveTo(0, -0.04, 0.26, -0.13); });
      stroke(c, o.scarf, 0.085, p => { p.moveTo(-0.26, -0.13); p.quadraticCurveTo(0, -0.04, 0.26, -0.13); });
      if (back) blob(c, 0.05, -0.05, 0.05, 0.08, o.scarf, 0.035);
    }
    /* face */
    if (!back) {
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
    const hx = o.carry || o.work ? 0.2 : 0.33, hy = o.carry ? -0.2 : -0.17;
    blob(c, -hx + side * reach, hy + (o.work ? 0.03 : -step * 0.5), 0.065, 0.06, def.color, 0.04);
    blob(c, hx + side * reach, hy + chopY + (o.work ? 0 : step * 0.5), 0.065, 0.06, def.color, 0.04);
    if (o.work === 'chop') {
      c.save(); c.translate(hx + side * reach, hy + chopY - 0.05); c.rotate(side * 0.6);
      box(c, -0.03, -0.24, 0.1, 0.2, 0.03, '#eef2ff', 0.035); c.restore();
    }
    c.restore();
  }

  root.MSC = root.MSC || {};
  root.MSC.Art = { INK, TAU, blob, box, path, stroke, paint, star, heart, face, item, ingredient, dish, plate, chef, CHEFS, raw, chopped, cooked };
})(typeof window !== 'undefined' ? window : globalThis);
