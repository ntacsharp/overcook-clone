/* Bakery Rush - the kitchen scene, effects and in-game display. */
(function (root) {
  'use strict';
  const { Art, Rules, Data } = root.MSC;
  const { INK, TAU, blob, box, path, stroke, star, heart, face } = Art;
  const LIFT = 0.3;                                   // counter height
  const TEAM = ['#ff7a6e', '#2fc4b8', '#ffc62e', '#a884ff'];
  const FONT = '"Arial Rounded MT Bold", ui-rounded, "Nunito", "Segoe UI", sans-serif';

  let bits = [], pops = [], shake = 0, clock = 0, cache = null;
  const walk = [0, 0, 0, 0], cheer = [0, 0, 0, 0], danced = [0, 0, 0, 0];

  function text(c, s, x, y, size, fill, o = {}) {
    c.font = '800 ' + size + 'px ' + FONT; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    if (o.line !== false) { c.lineJoin = 'round'; c.lineWidth = o.width || size * 0.24; c.strokeStyle = o.lineColor || INK; c.strokeText(s, x, y); }
    c.fillStyle = fill; c.fillText(s, x, y);
  }

  /* ---------- backdrop and floor (drawn once per size) ---------- */
  function seeded(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  function backdrop(c, W, H, th) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const kind = th.voidKind;
    if (kind === 'water') {
      for (let i = 0; i < 34; i++) { const x = seeded(i) * W, y = seeded(i + 50) * H, r = 14 + seeded(i + 90) * 30; stroke(c, 'rgba(255,255,255,.13)', 4, p => { p.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9); }); }
      for (let i = 0; i < 9; i++) { const x = seeded(i + 7) * W, y = seeded(i + 31) * H, r = 18 + seeded(i) * 22; c.globalAlpha = 0.45; path(c, p => { p.moveTo(x, y); p.ellipse(x, y, r, r * 0.7, 0, 0.35, TAU - 0.15); p.closePath(); }, '#5fae8c'); c.globalAlpha = 1; }
    } else if (kind === 'sky') {
      for (let i = 0; i < 13; i++) {
        const x = seeded(i) * W, y = seeded(i + 20) * H, r = 26 + seeded(i + 40) * 40;
        c.globalAlpha = 0.3; for (const [a, b, q] of [[-1, 0.1, 0.7], [0, -0.2, 1], [1, 0.1, 0.75]]) blob(c, x + a * r, y + b * r, r * q, r * q * 0.7, '#fff'); c.globalAlpha = 1;
      }
    } else if (kind === 'lava') {
      for (let i = 0; i < 26; i++) { const x = seeded(i) * W, y = seeded(i + 50) * H, r = 26 + seeded(i + 90) * 60; blob(c, x, y, r, r * 0.6, '#5a2a30'); }
      for (let i = 0; i < 40; i++) { const x = seeded(i + 7) * W, y = seeded(i + 31) * H, r = 5 + seeded(i) * 20; c.globalAlpha = 0.85; blob(c, x, y, r, r * 0.55, '#ff8a2e'); blob(c, x - r * 0.2, y - r * 0.12, r * 0.5, r * 0.25, '#ffd35c'); c.globalAlpha = 1; }
    } else {
      for (let i = 0; i < 90; i++) { c.globalAlpha = 0.25 + seeded(i + 3) * 0.6; const x = seeded(i) * W, y = seeded(i + 200) * H, r = 1 + seeded(i + 400) * 2.4; if (i % 9) blob(c, x, y, r, r, '#fff3cf'); else star(c, x, y, r * 2.6, '#ffe9a6'); }
      c.globalAlpha = 1;
      const mx = W * 0.93, my = H * 0.16, r = Math.min(W, H) * 0.075;
      c.globalAlpha = 0.18; blob(c, mx, my, r * 1.7, r * 1.7, '#fff3cf'); c.globalAlpha = 1;
      blob(c, mx, my, r, r, '#fff0bd'); blob(c, mx - r * 0.35, my - r * 0.2, r * 0.16, r * 0.13, '#f0d994'); blob(c, mx + r * 0.3, my + r * 0.35, r * 0.2, r * 0.16, '#f0d994');
      if (kind === 'leaves') for (let i = 0; i < 26; i++) {
        const edge = i % 2 ? W : 0, x = edge + (seeded(i) - 0.5) * W * 0.16, y = H * (0.25 + seeded(i + 11) * 0.85), r2 = 34 + seeded(i + 5) * 46;
        blob(c, x, y, r2, r2 * 0.8, i % 3 ? '#3f5f63' : '#507a6c');
      }
    }
  }
  function floorTiles(c, g, th) {
    const walkable = t => t && t.type !== 'void';
    for (const t of g.tiles) if (walkable(t)) { /* island edge */
      if (!walkable(g.tile(t.x, t.y + 1))) box(c, t.x - 0.02, t.y + 0.5, 1.04, 0.82, [0, 0, 0.18, 0.18], shade(th.side, -0.25));
    }
    for (const t of g.tiles) if (walkable(t)) {
      c.fillStyle = th.floor[(t.x + t.y) % 2]; c.fillRect(t.x - 0.01, t.y - 0.01, 1.02, 1.02);
      const n = seeded(t.x * 13 + t.y * 71);
      if (t.type === 'ice') { c.globalAlpha = 0.7; stroke(c, '#fff', 0.045, p => { p.moveTo(t.x + 0.2 + n * 0.3, t.y + 0.6); p.lineTo(t.x + 0.45 + n * 0.3, t.y + 0.35); }); c.globalAlpha = 1; }
      else if (n > 0.8) { c.globalAlpha = 0.25; star(c, t.x + 0.5, t.y + 0.5, 0.11, '#fff'); c.globalAlpha = 1; }
    }
    /* soft shadow under furniture */
    c.fillStyle = 'rgba(50,25,70,.16)';
    for (const t of g.tiles) if (g.solid(t) && walkable(g.tile(t.x, t.y + 1)) && !g.solid(g.tile(t.x, t.y + 1))) c.fillRect(t.x, t.y + 1, 1, 0.16);
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  }

  /* ---------- furniture ---------- */
  /* one lane of the serving belt: over the counter, out past the kitchen's edge and through a gate */
  function serving(c, t, now) {
    const L = 1 + root.MSC.Rules.BELT_OUT; c.rotate(Math.atan2(t.dir[1], t.dir[0])); box(c, -0.5, -0.5, L, 1, 0.02, '#fbfaf7', 0.03);
    c.save(); c.beginPath(); c.rect(-0.5, -0.5, L, 1); c.clip(); const o = (now * Rules.BELT_SPEED) % 0.5; for (let i = -2; i < L * 2; i++) stroke(c, '#cfcdda', 0.07, p => { const a = i * 0.5 + o; p.moveTo(a - 0.08, -0.16); p.lineTo(a + 0.06, 0); p.lineTo(a - 0.08, 0.16); }); c.restore();
    [-1, 1].forEach((s, i) => { if (t.rail[i]) box(c, -0.5, s * 0.45 - 0.05, L, 0.1, 0.02, '#ffcf4d', 0.03); }); box(c, L - 0.68, -0.5, 0.17, 1, 0.06, '#8a5cf0', 0.035); star(c, L - 0.6, 0, 0.1, '#ffe08f');
  }
  /* on an empty board: a big knife if this menu chops, a rolling pin if it rolls */
  function tools(c, g) {
    const pin = g.bakeOf('dough', true) || g.bakeOf('pastry', true), cut = !pin || [...g.menuParts].some(p => p.endsWith(':chop'));
    if (cut) { c.save(); c.translate(pin ? 0.16 : 0, 0.02); c.rotate(pin ? 0.12 : 0.45); c.scale(1.7, 1.7); method(c, 'knife'); c.restore(); }
    if (pin) { c.save(); c.translate(cut ? -0.16 : 0, 0.02); c.rotate(cut ? 0.5 : 0); c.scale(1.25, 1.25); method(c, 'pin'); c.restore(); }
  }
  function furniture(c, g, t, th, now) {
    const { x, y } = t, below = g.tile(x, y + 1), open = !below || !g.solid(below);
    const wall = t.type === 'wall', lift = wall ? 0.75 : LIFT;
    const top = wall ? shade(th.side, 0.25) : th.top, side = wall ? shade(th.side, -0.1) : th.side;
    if (open) {
      box(c, x, y + 1 - lift - 0.1, 1, lift + 0.1, [0, 0, 0.08, 0.08], side, 0.04);
      if (!wall && t.type !== 'sink' && t.type !== 'oven') { box(c, x + 0.14, y + 1 - lift + 0.09, 0.72, lift - 0.16, 0.05, shade(side, 0.13)); blob(c, x + 0.5, y + 1 - lift + 0.14, 0.05, 0.03, '#ffe08f'); }
      if (t.type === 'oven') { box(c, x + 0.12, y + 1 - lift + 0.06, 0.76, lift - 0.1, 0.06, '#b83c30'); c.globalAlpha = 0.75; blob(c, x + 0.5, y + 1 - lift / 2 + 0.02, 0.2, 0.05, t.item && t.item.hot ? '#ffb347' : '#7d6a9e'); c.globalAlpha = 1; }
    }
    box(c, x, y - lift, 1, 1, 0.07, top, 0.04);
    c.save(); c.translate(x + 0.5, y + 0.5 - lift);
    if (wall) { c.globalAlpha = 0.3; star(c, 0, 0, 0.17, '#fff'); c.globalAlpha = 1; }
    else {
      c.globalAlpha = 0.45; box(c, -0.42, -0.42, 0.84, 0.1, 0.05, '#fff'); c.globalAlpha = 1;
      if (t.type === 'board') { box(c, -0.37, -0.29, 0.74, 0.6, 0.12, '#d99b62', 0.04); box(c, -0.3, -0.23, 0.6, 0.47, 0.08, '#efbd85'); if (!t.item) tools(c, g); }
      if (t.type === 'mixer') { box(c, -0.42, -0.36, 0.84, 0.74, 0.14, '#ff8fa8', 0.04); box(c, -0.12, -0.5, 0.24, 0.26, 0.08, '#ff6f90', 0.04); }
      if (t.type === 'oven') { const hot = t.item && t.item.hot; box(c, -0.48, -0.62, 0.96, 1.08, 0.1, '#e2503f', 0.04); box(c, -0.48, -0.62, 0.96, 0.22, [0.1, 0.1, 0, 0], '#fff1dc', 0.035); for (const x of [-0.33, -0.12]) blob(c, x, -0.51, 0.065, 0.065, '#e2503f', 0.025); box(c, 0.06, -0.57, 0.32, 0.12, 0.03, '#3a2a36'); box(c, 0.12, -0.53, 0.2, 0.04, 0.01, '#8dffb0'); box(c, -0.4, -0.35, 0.8, 0.64, 0.07, hot ? '#ff9d47' : '#4a3540', 0.035); box(c, -0.3, 0.33, 0.6, 0.07, 0.035, '#dfe6ff', 0.03); }
      if (t.type === 'sink') { box(c, -0.48, -0.48, 0.96, 0.96, 0.1, '#8fcdf8', 0.04); box(c, -0.42, -0.26, 0.54, 0.66, 0.1, '#aebccb', 0.04); if (t.dirty) { box(c, -0.38, -0.22, 0.46, 0.58, 0.08, '#58c4f0'); for (let i = 0; i < 7; i++) blob(c, -0.33 + (i % 3) * 0.18, -0.14 + i * 0.07 + Math.sin(now * 2 + i) * 0.015, 0.06, 0.05, 'rgba(255,255,255,.85)'); } else blob(c, -0.15, 0.07, 0.07, 0.05, '#3b4454'); for (let i = 0; i < 5; i++) stroke(c, '#ffffff', 0.03, p => { p.moveTo(0.18, -0.2 + i * 0.13); p.lineTo(0.43, -0.2 + i * 0.13); }); stroke(c, INK, 0.12, p => { p.moveTo(-0.15, -0.42); p.lineTo(-0.15, -0.16); }); stroke(c, '#dfe6ff', 0.06, p => { p.moveTo(-0.15, -0.42); p.lineTo(-0.15, -0.16); }); blob(c, -0.32, -0.38, 0.05, 0.04, '#f0503f'); blob(c, 0.02, -0.38, 0.05, 0.04, '#2f7fe0'); }
      if (t.type === 'bin') { box(c, -0.5, -0.5, 1, 1, 0.07, '#a48ae6', 0.035); box(c, -0.37, -0.37, 0.74, 0.74, 0.05, '#1d1230', 0.03); blob(c, -0.13, 0.12, 0.12, 0.09, '#d9cfe6'); blob(c, 0.14, 0.17, 0.09, 0.08, '#f04a3c'); blob(c, 0.05, 0.05, 0.1, 0.07, '#f4efe4'); }
      if (t.type === 'return') { box(c, -0.46, -0.44, 0.92, 0.88, 0.1, '#8fcdf8', 0.035); blob(c, 0, 0, 0.39, 0.33, '#ffffff', 0.035); blob(c, 0, 0, 0.34, 0.28, '#2f78bb'); blob(c, 0, 0.05, 0.29, 0.21, '#4a9ddd'); }
      if (t.type === 'crate') { box(c, -0.42, -0.4, 0.84, 0.8, 0.12, '#a86d43', 0.045); box(c, -0.33, -0.31, 0.66, 0.6, 0.08, '#6f4530'); c.save(); c.translate(0, 0); c.scale(1.3, 1.3); Art.ingredient(c, { type: t.crate }); c.restore(); box(c, -0.42, 0.24, 0.84, 0.17, 0.06, '#c98a55', 0.04); }
      if (t.type === 'belt' || t.type === 'hatch') {
        const serve = t.type === 'hatch', flat = t.dir[0] !== 0; if (serve) { serving(c, t, now); c.restore(); return; } const near = k => { const n = g.tile(x + t.dir[0] * k, y + t.dir[1] * k); return n && n.type === 'belt' ? 0.53 : 0.5; }, a0 = -near(-1), len = near(1) - a0; /* over the outline between two tiles, so a run is one belt */
        c.save(); c.rotate(Math.atan2(t.dir[1], t.dir[0])); box(c, a0, -0.38, len, 0.76, 0, '#fbfaf7'); for (const s of [-1, 1]) { box(c, a0, s * 0.42 - 0.065, len, 0.13, 0, INK); box(c, a0, s * 0.42 - 0.04, len, 0.08, 0, '#ff9f6e'); } c.restore(); c.save(); c.beginPath(); c.rect(-0.5, -0.5, 1, 1); c.clip(); c.rotate(Math.atan2(t.dir[1], t.dir[0]));
        const o = (now * Rules.BELT_SPEED) % 0.5; for (let i = -2; i < 3; i++) stroke(c, '#cfcdda', 0.07, p => { const a = i * 0.5 + o; p.moveTo(a - 0.08, -0.16); p.lineTo(a + 0.06, 0); p.lineTo(a - 0.08, 0.16); });
        c.restore();
      }
    }
    c.restore();
  }
  /* Still furniture is drawn once and then stamped: it is most of the work in a frame. */
  const STILL = new Set(['counter', 'wall', 'bin', 'crate', 'return', 'board']);
  let sprites = new Map();
  function sprite(key, w, h, scale, draw) {
    let cv = sprites.get(key);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = Math.ceil(w * scale); cv.height = Math.ceil(h * scale);
      const b = cv.getContext('2d'); b.scale(scale, scale); draw(b);
      sprites.set(key, cv);
    }
    return cv;
  }
  function placed(c, g, t, th, now, px) {
    if (!px || !STILL.has(t.type)) return furniture(c, g, t, th, now);
    const key = [t.x, t.y, t.type === 'board' && !!t.item].join();
    const cv = sprite(key, 1.2, 2.1, px, b => { b.translate(0.1 - t.x, 0.95 - t.y); furniture(b, g, t, th, now); });
    c.drawImage(cv, t.x - 0.1, t.y - 0.95, cv.width / px, cv.height / px);
  }
  function onTop(c, g, t, now) {
    const cx = t.x + 0.5, cy = t.y + 0.5 - LIFT;
    if (t.type === 'sink' || t.type === 'return') {
      const sx = t.type === 'sink';
      for (let i = 0; i < Math.min(4, t.dirty); i++) { c.save(); c.translate(cx - (sx ? 0.15 : 0), cy + (sx ? 0.08 : 0) - i * 0.09); c.scale(sx ? 0.62 : 0.95, sx ? 0.62 : 0.95); Art.plate(c, null, true); c.restore(); }
      for (let i = 0; i < Math.min(5, t.clean); i++) { c.save(); c.translate(cx + (sx ? 0.3 : 0), cy + 0.05 - i * 0.08); c.scale(sx ? 0.55 : 0.95, sx ? 0.55 : 0.95); Art.plate(c, []); c.restore(); }
    }
    if (!t.item) return;
    let ox = 0, oy = 0;
    if (t.type === 'belt') { ox = t.dir[0] * t.beltT; oy = t.dir[1] * t.beltT; }
    c.save(); c.translate(cx + ox, cy + oy - 0.05);
    const k = t.item.kind === 'ing' ? 1.2 : 1.12; c.scale(k, k);
    if (t.item.hot && t.item.danger > 0) c.rotate(Math.sin(now * 34) * 0.05 * t.item.danger);
    Art.item(c, t.item, now); c.restore();
  }
  function flame(c, x, y, s, now) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (const [dx, k, f] of [[-0.24, 0.65, 1.3], [0.25, 0.7, 2.1], [0, 1, 0]]) {
      const h = (0.62 + Math.sin(now * 11 + f * 5) * 0.1) * k, sw = Math.sin(now * 8 + f) * 0.06;
      path(c, p => { p.moveTo(dx - 0.24 * k, 0.1); p.bezierCurveTo(dx - 0.32 * k, -h * 0.5, dx + sw - 0.05, -h * 0.6, dx + sw, -h); p.bezierCurveTo(dx + sw + 0.1, -h * 0.6, dx + 0.32 * k, -h * 0.5, dx + 0.24 * k, 0.1); p.quadraticCurveTo(dx, 0.24, dx - 0.24 * k, 0.1); }, '#ff7a4d', 0.04);
      path(c, p => { p.moveTo(dx - 0.13 * k, 0.1); p.quadraticCurveTo(dx - 0.14 * k, -h * 0.35, dx + sw * 0.5, -h * 0.6); p.quadraticCurveTo(dx + 0.14 * k, -h * 0.35, dx + 0.13 * k, 0.1); p.closePath(); }, '#ffd35c');
    }
    face(c, 0, -0.06, 0.2); c.restore();
  }
  function bar(c, x, y, q, col) { box(c, x - 0.36, y - 0.08, 0.72, 0.16, 0.08, '#fff', 0.045); if (q > 0.04) box(c, x - 0.32, y - 0.045, 0.64 * Math.min(1, q), 0.09, 0.045, col); }

  /* ---------- effects ---------- */
  function puff(x, y, n, cols, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (o.v || 1.6) * (0.4 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g || 0, r: (o.r || 0.09) * (0.6 + Math.random() * 0.8), t: 0, life: (o.life || 0.5) * (0.7 + Math.random() * 0.6), col: cols[i % cols.length], shape: o.shape });
    }
  }
  const pop = (x, y, s, col, size, life) => pops.push({ x, y, s, col, size: size || 0.42, t: 0, life: life || 1.2 });
  function onEvent(e, g) {
    const { x, y } = e, up = y - LIFT;
    switch (e.type) {
      case 'chop': case 'roll': puff(x, up, 3, [{ dough: '#fbe6bd', pastry: '#ffe59a', tomato: '#ff9483', apple: '#cfe88a', choc: '#a5673f', berry: '#ffa9bb' }[e.food] || '#fff'], { v: 1.8, up: 1.5, g: 7, r: 0.05 }); break;
      case 'chopped': puff(x, up, 6, ['#fff3a8', '#fff'], { shape: 'star', r: 0.09 }); break;
      case 'wash': puff(x - 0.2, up, 2, ['#fff', '#bdf0ff'], { up: 1, r: 0.07 }); break;
      case 'washed': puff(x + 0.2, up, 5, ['#fff'], { shape: 'star' }); break;
      case 'dash': puff(x, y, 6, ['#fff'], { r: 0.13, v: 1 }); break;
      case 'bump': puff(x, y - 0.4, 5, ['#ffe08f'], { shape: 'star', v: 2.4 }); break;
      case 'catch': puff(x, y - 0.5, 6, ['#fff3a8'], { shape: 'star', v: 2 }); break;
      case 'land': puff(x, y, 4, ['#fff'], { r: 0.08, v: 1 }); break;
      case 'splash': puff(x, y, 10, g.level.theme.voidKind === 'water' ? ['#c6f3ff', '#fff'] : ['#fff'], { up: 2, g: 6, r: 0.09 }); break;
      case 'fall': puff(x, y, 8, ['#fff', '#d9e7ff'], { r: 0.14 }); break;
      case 'respawn': case 'plate': puff(x, y - 0.3, 9, ['#fff3a8', '#ffc1d5', '#bcd8ff'], { shape: 'star' }); break;
      case 'portal': puff(x, y - 0.2, 12, ['#e0b3ff', '#9ff0e0'], { v: 2.2 }); break;
      case 'ding': puff(x, up - 0.3, 6, ['#fff'], { shape: 'star' }); pop(x, up - 0.55, 'Ready!', '#b9f5a4', 0.36); break;
      case 'fire': shake = 0.35; puff(x, up, 14, ['#ff7a4d', '#ffd35c', '#5a4a5a'], { up: 1.4, r: 0.12 }); break;
      case 'fireout': puff(x, up, 9, ['#fff', '#e3e3f3'], { r: 0.18, up: 0.8, life: 0.9 }); break;
      case 'trash': puff(x, up, 5, ['#8d7bb5'], { up: 1 }); break;
      case 'heart': puff(x, y - 0.8, 4, ['#ff7a9c', '#ffb3c7'], { shape: 'heart', up: 1, r: 0.1, life: 1 }); break;
      case 'bigheart': puff(x, y - 0.8, 24, ['#ff5c86', '#ff9dbb', '#ffd1df'], { shape: 'heart', up: 1.6, r: 0.17, v: 2.2, life: 1.5 }); pop(x, y - 1.3, 'Together!', '#ffc1d5', 0.46, 1.5); break;
      case 'served': cheer.fill(1.2); puff(x, up, 20, ['#fff3a8', '#ffc1d5', '#b9f5a4', '#bcd8ff'], { shape: 'star', v: 3, r: 0.12, life: 0.9 }); pop(x - 0.6, up - 0.4, '+' + e.score, '#fff3a8', 0.62, 1.6); pop(x - 0.6, up + 0.2, 'tip +' + e.tip + (e.combo > 1 ? '  x' + e.combo : ''), '#b9f5a4', 0.36, 1.6); break;
      case 'wrong': pop(x - 0.6, up - 0.4, 'Not on the list!', '#ff9d8f', 0.4, 1.5); break;
      case 'expired': shake = 0.2; if (e.fine) pop(g.w / 2, 1.2, '-' + e.fine, '#ff9d8f', 0.7, 1.4); break;
    }
  }
  function particles(c, dt) {
    bits = bits.filter(b => (b.t += dt) < b.life);
    for (const b of bits) {
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (!b.g) { b.vx *= 0.95; b.vy *= 0.95; }
      const q = 1 - b.t / b.life; c.globalAlpha = Math.min(1, q * 1.8);
      if (b.shape === 'star') star(c, b.x, b.y, b.r * (0.4 + q), b.col); else if (b.shape === 'heart') heart(c, b.x, b.y, b.r, b.col, 0.03); else blob(c, b.x, b.y, b.r * (0.5 + q * 0.5), undefined, b.col);
    }
    c.globalAlpha = 1;
  }

  /* ---------- whole frame ---------- */
  function view(g, W, H) {
    const top = Math.min(150, H * 0.2), bottom = Math.min(72, H * 0.1);
    const [x0, y0, x1, y1] = g.reach, w = x1 - x0, h = y1 - y0 + 0.7, s = Math.min((W - 40) / w, (H - top - bottom) / h);
    return { s, x: (W - w * s) / 2 - x0 * s, y: top + (H - top - bottom - h * s) / 2 + (0.45 - y0) * s, top };
  }
  function scene(c, g, o, now, dt) {
    const th = g.level.theme, list = [];
    for (const p of g.platforms) {
      const b = Math.sin(now * 2 + p.bx) * 0.03;
      if (th.voidKind === 'water') { path(c, q => { q.moveTo(p.x + p.w / 2, p.y + p.h / 2); q.ellipse(p.x + p.w / 2, p.y + p.h / 2 + b, p.w * 0.56, p.h * 0.55, 0, 0.32, TAU - 0.12); q.closePath(); }, '#6cc487', 0.05); stroke(c, '#93dfa3', 0.05, q => { for (const a of [1.2, 2.2, 3.2, 4.2, 5.2]) { q.moveTo(p.x + p.w / 2, p.y + p.h / 2 + b); q.lineTo(p.x + p.w / 2 + Math.cos(a) * p.w * 0.42, p.y + p.h / 2 + b + Math.sin(a) * p.h * 0.42); } }); }
      else if (th.voidKind === 'sky') { c.save(); c.translate(p.x + p.w / 2, p.y + p.h / 2 + b); c.beginPath(); for (const [a, d, r] of [[-0.34, 0.1, 0.3], [0.34, 0.1, 0.3], [-0.16, -0.15, 0.36], [0.2, -0.14, 0.36], [0, 0.2, 0.34]]) { c.moveTo(a * p.w + r * p.w, d * p.h); c.ellipse(a * p.w, d * p.h, r * p.w, r * p.h * 1.05, 0, 0, TAU); } c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffffff'; c.fill(); c.restore(); }
      else if (th.voidKind === 'lava') { box(c, p.x - 0.02, p.y - 0.02 + b, p.w + 0.04, p.h + 0.04, 0.3, '#6d5560', 0.05); box(c, p.x + 0.25, p.y + 0.22 + b, p.w - 0.5, p.h - 0.5, 0.25, '#8d7280'); }
      else { stroke(c, 'rgba(255,224,143,.35)', 0.5, q => { q.moveTo(p.x + 0.3, p.y + p.h + 0.1); q.lineTo(p.x + p.w - 0.3, p.y + p.h + 0.1); }); box(c, p.x - 0.05, p.y - 0.05 + b, p.w + 0.1, p.h + 0.1, 0.4, '#ffcf66', 0.05); star(c, p.x + p.w / 2, p.y + p.h / 2 + b, 0.45, '#ffe9a6'); }
    }
    for (const t of g.portals) { const q = now * 2; for (let i = 0; i < 3; i++) { c.globalAlpha = 0.85 - i * 0.2; blob(c, t.x + 0.5, t.y + 0.5, 0.44 - i * 0.12 + Math.sin(q + i) * 0.02, 0.36 - i * 0.1, ['#7d4fc9', '#c08bff', '#e9d2ff'][i]); } c.globalAlpha = 1; for (let i = 0; i < 4; i++) star(c, t.x + 0.5 + Math.cos(q + i * 1.57) * 0.4, t.y + 0.5 + Math.sin(q + i * 1.57) * 0.33, 0.06, '#fff3cf'); }

    for (const t of g.tiles) if (t.type === 'belt' && t.item) list.push([t.y + 1.002, () => onTop(c, g, t, now)]); /* food rides over the next tile, so after all of its row */
    for (const t of g.tiles) if (g.solid(t)) list.push([t.y + 1, () => {
      placed(c, g, t, th, now, o.px); if (t.type !== 'belt') onTop(c, g, t, now);
      if (t.fire > 0) flame(c, t.x + 0.5, t.y + 0.5 - LIFT, 0.6 + t.fire * 0.6, now);
    }]);
    for (const f of g.floor) list.push([f.y, () => { c.globalAlpha = 0.2; blob(c, f.x, f.y + 0.12, 0.25, 0.1, INK); c.globalAlpha = 1; c.save(); c.translate(f.x, f.y - 0.06); Art.item(c, f.item, now); c.restore(); }]);
    g.players.forEach((p, i) => { if (!p.dead) list.push([p.y, () => chef(c, g, p, i, o, now, dt)]); });
    for (const d of g.leaving) list.push([d.y + d.dir[1] * d.gone + 1.01, () => { const k = 1.12 * Math.min(1, 0.4 + (d.len - d.gone) * 2); c.save(); c.translate(d.x + d.dir[0] * d.gone, d.y + d.dir[1] * d.gone - LIFT - 0.05); c.scale(k, k); Art.plate(c, d.parts); c.restore(); }]);
    for (const f of g.flying) list.push([f.y + 1.5, () => { c.globalAlpha = 0.22; blob(c, f.x, f.y, 0.2, 0.09, INK); c.globalAlpha = 1; c.save(); c.translate(f.x, f.y - f.z - 0.2); c.rotate(f.d * 1.6); c.scale(1.15, 1.15); Art.item(c, f.item, now); c.restore(); }]);
    list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());

    for (const e of g.embers) { const x = e.x + 0.5, y = e.y + 0.5 - LIFT, u = Math.min(1, e.t / Rules.EMBER_FLY), q = Math.max(0, (u - 0.3) / 0.7); /* lava on its way, and where it lands */
      stroke(c, Math.floor(now * 8) % 2 ? '#ff3a1c' : '#ffd35c', 0.08, p => p.ellipse(x, y, 0.95 - u * 0.5, 0.75 - u * 0.4, 0, 0, TAU)); if (q > 0) { const r = 0.24 + (1 - q) * 0.12; blob(c, x + (1 - q) * 3, y - (1 - q) * 9, r, r, '#ff7a1f', 0.04); blob(c, x + (1 - q) * 3, y - (1 - q) * 9 - 0.05, r * 0.5, r * 0.5, '#ffd35c'); } }
    /* target outlines, progress, warnings above everything */
    g.players.forEach((p, i) => {
      if (p.dead || p.falling || g.phase !== 'play') return;
      const t = !p.aiming && g.target(p);
      if (t) { const q = 0.03 + i * 0.05, a = t.y - LIFT, up = a + q - (t.type === 'oven' ? 0.12 : 0); corners(c, [[t.x + q, up], [t.x + 1 - q, up], [t.x + 1 - q, a + 1 - q], [t.x + q, a + 1 - q]], 0.035, TEAM[i]); if (nameOf(t)) { c.save(); c.translate(t.x + 0.5, a - 0.12); c.scale(0.01, 0.01); text(c, nameOf(t), 0, 0, 32, '#fff8ea'); c.restore(); } }
      if (p.aiming) for (let k = 1; k <= 8; k++) { const d = k / 8 * p.range, z = Rules.arc(d, p.range); blob(c, p.x + p.fx * d, p.y + p.fy * d - z, k === 8 ? 0.17 : 0.065, k === 8 ? 0.13 : 0.065, TEAM[i], 0.035); }
    });
    for (const t of g.tiles) {
      const x = t.x + 0.5, y = t.y - LIFT - 0.12, it = t.item;
      if (t.prog > 0 && (t.type === 'board' || t.type === 'sink')) bar(c, x, y, t.prog, '#7ed98a');
      if (!it || !it.contents || !it.contents.length) continue;
      if (it.kind === 'bowl' && it.state !== 'done') { /* what is inside */
        const n = it.contents.length; it.contents.forEach((k, j) => { c.save(); c.translate(x + (j - (n - 1) / 2) * 0.27, y - 0.24); blob(c, 0, 0, 0.14, 0.14, '#fff', 0.03); c.scale(0.4, 0.4); Art.ingredient(c, { type: k }); c.restore(); });
      }
      if (it.state === 'cooking') bar(c, x, y, it.prog / g.cookNeed(it), '#ffb347');
      else if (it.state === 'done' && it.hot && it.danger > 0) { if (dt && Math.random() < dt * (3 + it.danger * 9)) bits.push({ x, y: y + 0.2, vx: 0, vy: -0.6, g: 0, r: 0.08 + it.danger * 0.05, t: 0, life: 0.8, col: it.danger > 0.6 ? '#6b5d6b' : '#b9afb9' }); if (Math.sin(now * (8 + it.danger * 16)) > -0.3) { path(c, p => { p.moveTo(x, y - 0.38); p.lineTo(x + 0.27, y + 0.08); p.lineTo(x - 0.27, y + 0.08); p.closePath(); }, it.danger > 0.6 ? '#ff6b5e' : '#ffd35c', 0.06); box(c, x - 0.03, y - 0.22, 0.06, 0.15, 0.03, INK); blob(c, x, y - 0.01, 0.035, undefined, INK); } }
      else if (it.state === 'done') { blob(c, x, y, 0.16, 0.16, '#7ed98a', 0.045); stroke(c, '#fff', 0.055, p => { p.moveTo(x - 0.07, y); p.lineTo(x - 0.01, y + 0.06); p.lineTo(x + 0.08, y - 0.06); }); }
      else if (it.state === 'burnt' && Math.random() < 0.2) bits.push({ x, y: y + 0.2, vx: 0, vy: -0.7, g: 0, r: 0.14, t: 0, life: 0.9, col: '#5a4a5a' });
    }
    if (dt) for (const p of g.players) if (p.spraying) for (let k = 0; k < 2; k++) { const a = Math.atan2(p.fy, p.fx) + (Math.random() - 0.5) * 0.7; bits.push({ x: p.x + p.fx * 0.4, y: p.y - 0.3 + p.fy * 0.3, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, g: 0, r: 0.15, t: 0, life: 0.45, col: '#f4f8ff' }); }
    particles(c, dt);
    pops = pops.filter(p => (p.t += dt) < p.life);
  }
  function chef(c, g, p, i, o, now, dt) {
    if (p.moving) walk[i] += dt * 13;
    cheer[i] = Math.max(0, cheer[i] - dt);
    const party = g.phase === 'over' && g.stars() > 0 && !p.falling, id = o.chefs[i]; danced[i] = party ? danced[i] + dt : 0;
    const move = party ? Art.dance(id, danced[i], i) : p.held || p.falling ? null : Art.hooray(cheer[i]);
    if (party && Math.random() < dt * 8) puff(p.x + (Math.random() - 0.5) * 2, p.y - 2, 2, ['#ffd35c', '#ff8fae', '#7fe3d0', '#8fc1ff'], { shape: Math.random() < 0.4 ? 'star' : undefined, v: 0.6, g: 1.8, r: 0.08, life: 1.6 });
    c.save(); c.translate(p.x, p.y);
    if (p.falling > 0) { const q = p.falling / 0.6; c.translate(0, (1 - q) * 0.7); c.scale(q, q); c.rotate((1 - q) * 3); }
    else { c.globalAlpha = 0.22; blob(c, 0, 0.08, 0.33, 0.14, INK); c.globalAlpha = 1; c.lineWidth = 0.05; c.strokeStyle = TEAM[i]; c.beginPath(); c.ellipse(0, 0.08, 0.38, 0.17, 0, 0, TAU); c.stroke(); }
    if (p.dashT > 0) c.scale(1.1, 0.9);
    const held = () => { if (!p.held || party) return; c.save(); c.translate(p.fx * 0.3, -0.24 + Math.max(-0.12, p.fy * 0.12)); Art.item(c, p.held, now); c.restore(); };
    if (p.fy < -0.35) held();
    c.save(); c.scale(1.18, 1.18);
    Art.chef(c, id, { move, fx: party ? 0 : p.fx, fy: party ? 1 : p.fy, walk: walk[i], moving: p.moving && !party, carry: !!p.held && !party, work: p.work ? (g.workable(p.work) || 'chop') : '', t: now + i * 1.3, scarf: TEAM[i], cheer: party || cheer[i] > 0 || p.heart > 0 });
    c.restore();
    if (p.fy >= -0.35) held();
    if (o.solo === i || (o.solo === undefined && g.phase === 'ready')) { const y = -1.2 + Math.sin(now * 5) * 0.05; path(c, q => { q.moveTo(-0.13, y); q.lineTo(0.13, y); q.lineTo(0, y + 0.16); q.closePath(); }, TEAM[i], 0.045); }
    if (o.names && o.names[i]) { c.save(); c.translate(0, -1.42); c.scale(0.01, 0.01); text(c, o.names[i], 0, 0, 32, TEAM[i]); c.restore(); }
    if (p.heart > 0) { const q = Math.min(1, (1.4 - p.heart) * 6); heart(c, 0, -1.2, 0.2 * q * (1 + Math.sin(now * 10) * 0.08), '#ff5c86', 0.045); }
    c.restore();
  }

  /* ---------- order cards, score, clock ---------- */
  function method(c, kind) {
    if (kind === 'knife') { path(c, p => { p.moveTo(-0.07, 0.05); p.lineTo(-0.07, -0.24); p.quadraticCurveTo(0.12, -0.17, 0.11, 0.05); p.closePath(); }, '#eef2ff', 0.03); box(c, -0.06, 0.04, 0.09, 0.18, 0.03, '#8a5a9c', 0.03); }
    if (kind === 'bowl') { path(c, p => { p.moveTo(-0.21, -0.08); p.bezierCurveTo(-0.18, 0.22, 0.18, 0.22, 0.21, -0.08); p.closePath(); }, '#7cc8e8', 0.035); stroke(c, INK, 0.05, p => { p.moveTo(0, 0); p.lineTo(0.12, -0.22); }); }
    if (kind === 'pin') { c.save(); c.rotate(-0.5); box(c, -0.27, -0.03, 0.54, 0.06, 0.03, '#e8546e', 0.03); box(c, -0.17, -0.075, 0.34, 0.15, 0.06, '#d9a062', 0.035); c.restore(); }
    if (kind === 'oven') { box(c, -0.2, -0.24, 0.4, 0.44, 0.06, '#e2503f', 0.035); box(c, -0.2, -0.24, 0.4, 0.11, [0.06, 0.06, 0, 0], '#fff1dc', 0.03); for (const x of [-0.1, 0, 0.1]) blob(c, x, -0.185, 0.022, 0.022, '#e2503f'); box(c, -0.13, -0.06, 0.26, 0.19, 0.03, '#ffb347', 0.03); }
  }
  /* a card's shopping list, in groups: what goes in the bowl together, then how it goes on; toppings alone */
  function partsOf(recipe) {
    return recipe.parts.map(part => {
      const bake = Data.BAKES[part], [type, chop] = part.split(':');
      return bake ? { items: Data.MIXES[bake.from], how: bake.rolled ? ['bowl', 'pin', 'oven'] : ['bowl', 'oven'] } : { items: [type], how: chop ? ['knife'] : [] };
    });
  }
  /* pictures made by the 3D renderer, by name; empty when drawing flat */
  let icons = null;
  function setIcons(v) { icons = v; sprites = new Map(); }
  const picture = (c, name, x, y, size) => c.drawImage(icons[name], x - size / 2, y - size / 2, size, size);
  function cardFace(c, w, h, recipe) {
    if (icons) picture(c, 'dish ' + recipe.id, w / 2, h * 0.36, h * 0.72);
    else { c.save(); c.translate(w / 2, h * 0.37); c.scale(h * 0.74, h * 0.74); Art.plate(c, recipe.parts); c.restore(); }
    const groups = partsOf(recipe), n = groups.reduce((s, q) => s + q.items.length, 0), z = Math.min(h * 0.31, (w - 10 - (groups.length - 1) * 5) / n); let x = (w - n * z - (groups.length - 1) * 5) / 2;
    for (const q of groups) {
      const wide = q.items.length * z; if (q.items.length > 1) { c.globalAlpha = 0.5; box(c, x - 1, h * 0.61, wide + 2, h * 0.37, 7, '#cfe6f2'); c.globalAlpha = 1; }
      q.items.forEach((type, i) => { const cx = x + (i + 0.5) * z, cy = h * 0.73; if (icons) picture(c, type, cx, cy, z * 1.08); else { c.save(); c.translate(cx, cy); c.scale(z * 1.25, z * 1.25); Art.ingredient(c, { type }); c.restore(); } });
      q.how.forEach((k, i) => { const s = Math.min(h * 0.24, wide / q.how.length * 1.9); c.save(); c.translate(x + (i + 0.5) * wide / q.how.length, h * 0.905); c.scale(s, s); method(c, k); c.restore(); });
      x += wide + 5;
    }
  }
  function card(c, x, y, w, h, order, now) {
    const q = order.t / order.max, late = q < 0.25, enter = Math.min(1, order.age * 4), wob = late ? Math.sin(now * 18) * 2 : 0;
    c.save(); c.translate(x + wob, y - (1 - enter) * h);
    box(c, 0, -14, w, h + 14, [0, 0, 16, 16], late ? '#ffdcd5' : '#fff8ea', 3);
    box(c, 9, 7, w - 18, 9, 4.5, '#e7dbea'); box(c, 9, 7, Math.max(6, (w - 18) * q), 9, 4.5, q > 0.5 ? '#7ed98a' : q > 0.25 ? '#ffc14d' : '#ff6b5e');
    const px = c.getTransform().a, still = sprite(['card', order.recipe.id, Math.round(w), Math.round(h), px.toFixed(2)].join(), w, h, px, b => cardFace(b, w, h, order.recipe));
    c.drawImage(still, 0, 0, still.width / px, still.height / px);
    c.restore();
  }
  function display(c, g, W, H, v, now, o) {
    const h = v.top - 12, w = Math.min(h * 0.98, (W - 60) / 5 - 8);
    g.orders.forEach((q, i) => card(c, 14 + i * (w + 8), 0, w, h, q, now));
    const hh = Math.min(56, H * 0.08), y = H - hh - 10;
    /* score */
    box(c, 14, y, 190, hh, hh / 2, '#fff8ea', 3); star(c, 14 + hh * 0.55, y + hh / 2, hh * 0.33, '#ffd35c', 3);
    text(c, String(g.score), 14 + hh * 1.1, y + hh / 2 + 1, hh * 0.52, INK, { align: 'left', line: false });
    if (g.combo > 1) { c.save(); c.translate(232, y + hh / 2); c.rotate(-0.08); const k = 1 + Math.sin(now * 6) * 0.05; c.scale(k, k); text(c, 'x' + g.combo, 0, 0, hh * 0.6, '#ffc1d5'); c.restore(); }
    /* star goals */
    const goal = g.goals, gx = W / 2 - 130;
    box(c, gx, y + hh * 0.32, 260, hh * 0.36, hh * 0.18, 'rgba(255,248,234,.92)', 3);
    const f = Math.min(1, g.score / goal[2]); if (f > 0.03) box(c, gx + 4, y + hh * 0.32 + 4, 252 * f, hh * 0.36 - 8, (hh * 0.36 - 8) / 2, '#ffc14d');
    goal.forEach(s => star(c, gx + 4 + 252 * s / goal[2], y + hh / 2, hh * 0.27, g.score >= s ? '#ffd35c' : '#cfc3dd', 3));
    /* clock */
    const s = Math.ceil(g.timeLeft), hurry = s <= 30, k = hurry ? 1 + Math.sin(now * 8) * 0.03 : 1;
    c.save(); c.translate(W - 14 - 75, y + hh / 2); c.scale(k, k); box(c, -75, -hh / 2, 150, hh, hh / 2, hurry ? '#ffb3a3' : '#fff8ea', 3);
    blob(c, -75 + hh * 0.52, 0, hh * 0.3, undefined, '#bcd8ff', 3); stroke(c, INK, 3, p => { p.moveTo(-75 + hh * 0.52, -hh * 0.17); p.lineTo(-75 + hh * 0.52, 0); p.lineTo(-75 + hh * 0.66, hh * 0.05); });
    text(c, Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), -75 + hh * 1.0, 1, hh * 0.5, INK, { align: 'left', line: false }); c.restore();
    if (g.phase === 'ready') { const n = Math.ceil(g.countdown), q = g.countdown % 1; c.save(); c.translate(W / 2, H / 2); c.scale(1 + q * 0.4, 1 + q * 0.4); text(c, String(n), 0, 0, Math.min(W, H) * 0.24, '#ffd35c'); c.restore(); const z = Math.min(21, W / 56); c.font = '800 ' + z + 'px ' + FONT; const tw = c.measureText(g.level.tip).width + z * 2.4; box(c, W / 2 - tw / 2, H * 0.72 - z * 1.2, tw, z * 2.4, z * 1.2, '#fff8ea', 3); text(c, g.level.tip, W / 2, H * 0.72 + 1, z, INK, { line: false }); }
    else if (g.t < 3.8) text(c, 'Cook!', W / 2, v.y + v.s * 0.6, Math.min(W, H) * 0.12, '#b9f5a4');
    g.players.forEach((p, i) => { if (p.dead > 0 && !p.away) { const s = v.at ? v.at(p.spawn.x, 0.4, p.spawn.y) : [v.x + p.spawn.x * v.s, v.y + p.spawn.y * v.s]; text(c, String(Math.ceil(p.dead)), s[0], s[1], v.s * 0.6, TEAM[i]); } });
  }

  function frame(c, g, W, H, ratio, dt, o) {
    clock += dt; shake = Math.max(0, shake - dt);
    const key = [g.level.id, W, H, ratio].join(), v = view(g, W, H);
    if (!cache || cache.key !== key) {
      const cv = document.createElement('canvas'); cv.width = W * ratio; cv.height = H * ratio;
      const b = cv.getContext('2d'); b.scale(ratio, ratio); backdrop(b, W, H, g.level.theme); b.translate(v.x, v.y); b.scale(v.s, v.s); floorTiles(b, g, g.level.theme);
      cache = { key, cv }; sprites = new Map();
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cache.cv, 0, 0); c.scale(ratio, ratio);
    c.save(); c.translate(v.x + Math.sin(clock * 70) * shake * 12, v.y + Math.cos(clock * 60) * shake * 9); c.scale(v.s, v.s);
    scene(c, g, { ...o, px: v.s * ratio }, clock, dt); c.restore();
    for (const p of pops) { const q = p.t / p.life; c.globalAlpha = Math.min(1, (1 - q) * 3); text(c, p.s, v.x + p.x * v.s, v.y + (p.y - q * 0.7) * v.s, p.size * v.s * Math.min(1, 0.4 + p.t * 5), p.col); }
    c.globalAlpha = 1; display(c, g, W, H, v, clock, o);
  }
  /* four slim corners of a square, given as its points on the screen */
  function corners(c, P, w, col) {
    const to = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    for (const [width, style] of [[w * 2, 'rgba(40,22,58,.45)'], [w, col]]) stroke(c, style, width, p => P.forEach((q, i) => { const a = to(q, P[(i + 3) % 4], 0.2), b = to(q, P[(i + 1) % 4], 0.2); p.moveTo(...a); p.lineTo(...q); p.lineTo(...b); }));
  }
  /* what a box of ingredients holds, while a chef stands at it */
  const nameOf = t => t && t.type === 'crate' && Data.INGREDIENTS[t.crate].name;
  /* everything flat that sits on top of the 3D picture. at(x, height, z) gives screen pixels */
  function overlay(c, g, W, H, dt, o, at) {
    clock += dt; const now = clock, v = view(g, W, H); bits = [];
    const names = [];
    const badge = (p, size, f) => { c.save(); c.translate(p[0], p[1]); c.scale(size, size); f(); c.restore(); };
    if (o.markers) {
      g.players.forEach((p, i) => {
        if (p.dead || p.falling || g.phase !== 'play' || (o.solo !== undefined && o.solo !== i)) return;
        const t = !p.aiming && g.target(p);
        if (t) { /* slim corners round what the chef faces; round an oven they go up to its roof */
          const q = 0.01 + names.filter(n => n === t).length * 0.08, back = t.type === 'oven' ? 1.16 : 0.62;
          corners(c, [[q, back, q], [1 - q, back, q], [1 - q, 0.62, 1 - q], [q, 0.62, 1 - q]].map(([a, h, b]) => at(t.x + a, h, t.y + b)), Math.max(2, v.s * 0.04), TEAM[i]); names[i] = t;
        }
        if (p.aiming) for (let k = 1; k <= 8; k++) { const d = k / 8 * p.range, s = at(p.x + p.fx * d, Rules.arc(d, p.range) + 0.35 * (1 - k / 8) + 0.08, p.y + p.fy * d); blob(c, s[0], s[1], v.s * (k === 8 ? 0.18 : 0.07), v.s * (k === 8 ? 0.12 : 0.07), TEAM[i], 3); }
      });
      for (const t of g.tiles) {
        const it = t.item, x = t.x + 0.5, z = t.y + 0.5;
        if (t.prog > 0 && (t.type === 'board' || t.type === 'sink')) badge(at(x, 1.05, z), v.s, () => bar(c, 0, 0, t.prog, '#7ed98a'));
        if (!it || !it.contents || !it.contents.length) continue;
        const p = at(x, 1.15, z);
        if (it.kind === 'bowl' && it.state !== 'done' && icons) { const n = it.contents.length; it.contents.forEach((k, j) => { const cx = p[0] + (j - (n - 1) / 2) * v.s * 0.32, cy = p[1] - v.s * 0.3; blob(c, cx, cy, v.s * 0.165, v.s * 0.165, '#fff8ea', 2.5); picture(c, k, cx, cy, v.s * 0.3); }); }
        badge(p, v.s, () => {
          if (it.state === 'cooking') bar(c, 0, 0, it.prog / g.cookNeed(it), '#ffb347');
          else if (it.state === 'done' && it.hot && it.danger > 0) { if (Math.sin(now * (8 + it.danger * 16)) > -0.3) { path(c, q => { q.moveTo(0, -0.38); q.lineTo(0.27, 0.08); q.lineTo(-0.27, 0.08); q.closePath(); }, it.danger > 0.6 ? '#ff6b5e' : '#ffd35c', 0.06); box(c, -0.03, -0.22, 0.06, 0.15, 0.03, INK); blob(c, 0, -0.01, 0.035, undefined, INK); } }
          else if (it.state === 'done') { blob(c, 0, 0, 0.16, 0.16, '#7ed98a', 0.045); stroke(c, '#fff', 0.055, q => { q.moveTo(-0.07, 0); q.lineTo(-0.01, 0.06); q.lineTo(0.08, -0.06); }); }
        });
      }
      g.players.forEach((p, i) => {
        if (p.dead || p.falling) return;
        if (o.names && o.names[i]) { const s = at(p.x, 1.75, p.y); text(c, o.names[i], s[0], s[1], Math.max(13, v.s * 0.24), TEAM[i]); }
        if (o.solo === i || (o.solo === undefined && g.phase === 'ready')) badge(at(p.x, 1.45 + Math.sin(now * 5) * 0.05, p.y), v.s, () => path(c, q => { q.moveTo(-0.13, 0); q.lineTo(0.13, 0); q.lineTo(0, 0.16); q.closePath(); }, TEAM[i], 0.045));
      });
      for (const t of new Set(names)) if (nameOf(t)) { const s = at(t.x + 0.5, 1.3, t.y + 0.5); text(c, nameOf(t), s[0], s[1], v.s * 0.34, '#fff8ea'); }
      pops = pops.filter(p => (p.t += dt) < p.life);
      for (const p of pops) { const q = p.t / p.life, s = at(p.x, 0.9 + q * 0.7, p.y + LIFT); c.globalAlpha = Math.min(1, (1 - q) * 3); text(c, p.s, s[0], s[1], p.size * v.s * Math.min(1, 0.4 + p.t * 5), p.col); }
      c.globalAlpha = 1;
    }
    if (o.hud > 0.01) { c.save(); c.globalAlpha = Math.min(1, o.hud); display(c, g, W, H, { ...v, at }, clock, o); c.restore(); }
  }
  /* small still picture of a level for the level list */
  function thumb(cv, level) {
    const g = new root.MSC.Game(level, { seed: 1 }), c = cv.getContext('2d'), [x0, y0, x1, y1] = g.reach, w = x1 - x0, h = y1 - y0, s = Math.min(cv.width / (w + 0.6), cv.height / (h + 0.9));
    backdrop(c, cv.width, cv.height, level.theme);
    c.translate((cv.width - w * s) / 2 - x0 * s, (cv.height - (h + 0.4) * s) / 2 + (0.4 - y0) * s); c.scale(s, s); floorTiles(c, g, level.theme);
    const keep = [bits, pops]; g.players = []; scene(c, g, { chefs: [] }, 1, 0); [bits, pops] = keep;
  }
  function reset() { bits = []; pops = []; shake = 0; cheer.fill(0); danced.fill(0); }
  /* one piece of furniture with what stands on it, for the recipe pages */
  function station(c, g, t) { furniture(c, g, t, g.level.theme, 0); onTop(c, g, t, 0); }
  root.MSC.Render = { station, frame, overlay, setIcons, view, thumb, onEvent, reset, backdrop, TEAM, text };
})(window);
