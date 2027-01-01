/* Bakery Rush - how to make a dish, on one drawn page: every step in order, joined by arrows. */
(function (root) {
  'use strict';
  const { Data, Art, Render } = root.MSC, { INK, TAU } = Art;
  const WIDE = 1600, TOP = 325, LOW = 740;            // the page, and the heights of its two rows
  const PAPER = '#fff8ea', BLUE = '#cfe6f2', ARROW = '#ff7a6e';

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
    list.push({ at: 'plate', title: 'Plate it', hint: toppings.length ? ['Put it all on a plate,', 'in any order.'] : ['Put it on', 'a clean plate.'], from: [{ bake: base }, ...toppings], loose, to: { dish: recipe.parts } });
    list.push({ at: 'hatch', title: 'Serve', hint: ['Put the plate on', 'the white belt.'], from: [{ dish: recipe.parts }] });
    return list;
  }
  const nameOf = q => q.type ? Data.INGREDIENTS[q.type].name : '';
  /* the same page in words, for those who cannot see the drawing */
  const words = (recipe, use) => recipe.name + '. ' + steps(recipe).map((s, i) => (i + 1) + ', ' + s.title + (s.from.some(nameOf) ? ' ' + s.from.map(nameOf).filter(Boolean).join(' and ') : '') + ': ' + s.hint.join(' ').replace('{use}', use)).join(' ');
  const height = recipe => recipe.parts.length > 1 ? 1016 : 570;

  /* Where everything goes. Pictures and arrows only, so that it can be checked without a canvas */
  function layout(recipe) {
    const list = steps(recipe), line = list.filter(s => !s.side), n = line.length, first = n > 4 ? 405 : 440, gap = (1462 - first) / (n - 1), things = [], arrows = [], stations = [];
    line.forEach((s, i) => stations.push({ s, no: list.indexOf(s) + 1, x: first + i * gap, y: TOP, size: 215 }));
    const box = { x: 62, w: 150, h: line[0].from.length * 134 + 16 }; box.y = TOP - box.h / 2;
    line[0].from.forEach((q, i) => things.push({ q, x: box.x + box.w / 2, y: box.y + 75 + i * 134, size: 104, plus: i > 0 }));
    arrows.push({ p: [[box.x + box.w + 14, TOP], [first - 84, TOP]] });
    for (let i = 1; i < n; i++) { const a = first + (i - 1) * gap + 80, b = first + i * gap - (i === n - 1 ? 120 : 84); arrows.push({ p: [[a, TOP + 24], [b, TOP + 24]] }); if (line[i - 1].to) things.push({ q: line[i - 1].to, x: (a + b) / 2, y: TOP - 40, size: line[i - 1].to.dish ? 104 : 88, carried: true }); }
    const plate = stations[n - 2].x, side = list.find(s => s.side), { loose } = line[n - 2];
    /* under the plate: what is chopped comes from the left, what goes on as it is from the right */
    if (side) {
      const x = plate - Math.max(gap, 250); stations.push({ s: side, no: list.indexOf(side) + 1, x, y: LOW, size: 215 }); things.push({ q: side.from[0], x: x - 245, y: LOW, size: 130, name: true });
      arrows.push({ p: [[x - 176, LOW], [x - 84, LOW]] }, { p: [[x + 80, LOW], [plate - 34, LOW], [plate - 34, TOP + 212]], bend: true }); things.push({ q: side.to, x: plate - 104, y: LOW - 70, size: 100, carried: true });
    }
    loose.forEach(q => { things.push({ q, x: plate + 190, y: LOW, size: 130, name: true }); arrows.push({ p: [[plate + 112, LOW], [plate + 34, LOW], [plate + 34, TOP + 212]], bend: true }); });
    return { list, stations, things, arrows, box };
  }

  const stills = new Map();
  /* a picture from the 3D renderer, made when first needed. key: what it shows */
  function still(world, key, ...how) { if (still.of !== world) { stills.clear(); still.of = world; } if (!stills.has(key)) { stills.set(key, world.picture(...how)); world.cut = true; } return stills.get(key); }
  /* one piece of this kitchen standing alone, with the tools and the tray that belong to it */
  function alone(game, recipe, s) {
    const at = s.at === 'plate' ? 'counter' : s.at, real = game.tiles.find(t => t.type === at && (at !== 'counter' || !t.item)) || game.tiles.find(t => t.type === at) || { type: at, dir: [0, 1], rail: [true, true] };
    const t = { ...real, x: 20, y: 20, /* the lamps at the corners stay out of sight */ item: at === 'mixer' ? { kind: 'bowl', contents: [], state: 'empty', prog: 0 } : at === 'oven' ? { kind: 'tray', contents: [], state: 'empty', prog: 0 } : at === 'counter' ? { kind: 'plate', parts: recipe.parts } : null, fire: 0, prog: 0, dirty: 0, clean: 0 };
    if (at === 'hatch') Object.assign(t, { dir: [1, 0], rail: [true, true] });
    /* a board shows the one tool this step needs */
    const tool = new Set(at === 'board' ? [s.to.type === 'dough' ? 'crust' : s.to.type === 'pastry' ? 'shell' : s.to.type + ':chop'] : []);
    return [Object.create(game, { tiles: { value: [t] }, tile: { value: () => undefined }, menuParts: { value: tool }, embers: { value: [] }, platforms: { value: [] }, w: { value: 40 }, h: { value: 40 } }), t];
  }

  function arrow(c, { p, bend }) {
    const a = p[p.length - 2], b = p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], e = [b[0] - d[0] * 24, b[1] - d[1] * 24];
    const shaft = q => { q.moveTo(...p[0]); if (bend) q.arcTo(...p[1], ...e, 46); q.lineTo(...e); };
    c.lineCap = 'round'; for (const [w, col] of [[22, INK], [12, ARROW]]) { Art.stroke(c, col, w, shaft); }
    Art.path(c, q => { q.moveTo(b[0] + d[0] * 6, b[1] + d[1] * 6); q.lineTo(e[0] - d[1] * 25 - d[0] * 6, e[1] + d[0] * 25 - d[1] * 6); q.lineTo(e[0] + d[1] * 25 - d[0] * 6, e[1] - d[0] * 25 - d[1] * 6); q.closePath(); }, ARROW, 5);
  }

  /* c: a 2D context scaled so that the page is WIDE units wide. o: { game, world (or null for the flat look), use: what the Use key is called } */
  function draw(c, recipe, o) {
    const H = height(recipe), { stations, things, arrows, box } = layout(recipe), { world, game } = o, M = root.MSC.Models;
    const text = (s, x, y, size, fill = INK, align) => Render.text(c, s, x, y, size, fill, { line: false, align });
    const show = (q, x, y, z) => {
      if (world) {
        const pic = q.dish ? still(world, 'dish ' + q.dish, 260, 0.12, 0.8, b => M.plate(b, q.dish), 0.68) : q.bake ? still(world, 'bake ' + q.bake, 220, 0.1, 0.62, b => M.baked[q.bake](b, 1), 0.68) : still(world, q.type + !!q.chopped, 220, q.chopped ? 0.05 : 0.17, 0.62, b => M.ingredient(b, q), q.chopped ? 0.8 : 0.45);
        c.drawImage(pic, x - z / 2, y - z / 2, z, z);
      } else { c.save(); c.translate(x, y); c.scale(z * (q.dish ? 1 : 1.35), z * (q.dish ? 1 : 1.35)); if (q.dish) Art.plate(c, q.dish); else if (q.bake) Art.dish(c, [q.bake]); else Art.ingredient(c, q); c.restore(); }
    };
    c.save(); Art.box(c, 4, 4, WIDE - 8, H - 8, 44, PAPER, 8);
    text(recipe.name, WIDE / 2, 62, 58); Art.stroke(c, '#ffd35c', 9, q => { q.moveTo(WIDE / 2 - 150, 102); q.quadraticCurveTo(WIDE / 2, 112, WIDE / 2 + 150, 101); });
    Art.box(c, box.x, box.y, box.w, box.h, 30, BLUE, 4);
    for (const a of arrows) arrow(c, a);
    for (const s of stations) {
      const [g, t] = alone(game, recipe, s.s), z = s.size;
      if (world) c.drawImage(still(world, ['at', game.level.stage, s.s.at, s.s.at === 'board' ? s.s.title + s.s.to.type : s.s.at === 'plate' ? recipe.parts : ''].join(), 440, 0.3, s.s.at === 'hatch' ? 2.55 : 1.95, b => { const shift = s.s.at === 'hatch' ? -1.08 : -0.5; b.push(shift - 20, 0, -20.5); M.kitchen(b, g); world.furnish(g, b, []); b.pop(); }, 0.72), s.x - z * 0.62, s.y - z * 0.62, z * 1.24, z * 1.24);
      else { c.save(); c.translate(s.x, s.y); const k = z * (s.s.at === 'hatch' ? 0.42 : 0.74); c.scale(k, k); c.translate((s.s.at === 'hatch' ? -1 : -0.5) - 20, -20.45); Render.station(c, g, t); c.restore(); }
      /* its number, what to do, and how: over the upper row, under the lower one */
      const up = s.y === TOP, y = up ? s.y - 168 : s.y + 166, lines = s.s.hint.map(h => h.replace('{use}', o.use));
      c.font = '800 34px sans-serif'; Art.blob(c, s.x - 84, y, 25, 25, '#ffd35c', 5); text(String(s.no), s.x - 84, y + 2, 30); text(s.s.title, s.x - 48, y + 2, 34, INK, 'left');
      lines.forEach((h, i) => text(h, s.x, (up ? s.y + 156 : y + 40) + i * 27, 23, '#6b5479'));
    }
    for (const q of things) { if (q.plus) { Art.blob(c, q.x, q.y - 67, 17, 17, '#ffffff', 4); text('+', q.x, q.y - 66, 30); } show(q.q, q.x, q.y, q.size); if (q.name) text(nameOf(q.q), q.x, q.y + 92, 25); }
    c.restore();
  }
  root.MSC.Guide = { WIDE, steps, words, height, layout, draw };
})(typeof window !== 'undefined' ? window : globalThis);
