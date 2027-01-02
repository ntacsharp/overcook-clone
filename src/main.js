/* Bakery Rush - screens, saving and the main loop. */
(function (root) {
  'use strict';
  const { Data, Game, Art, Render, Guide, Audio, Input, World, Drive: { Drive, STOPS, MARKS, SITES, region } } = root.MSC;
  const STEP = 1 / 60, KEY = 'bakery-rush.v1';
  const stage = document.getElementById('stage'), ui = document.getElementById('ui'), ctx = stage.getContext('2d');
  const save = { best: {}, all: false, name: '', chefs: ['flan', 'mochi'], cozy: false, solo: false, music: 0.5, sfx: 0.7, input: null, known: null, look: 'auto', blur: false, sharp: 1, camera: !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('midnight-snack-club.v1')) || {}; /* saved under the game's first name */
    if (!s.sharp) delete s.blur; /* saved while motion blur was on by default */
    for (const k of Object.keys(save)) if (s[k] !== undefined && s[k] !== null) save[k] = s[k];
    if (!Array.isArray(save.chefs) || !save.chefs.every(c => Art.CHEFS.some(d => d.id === c))) save.chefs = ['flan', 'mochi'];
    if (!Array.isArray(save.known) && save.best) save.known = Data.LEVELS.filter(l => save.best[l.id]).flatMap(l => l.menu); /* saved before there were recipe pages */
  } catch (e) { /* damaged or blocked storage: start fresh */ }
  if (!Array.isArray(save.known)) save.known = [];
  Input.load(save.input); Audio.setVolume('music', save.music); Audio.setVolume('sfx', save.sfx);
  function store() { save.input = Input.save(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* playing still works */ } }

  /* ---------- 3D, with the flat drawing as a safety net ---------- */
  let world = null, trouble = '';
  const speed = new root.MSC.Engine.Pace(), repace = () => speed.reset(), pace = dt => { if (!document.hidden) speed.tick(dt, world.engine, save.look === 'auto'); };
  const LOOKS = { auto: 'Automatic', high: 'High', medium: 'Medium', low: 'Low', flat: 'Flat' };
  function chip() { const g = world.engine.gl, d = g.getExtension('WEBGL_debug_renderer_info'); return d ? String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; }
  function setLook() {
    if (save.look === 'flat') { Render.setIcons(null); return; }
    try {
      if (!world) { /* a canvas whose context died cannot be used again, so start from a fresh one */
        const old = document.getElementById('world'), fresh = old.cloneNode(); old.replaceWith(fresh); world = new World(fresh);
      }
      world.blur = save.blur; world.cinematic = save.camera; world.engine.scale = 1; repace();
      world.engine.setQuality(save.look !== 'auto' ? save.look : /NVIDIA|GeForce|Radeon (RX|Pro)|Apple M|Arc/i.test(chip()) ? 'high' : 'medium');
      if (world.icons) Render.setIcons(world.icons);
    } catch (e) { fail(e); }
  }
  function fail(e) { trouble = 'This computer could not start 3D, so the flat look is on.'; console.warn('3D is off:', e.message); Render.setIcons(null); if (world) { const x = world.engine.gl.getExtension('WEBGL_lose_context'); if (x && !world.lost) x.loseContext(); } world = null; }
  /* 'on', 'wait' while shaders compile, or 'off' */
  function solid() {
    if (!world || save.look === 'flat' || trouble) return 'off';
    if (world.lost) { fail(new Error('the graphics driver restarted')); return 'off'; }
    try { if (!world.icons) { if (!world.ready()) return 'wait'; Render.setIcons(world.icons); } return world.engine.ready() ? 'on' : 'wait'; } catch (e) { fail(e); return 'off'; }
  }
  let game = null, paused = false, active = 0, W = 0, H = 0, ratio = 1, last = 0, acc = 0, t = 0, onFrame = null, back = null, finished = 0, lock = 0;
  let trip = null, fresh = false, tapped = false, noDrive = false, card = ''; /* the bus on the night route; fresh: Grab was let go since arriving */
  const App = root.MSC.App = { get net() { return net; }, get game() { return game; }, get world() { return world; }, get trip() { return trip; }, get solid() { return solid(); }, save, get screen() { return ui.firstElementChild && ui.firstElementChild.dataset.name; } };

  function el(html) { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }
  function show(name, html, o = {}) {
    Input.cancelCapture(); onFrame = o.frame || null; back = o.back || null; trip = o.trip || null; Input.playing = !!trip;
    ui.classList.toggle('dim', !!o.dim);
    ui.replaceChildren(el('<section class="screen" data-name="' + name + '">' + html + '</section>'));
    ui.scrollTop = 0;
    const first = !trip && (ui.querySelector('[autofocus]') || ui.querySelector('button:not([data-mouse])'));
    if (first) first.focus({ preventScroll: true });
    return ui.firstElementChild;
  }
  const on = (s, f) => ui.querySelectorAll(s).forEach(b => b.addEventListener('click', () => { Audio.unlock(); Audio.play('click'); f(b); }));
  const starsHtml = n => [0, 1, 2].map(i => i < n ? '<b>★</b>' : '★').join('');

  /* ---------- playing online ---------- */
  /* one picture of a chef on a square canvas */
  function portrait(cv, id) { const c = cv.getContext('2d'), w = cv.width, v = icons(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w); if (v) c.drawImage(v['chef ' + id], 0, 0, w, w); else { c.translate(w / 2, w * 0.91); c.scale(w * 0.85, w * 0.85); Art.chef(c, id, { fx: 0, fy: 0.6, t: 1 }); } }
  /* .stand canvases show living chefs. In 3D they are windows onto world.menu(); flat, this draws them. dataset.chef says
     who, `since` when that chef was picked: then its own move begins */
  function stands(s) {
    if (solid() !== 'on') s.querySelectorAll('.stand').forEach((cv, i) => {
      const c = cv.getContext('2d'), id = cv.dataset.chef; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 380, 380); c.translate(190, 345); c.scale(212, 212);
      Art.chef(c, id, { fx: Math.sin(t + i * 2) * 0.5, fy: 0.6, t: t + i, walk: 0, scarf: Render.TEAM[i], cheer: (t + i * 2) % 5 > 4, move: Art.move(id, t - cv.since) });
    });
  }
  const icons = () => solid() === 'on' && world.icons;
  const net = root.MSC.Online({
    show, on: (s, f) => on(s, f), save, store, icons, portrait, stands, time: () => t, title: () => title(), levels: () => levels(), playing: () => !!game,
    clear() { game = null; paused = false; Input.playing = false; Audio.music('menu'); },
    map(m) { game = null; paused = false; guide = m; if (m.list || !byBus()) list(); else drive(); },
    progress(cheer) { if (cheer) party = 6; if (App.screen === 'levels') list(); card = ''; },
    round(i, g) { begin(i, g); }
  });
  let guide = null; /* where the creator of the room has put us on the map */
  /* whose stars and open kitchens count: a friend sees the ones of whoever made the room */
  const book = () => net.guest ? net.live.progress : save;
  const crew = () => net.live ? net.chefs : save.chefs;
  const alone = () => net.live ? net.host && net.live.room.alone : save.solo;
  /* online there is one chef for each computer, and all its keys and gamepads move it */
  function mine() { const [a, b] = Input.readAll(), m = { x: a.x || b.x, y: a.y || b.y }; for (const k of ['grab', 'use', 'dash', 'heart']) m[k] = a[k] || b[k]; return m; }
  /* only for the mouse: a friend still mashing Grab, or pushing the bus, must not walk out of the room by accident */
  const leaveButton = '<button tabindex="-1" data-mouse data-leave>Leave the room</button>';
  const home = () => net.live ? net.lobby() : chefs();

  /* ---------- screens ---------- */
  function title() {
    game = null; Input.playing = false; Audio.music('menu');
    show('title', '<h1><span>Bakery</span><span>Rush</span></h1><p class="light">Eleven small spirits, one borrowed kitchen, and a very hungry night.</p><button class="big" autofocus data-a="play">Play</button><div class="row"><button data-a="online">Play online</button><button data-a="lan">Same network</button></div><div class="row"><button data-a="how">How to play</button><button data-a="keys">Controls</button><button data-a="gfx">Graphics</button><button data-a="sound">Sound</button></div>');
    on('[data-a]', b => ({ play: chefs, online: () => net.setup({}), lan: () => net.setup({ lan: true }), how: how, keys: () => keys(title), gfx: () => graphics(title), sound: () => sound(title) })[b.dataset.a]());
  }
  let picked = [0, 0]; /* when each player's chef was picked: that is when their move begins */
  function chefs() {
    picked = [t + 0.35, t + 0.9];
    const side = i => '<div class="panel p' + (i + 1) + '"><strong>' + (save.solo ? (i ? 'Your second chef' : 'Your chef') : 'Player ' + (i + 1)) + '</strong><canvas class="stand" width="380" height="380"></canvas><strong data-n style="font-size:24px"></strong><span class="muted" data-b></span><div class="faces">' + Art.CHEFS.map(d => '<button data-face="' + i + ',' + d.id + '" aria-label="' + d.name + '"><canvas width="104" height="104"></canvas></button>').join('') + '</div><span class="muted" data-pad></span></div>';
    let drawn; const s = show('chefs', '<h2>Pick your spirits</h2><div class="pick">' + side(0) + side(1) + '</div><div class="row"><button data-solo>One person</button><button data-cozy>Cozy mode</button></div><p class="light" data-note></p><div class="row"><button data-back>Back</button><button class="big" autofocus data-go>To the kitchens</button></div>', {
      back: title,
      frame: () => {
        stands(s);
        const icons = solid() === 'on' && world.icons; if (icons !== drawn) { drawn = icons; s.querySelectorAll('[data-face]').forEach(b => { const id = b.dataset.face.split(',')[1], c = b.firstElementChild.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 104, 104); if (icons) c.drawImage(icons['chef ' + id], 0, 0); else { c.translate(52, 95); c.scale(88, 88); Art.chef(c, id, { fx: 0, fy: 0.6, t: 1 }); } }); }
        const list = Input.pads();
        s.querySelectorAll('[data-pad]').forEach((e, i) => { e.textContent = (Input.padFor(i, list) ? 'Gamepad, or ' : '') + 'keys ' + ['up', 'left', 'down', 'right'].map(a => Input.keysFor(i, a)).join(' '); });
      }
    });
    const paint = () => {
      s.querySelectorAll('.stand').forEach((cv, i) => { cv.dataset.chef = save.chefs[i]; cv.since = picked[i]; });
      s.querySelectorAll('.pick .panel').forEach((p, i) => { const d = Art.CHEFS.find(q => q.id === save.chefs[i]); p.querySelector('[data-n]').textContent = d.name; p.querySelector('[data-b]').innerHTML = d.blurb + '<br><b>★ ' + d.move + '</b>'; p.querySelectorAll('[data-face]').forEach(b => { const on = b.dataset.face === i + ',' + d.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); });
      s.querySelector('[data-solo]').classList.toggle('on', save.solo); s.querySelector('[data-cozy]').classList.toggle('on', save.cozy);
      s.querySelector('[data-note]').textContent = save.solo ? 'One person: you run both chefs. Press the Heart button to swap.' : save.cozy ? 'Cozy mode: more time, patient customers, slow burning, no penalties.' : 'Two people, one kitchen. Try Cozy mode for a calmer first night.';
    };
    paint();
    on('[data-face]', b => { const [i, id] = b.dataset.face.split(','); save.chefs[i] = id; picked[i] = t; Audio.play('ding'); store(); paint(); });
    on('[data-solo]', () => { save.solo = !save.solo; store(); chefs(); });
    on('[data-cozy]', () => { save.cozy = !save.cozy; store(); paint(); });
    on('[data-back]', title); on('[data-go]', levels);
  }
  const photos = [];
  let rung = -1; /* the stop that last rang its bell */
  const L = Data.LEVELS, stageLevels = s => L.filter(l => l.stageNo === s);
  /* a stage opens when the first kitchen of the one before it is done; its kitchens open one after another.
     Older saves knew one kitchen per stage, by the stage's name: those stages stay open */
  const been = s => !!book().best[Data.STAGES[s].id] || stageLevels(s).some(l => book().best[l.id]);
  const stageOpen = s => book().all || s === 0 || been(s) || been(s - 1);
  const open = i => book().all || stageOpen(L[i].stageNo) && (L[i].part === 0 || !!book().best[L[i].id] || !!book().best[L[i - 1].id]);
  const next = () => Math.max(0, L.findIndex((l, i) => open(i) && !book().best[l.id]));
  /* what a stop on the map looks like: closed, new, done */
  const state = i => !open(i) ? 0 : book().best[L[i].id] ? 2 : 1;
  const before = i => L[i].part ? L[i - 1].name : Data.STAGES[L[i].stageNo - 1].name;
  const byBus = () => !noDrive && solid() !== 'off';
  /* for looking round: every kitchen open at once. Stars and scores stay as they are, and it can be turned off again */
  const allButton = () => '<button tabindex="-1" data-all aria-pressed="' + save.all + '"' + (save.all ? ' class="on"' : '') + '>' + (save.all ? 'All levels unlocked' : 'Unlock all levels') + '</button>';
  const unlock = again => on('[data-all]', () => { save.all = !save.all; store(); if (net.host) net.live.room.progress({ all: save.all }); Audio.play(save.all ? 'bigheart' : 'ding'); again(); });
  let party = 0; /* seconds the bus still cheers about the round just played */
  function levels() { if (byBus()) drive(); else list(); }
  function leave(stars) { levels(); if (trip && stars) { party = 6; Audio.play('bigheart'); if (net.host) net.live.room.progress({ party: true }); } }
  /* the night route: drive the bus to a kitchen and press Grab or Use there */
  function drive() {
    const from = net.guest ? -1 : game ? game.index : -1, at = net.guest ? guide.at : from < 0 ? next() : from, parked = net.guest ? guide.parked : from >= 0, guest = net.guest; game = null; party = 0; land = -1; fresh = tapped = false; card = ''; acc = 0;
    if (document.activeElement) document.activeElement.blur();
    show('drive', '<div class="row">' + (guest ? leaveButton : '<button tabindex="-1" data-back>' + (net.host ? 'Room and link' : 'Back') + ' <small>Esc</small></button><button tabindex="-1" data-list>Level list <small>Tab</small></button>' + allButton()) + '</div><div class="panel sign" aria-live="polite"></div>', { back: guest ? null : home, trip: new Drive(at, parked) });
    if (net.host) net.live.room.map({ at, parked, best: save.best, all: save.all });
    on('[data-leave]', net.leave); on('[data-back]', home); on('[data-list]', list); unlock(() => { card = ''; const b = ui.querySelector('[data-all]'); b.textContent = save.all ? 'All levels unlocked' : 'Unlock all levels'; b.classList.toggle('on', save.all); b.setAttribute('aria-pressed', save.all); }); ui.querySelectorAll('button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault())); /* Enter and Space stay with the bus */
  }
  let land = -1; /* which region's tune plays on the map */
  function road(dt) {
    acc += dt; party = Math.max(0, party - dt); const raw = net.live ? [mine()] : Input.readAll(), press = !net.guest && (tapped || raw.some(p => p.grab || p.use)); tapped = false;
    while (acc >= STEP) { acc -= STEP; if (net.guest) { net.drive(trip, raw[0]); continue; } const wheel = Drive.wheel(net.host ? [...raw, ...net.live.room.inputs()] : raw); trip.step(STEP, wheel); if (net.host) net.live.room.bus(trip, wheel); }
    /* every region has its own tune. Near a border nothing changes, so that it cannot flicker */
    const here = region(trip.x, trip.z); if (here.a !== land && (land < 0 || here.k > 0.6)) { land = here.a; Audio.music(SITES[land].id, true); }
    for (const e of trip.events) Audio.play(e.type); const heard = trip.events.length;
    const i = trip.stop; if (!press) fresh = true; else if (fresh) { fresh = false; if (i >= 0 && open(i)) return start(i); if (i >= 0) Audio.play('wrong'); }
    try { world.drive(trip, W, H, ratio, dt, { chefs: crew(), k: acc / STEP, state, stars: i => book().best[L[i].id] ? book().best[L[i].id].stars : 0, party, wide: raw.some(p => p.heart) }); } catch (e) { console.warn('The night route is off:', e.message); noDrive = true; return list(); }
    for (const e of trip.events.slice(heard)) Audio.play(e.type); trip.events.length = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, stage.width, stage.height); ctx.scale(ratio, ratio);
    const at = (x, y, z, big) => { const p = world.spot(x, y, z); return p && [...p, Math.max(big ? 17 : 14, Math.min(big ? 30 : 24, H * (big ? 0.62 : 0.5) / p[2]))]; };
    MARKS.forEach((m, k) => { const p = at(m.x, 4.4, m.z, true); if (p) Render.text(ctx, (k + 1) + '. ' + Data.STAGES[k].name, p[0], p[1], p[3], stageOpen(k) ? '#fff0d8' : '#cfc6e2'); });
    STOPS.forEach((s, k) => { const p = k !== i && at(s.x, 0.1, s.z + 1.5), b = book().best[L[k].id]; if (p) Render.text(ctx, L[k].code + (b ? ' ' + '★'.repeat(b.stars) : ''), p[0], p[1], p[3], !open(k) ? '#cfc6e2' : b ? '#ffd35c' : '#ffffff'); });
    const key = i + ' ' + (i < 0 ? '' : state(i)); if (key === card) return; card = key;
    const kbd = a => '<kbd>' + Input.keysFor(0, a) + '</kbd> or <kbd>' + Input.keysFor(1, a) + '</kbd>', l = L[i], b = l && book().best[l.id];
    ui.querySelector('.sign').innerHTML = i < 0 ? 'Drive onto a glowing pie. ' + kbd('dash') + ' to dash, hold ' + kbd('heart') + ' to see the whole map.' : '<strong>' + l.code + ' ' + l.name + '</strong><div class="where">' + l.place + '</div>' + (open(i) ? stars(b) + '<div>' + (b ? 'Best ' + b.score + '. ' : '') + (net.guest ? '<span data-owner></span> can start this kitchen.' : 'Press ' + kbd('grab') + ' to cook here.') + '</div>' : '<div>Closed for now. Cook in ' + before(i) + ' first.</div>');
    const who = ui.querySelector('[data-owner]'); if (who) who.textContent = net.owner;
    if (i >= 0 && i !== rung) Audio.play(open(i) ? 'ding' : 'warn'); rung = i;
  }
  const stars = b => '<span class="stars" aria-label="' + (b ? b.stars : 0) + ' of 3 stars">' + starsHtml(b ? b.stars : 0) + '</span>';
  function list() {
    const guest = net.guest; game = null; Audio.music('menu'); if (net.host) net.live.room.map({ at: next(), list: true, best: save.best, all: save.all });
    const first = next();
    const s = show('levels', '<h2>Tonight’s kitchens</h2><div class="levels">' + L.map((l, i) => {
      const b = book().best[l.id];
      return (l.part ? '' : '<h3>' + (l.stageNo + 1) + '. ' + l.place + '</h3>') + '<button class="level" data-l="' + i + '"' + (open(i) && !guest ? '' : ' disabled') + (guest && open(i) ? ' data-open' : '') + (i === first ? ' autofocus' : '') + '><canvas width="400" height="240"></canvas><span>' + l.code + ' ' + l.name + '</span>' + stars(b) + '<small>' + (open(i) ? (b ? 'Best ' + b.score : 'New!') : 'Finish ' + before(i) + ' first') + '</small></button>';
    }).join('') + '</div>' + (noDrive ? '<p class="light">The driving map did not start. Refresh the page (F5) to bring it back.</p>' : '') + (guest ? '<p class="light" data-owner></p><div class="row">' + leaveButton + '</div>' : '<div class="row"><button data-back>' + (net.host ? 'Room and link' : 'Back') + '</button>' + (noDrive || solid() === 'off' ? '' : '<button data-drive>Drive there</button>') + allButton().replace(' tabindex="-1"', '') + '</div>'), { back: guest ? null : home });
    if (guest) s.querySelector('[data-owner]').textContent = net.owner + ' chooses the kitchen.'; on('[data-leave]', net.leave); let near = -1;
    const pics = [...s.querySelectorAll('canvas')]; pics.forEach((cv, i) => { if (photos[i] && solid() === 'on') cv.getContext('2d').drawImage(photos[i], 0, 0); else Render.thumb(cv, L[i]); });
    const at = s.querySelector('[data-l="' + first + '"]'); if (at) at.scrollIntoView({ block: 'center' });
    onFrame = () => { /* one 3D picture per frame, kept for next time */
      if (guest && net.live && net.live.near !== near) { near = net.live.near; s.querySelectorAll('.level').forEach((e, i) => e.classList.toggle('near', i === near)); } /* where the bus is */
      const i = L.findIndex((_, k) => { if (photos[k]) return false; const r = pics[k].getBoundingClientRect(); return r.bottom > -100 && r.top < H + 100; }); if /* only those in sight */ (i < 0 || solid() !== 'on') return;
      try { photos[i] = world.thumb(Data.LEVELS[i], 400, 240); } catch (e) { fail(e); return; }
      const c = pics[i].getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(photos[i], 0, 0);
    };
    on('[data-l]', b => start(+b.dataset.l)); on('[data-back]', home); on('[data-drive]', drive); unlock(() => { list(); const b = ui.querySelector('[data-all]'); b.focus(); b.scrollIntoView({ block: 'nearest' }); });
  }
  function how() {
    const k = a => '<kbd>' + Input.keysFor(0, a) + '</kbd> or <kbd>' + Input.keysFor(1, a) + '</kbd>';
    show('how', '<h2>How to play</h2><div class="panel how">' + [
      ['Pick a kitchen', 'Drive the snack bus with your move keys; it goes the way you push. Dash works too, and holding Heart shows the whole map. Stop on a glowing pie and press Grab or Use.'],
      ['Grab ' + k('grab'), 'Pick up, put down, take dough out of a bowl, lift a bake onto a plate, serve on the white belt with the star gate.'],
      ['Use ' + k('use'), 'Empty hands at a board: chop, or roll dough flat. At the sink: wash. Holding food: throw. A tap throws it close, a longer hold throws it farther; let go when the marker is where you want it. Holding the extinguisher: spray.'],
      ['Dash ' + k('dash'), 'A quick burst. Mind the edges, and each other.'],
      ['Heart ' + k('heart'), 'Send some love. Do it together, close by, for a surprise.'],
      ['Orders', 'Cards along the top show each bake. Things in one blue box go in the same bowl. Serve the left one first to build a combo, up to x4.'],
      ['Baking', 'Mix in a bowl: flour and milk is bread dough, flour and butter is pastry. With an egg they turn into cake batter and choux. Then bake it. Left in too long it darkens and smokes, then burns black and catches fire. Take it out when the warning flashes.'],
      ['Flat or not', 'Rolled dough bakes into a pizza base, rolled pastry into a tart. Not rolled, they become a baguette and a croissant.'],
      ['Burnt it?', 'Put out the flames, then empty the tray into the bin. You keep the tray. The same goes for a wrong mix in a bowl.'],
      ['Plates', 'Dirty plates come back beside the serving belt. Wash them in the sink.']
    ].map(r => '<div><h3>' + r[0] + '</h3>' + r[1] + '</div>').join('') + '</div><button data-back autofocus>Got it</button>', { back: title });
    on('[data-back]', title);
  }
  const ACTION_NAMES = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', grab: 'Grab', use: 'Use / throw', dash: 'Dash', heart: 'Heart' };
  function keys(from) {
    let shown = '';
    const s = show('keys', '<h2>Controls</h2><div class="panel"><table><tr><th></th><th style="color:#d8483b">Player 1</th><th style="color:#11857b">Player 2</th><th>Gamepad</th></tr>' + Input.ACTIONS.map(a => '<tr><td>' + ACTION_NAMES[a] + '</td>' + [0, 1].map(i => '<td><button data-k="' + i + ',' + a + '">' + Input.keysFor(i, a) + '</button></td>').join('') + '<td>' + ({ grab: 'A', use: 'X', dash: 'B', heart: 'Y' }[a] || 'Stick or D-pad') + '</td></tr>').join('') + '</table><p class="muted" style="margin-top:12px">Click a key to change it. <strong>Key tester:</strong> hold what you both would hold. If a key does not light up, your keyboard cannot send that many at once, so pick others or use a gamepad.</p><p data-test style="min-height:44px;margin-top:6px"></p></div><div class="row"><button data-swap>Swap gamepads</button><button data-reset>Reset keys</button><button data-back autofocus>Done</button></div>', {
      back: from,
      frame: () => { const now = [...Input.down].map(k => '<kbd class="lit">' + Input.label(k).replace(/[<&]/g, '') + '</kbd>').join(''); if (now !== shown) s.querySelector('[data-test]').innerHTML = shown = now; }
    });
    s.querySelector('[data-swap]').classList.toggle('on', Input.swapped);
    on('[data-k]', b => { const [i, a] = b.dataset.k.split(','); b.textContent = 'Press…'; b.classList.add('on'); Input.capture(code => { if (code !== 'Escape') Input.rebind(+i, a, code); store(); keys(from); }); });
    on('[data-swap]', b => { Input.swapped = !Input.swapped; b.classList.toggle('on', Input.swapped); store(); });
    on('[data-reset]', () => { Input.reset(); store(); keys(from); }); on('[data-back]', from);
  }
  function graphics(from) {
    const pick = (k, v, label) => '<button data-set="' + k + '" data-v="' + v + '"' + (String(save[k]) === String(v) ? ' class="on"' : '') + '>' + label + '</button>';
    const s = show('graphics', '<h2>Graphics</h2><div class="panel" style="max-width:640px"><strong>Quality</strong><div class="choice">' + Object.keys(LOOKS).map(k => pick('look', k, LOOKS[k])).join('') + '</div><strong>Motion blur and soft backgrounds (High only)</strong><div class="choice">' + pick('blur', true, 'On') + pick('blur', false, 'Off') + '</div><strong>Cinematic camera</strong><div class="choice">' + pick('camera', true, 'On') + pick('camera', false, 'Off') + '</div><p class="muted" data-info></p></div><button data-back autofocus>Done</button>', { back: from, dim: !!game, frame: () => {
      const m = solid(), txt = trouble || (m === 'off' ? 'Flat look: lightest on the computer.' : m === 'wait' ? 'Preparing 3D…' : 'Running on ' + chip().replace(/^ANGLE \(([^,]+, )?/, '').replace(/ Direct3D.*| \(0x.*/, '') + ', ' + LOOKS[world.engine.quality].toLowerCase() + ' quality, drawing at ' + (world.engine.targets ? world.engine.targets.w + ' × ' + world.engine.targets.h : '') + '.');
      const e = s.querySelector('[data-info]'); if (e.textContent !== txt) e.textContent = txt;
    } });
    on('[data-set]', b => { const v = b.dataset.v; save[b.dataset.set] = v === 'true' ? true : v === 'false' ? false : v; trouble = ''; setLook(); store(); graphics(from); const again = ui.querySelector('[data-set="' + b.dataset.set + '"][data-v="' + v + '"]'); if (again) again.focus(); });
    on('[data-back]', from);
  }
  function sound(from) {
    show('sound', '<h2>Sound</h2><div class="panel" style="max-width:420px"><p><label>Music <input type="range" min="0" max="1" step="0.05" data-v="music" value="' + save.music + '"></label></p><p style="margin-top:14px"><label>Effects <input type="range" min="0" max="1" step="0.05" data-v="sfx" value="' + save.sfx + '"></label></p></div><button data-back autofocus>Done</button>', { back: from, dim: !!game });
    ui.querySelectorAll('[data-v]').forEach(r => r.addEventListener('input', () => { save[r.dataset.v] = +r.value; Audio.unlock(); Audio.setVolume(r.dataset.v, +r.value); if (r.dataset.v === 'sfx') Audio.play('pick'); store(); }));
    on('[data-back]', from);
  }

  /* ---------- playing ---------- */
  function start(i) {
    const ids = net.host && net.live.room.begin(i, { best: save.best, all: save.all }); begin(i, new Game(Data.LEVELS[i], ids ? { cozy: net.live.room.cozy, chefs: ids.length } : { cozy: save.cozy })); if (ids) net.live.room.play(game);
    teach();
  }
  function begin(i, g) {
    game = g; game.index = i;
    if (world && world.engine.scale < 1) { world.engine.scale = Math.min(1, world.engine.scale / 0.86); repace(); } /* a new round gets another chance at sharper */
    hearts[0] = true; /* Heart may still be held from the map: it swaps chefs only after being let go */
    paused = false; active = 0; acc = 0; finished = 0; Render.reset(); ui.replaceChildren(); ui.classList.remove('dim');
    back = null; onFrame = null; trip = null; Input.playing = true; Input.down.clear(); Audio.stop(); Audio.music(g.level.stage);
    if (document.activeElement) document.activeElement.blur(); if (net.guest) teach();
  }
  /* before the count: a page for every dish on tonight's menu that was never cooked before. Online, friends read their own
     pages, and the round waits for them as it waits for a slow computer */
  function teach() {
    const ids = game.level.menu.filter(id => !save.known.includes(id)); if (!ids.length) return;
    if (!net.guest) { paused = true; if (net.host) net.live.room.pause('recipe'); }
    Input.playing = false; recipe(ids, 0, resume, true);
  }
  /* one dish on one page, and a button to the next. done: what comes after the last */
  function recipe(ids, i, done, fresh) {
    const r = Data.RECIPES[ids[i]], last = i === ids.length - 1, use = Input.label(Input.binds[0].use[0]) + (Input.binds[1].use[0] === Input.binds[0].use[0] ? '' : ' or ' + Input.label(Input.binds[1].use[0]));
    if (!save.known.includes(ids[i])) { save.known.push(ids[i]); store(); }
    const turn = k => recipe(ids, k, done, fresh), go = () => { if (t > lock) { if (last) done(); else turn(i + 1); } }; let drawn;
    const s = show('recipe', '<canvas class="page" role="img"></canvas><div class="row">' + (i ? '<button data-prev>Back</button>' : '') + (ids.length > 1 ? '<span class="light">' + (i + 1) + ' of ' + ids.length + '</span>' : '') + '<button class="big" autofocus data-next>' + (!last ? 'Next recipe' : fresh ? 'Let’s bake!' : 'Got it') + '</button></div>', { dim: true, back: done, frame: () => {
      if (net.guest && game && game.phase !== 'ready' && fresh) return done(); /* the others could not wait any longer */
      const cv = s.querySelector('.page'), w = Math.round(cv.clientWidth * ratio); if (!w || w === drawn) return; drawn = w;
      cv.width = w; cv.height = Math.round(w * Guide.HIGH / Guide.WIDE); Guide.draw(cv, r, { game, use, head: fresh ? 'A new recipe!' : 'How to make' });
    } });
    const cv = s.querySelector('.page'); cv.setAttribute('aria-label', Guide.words(r, use));
    lock = t + 0.5; /* Grab may still be down from the map */
    on('[data-next]', go); on('[data-prev]', () => turn(i - 1));
  }
  const recipes = from => recipe(game.level.menu, 0, from, false);
  function pause() {
    if (!game || game.phase === 'over') return;
    if (net.guest) return menu();
    paused = true; Input.playing = false; if (net.host) net.live.room.pause('menu');
    show('pause', '<h2>Paused</h2><button class="big" autofocus data-a="go">Keep cooking</button><div class="row"><button data-a="recipes">Recipes</button><button data-a="again">Start over</button><button data-a="keys">Controls</button><button data-a="gfx">Graphics</button><button data-a="sound">Sound</button><button data-a="quit">Leave kitchen</button></div>', { dim: true, back: resume });
    on('[data-a]', b => ({ go: resume, recipes: () => recipes(pause), again: () => start(game.index), keys: () => keys(pause), gfx: () => graphics(pause), sound: () => sound(pause), quit: levels })[b.dataset.a]());
  }
  /* a friend's own menu: the round goes on without them */
  function menu() {
    show('pause', '<h2>Your chef waits</h2><p class="light">The others go on cooking.</p><button class="big" autofocus data-a="go">Keep cooking</button><div class="row"><button data-a="recipes">Recipes</button><button data-a="keys">Controls</button><button data-a="gfx">Graphics</button><button data-a="sound">Sound</button><button data-a="quit">Leave the room</button></div>', { dim: true, back: resume });
    on('[data-a]', b => ({ go: resume, recipes: () => recipes(menu), keys: () => keys(menu), gfx: () => graphics(menu), sound: () => sound(menu), quit: net.leave })[b.dataset.a]());
  }
  function resume() { paused = false; if (net.host) net.live.room.pause(null); if (!net.guest) game.settleInput(); ui.replaceChildren(); ui.classList.remove('dim'); back = null; onFrame = null; Input.playing = true; Input.down.clear(); if (document.activeElement) document.activeElement.blur(); }
  function results() {
    const g = game, l = g.level, n = g.stars(), best = book().best, old = best[l.id], record = !old || g.score > old.score;
    best[l.id] = { score: Math.max(g.score, old ? old.score : 0), stars: Math.max(n, old ? old.stars : 0) }; if (!net.guest) store(); /* a friend's own saved game stays as it is */
    Input.playing = false; Audio.music(l.stage, true);
    const k = g.index + 1, fresh = L[k] && open(k) && !best[L[k].id], out = () => leave(n);
    show('results', '<h2>' + ['A messy night!', 'Tummies filled!', 'Delicious work!', 'Legends of the night!'][n] + '</h2><div class="stars huge" aria-label="' + n + ' of 3 stars">' + starsHtml(n) + '</div><div class="panel" style="max-width:480px;text-align:center"><div class="score">' + g.score + '</div>' + (record && g.score ? '<div style="color:#d8483b">New best!</div>' : '<div class="muted">Best ' + best[l.id].score + '</div>') + '<table style="margin-top:10px"><tr><td>Dishes served</td><td>' + g.stats.served + '</td></tr><tr><td>Tips</td><td>' + g.stats.tips + '</td></tr><tr><td>Best combo</td><td>x' + g.stats.best + '</td></tr><tr><td>Customers who left</td><td>' + g.stats.expired + '</td></tr></table>' + (n < 3 ? '<p class="muted" style="margin-top:10px">Next star at ' + g.goals[n] + '</p>' : '') + (fresh ? '<p style="margin-top:10px">Next stop: ' + L[k].code + ' ' + L[k].name + '</p>' : '') + '</div>' + (net.guest ? '<p class="light" data-owner></p><div class="row">' + leaveButton + '</div>' : '<div class="row"><button data-a="again">Cook again</button><button class="big" autofocus data-a="out">' + (byBus() ? 'Back to the bus' : 'All kitchens') + '</button></div>'), { dim: true, back: () => { if (t > lock && !net.guest) out(); } });
    if (net.guest) ui.querySelector('[data-owner]').textContent = net.owner + ' chooses what comes next.'; on('[data-leave]', net.leave);
    lock = t + 0.9; /* someone is still mashing buttons */
    for (let i = 0; i < n; i++) setTimeout(() => Audio.play('star'), 200 + i * 350);
    on('[data-a]', b => t > lock && ({ again: () => start(g.index), out })[b.dataset.a]());
  }

  /* menus with arrows or a gamepad */
  function move(dx, dy) {
    const list = [...ui.querySelectorAll('button:not(:disabled):not([data-mouse]), input:not([readonly])')], cur = document.activeElement;
    if (!list.length) return;
    if (!list.includes(cur)) { list[0].focus(); return; }
    if (cur.type === 'range' && dx) { cur.value = +cur.value + dx * 0.1; cur.dispatchEvent(new Event('input')); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, top = Infinity;
    for (const e of list) {
      if (e === cur) continue;
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
      if (along > 6 && along + off * 2 < top) { top = along + off * 2; best = e; }
    }
    if (best) best.focus();
  }
  let padHeld = {};
  function padMenu() {
    const list = Input.pads(), now = {};
    for (const g of list) {
      const b = n => g.buttons[n] && g.buttons[n].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      now.up = now.up || b(12) || ay < -0.6; now.down = now.down || b(13) || ay > 0.6; now.left = now.left || b(14) || ax < -0.6; now.right = now.right || b(15) || ax > 0.6;
      now.ok = now.ok || b(0); now.back = now.back || b(1); now.start = now.start || b(9); now.select = now.select || b(8);
    }
    const hit = k => now[k] && !padHeld[k];
    if (trip) { if (net.guest) { /* only drives */ } else if (hit('start')) back(); else if (hit('select')) list(); } /* the pad drives the bus here */
    else if (ui.firstElementChild) {
      if (hit('up')) move(0, -1); if (hit('down')) move(0, 1); if (hit('left')) move(-1, 0); if (hit('right')) move(1, 0);
      if (hit('ok') && document.activeElement && ui.contains(document.activeElement)) document.activeElement.click();
      else if ((hit('back') || (hit('start') && paused)) && back) back();
    } else if (hit('start')) pause();
    padHeld = now;
  }
  window.addEventListener('keydown', e => {
    Audio.unlock();
    if (e.code === 'Escape' && !e.repeat) { if (ui.firstElementChild) { if (back) back(); } else pause(); return; }
    if (!ui.firstElementChild) return;
    if (trip) { if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && !net.guest) list(); } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !ui.contains(document.activeElement)) tapped = true; return; }
    /* on a recipe page the players' own Grab and Use turn it, as they do everything else */
    if (App.screen === 'recipe') { if (e.repeat) { e.preventDefault(); return; } if (Input.binds.some(b => b.grab.includes(e.code) || b.use.includes(e.code))) { ui.querySelector('[data-next]').click(); return; } }
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code];
    if (d && !(d[0] && e.target && e.target.type === 'text')) { e.preventDefault(); move(...d); }
  });
  window.addEventListener('pointerdown', () => Audio.unlock());
  window.addEventListener('blur', () => { if (game && !paused && !ui.firstElementChild && !net.live) pause(); });
  /* a hidden tab does not draw, and the creator's tab is where the game runs: everyone waits. Other windows may have the focus */
  document.addEventListener('visibilitychange', () => {
    if (!net.host) return; const room = net.live.room;
    if (document.hidden) { if (game && !paused && !ui.firstElementChild) pause(); room.pause('away'); } else room.pause(!paused ? null : App.screen === 'recipe' ? 'recipe' : 'menu');
  });

  function size() {
    ratio = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
    stage.width = Math.round(W * ratio); stage.height = Math.round(H * ratio); menuBack = null;
  }
  let menuBack = null;
  function menuScene(dt) {
    if (!menuBack) { menuBack = document.createElement('canvas'); menuBack.width = stage.width; menuBack.height = stage.height; const b = menuBack.getContext('2d'); b.scale(ratio, ratio); Render.backdrop(b, W, H, { sky: ['#2b2257', '#a3617f'], voidKind: 'leaves' }); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(menuBack, 0, 0); ctx.scale(ratio, ratio);
    const foods = Object.keys(Art.raw), s = Math.max(60, H * 0.1);
    foods.forEach((f, i) => { const x = ((i * 0.137 + t * 0.012) % 1.1 - 0.05) * W, y = H * (0.12 + ((i * 0.37) % 0.55)) + Math.sin(t + i) * 12; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.7 + i) * 0.3); ctx.scale(s, s); ctx.globalAlpha = 0.55; Art.ingredient(ctx, { type: f }); ctx.restore(); });
    if (App.screen === 'title') Art.CHEFS.map((d, i) => [d, i]).sort((p, q) => (q[1] > 3) - (p[1] > 3)).forEach(([d, i]) => { /* five in front, six behind them */
      const last = i === 10 /* in front, beside the others */, rear = i > 3 && !last, j = rear ? i - 4 : i, right = !last && (rear ? j > 2 : j > 1), n = last ? 2 : rear ? j % 3 : j % 2, k = Math.min(W * 0.17, H * 0.24) * (rear ? 0.8 : 1), x = rear ? 0.06 + n * 0.1 : 0.1 + n * 0.13; ctx.save();
      ctx.translate(W * (right ? 1 - x : x), H * (rear ? 0.8 : 0.97)); ctx.scale(k, k); Art.chef(ctx, d.id, { fx: right ? -0.4 : 0.4, fy: 0.5, t: t + i, walk: 0, scarf: Render.TEAM[i % 2], move: Art.move(d.id, (t + 20 - i * 2) % 22) }); ctx.restore(); });
  }
  let hearts = [false, false];
  function inputs() {
    const raw = Input.readAll();
    if (!alone()) { active = 0; return net.live ? [mine()] : raw; }
    /* one person: either set of keys drives the active chef, Heart swaps */
    const m = { x: raw[0].x || raw[1].x, y: raw[0].y || raw[1].y }; for (const k of ['grab', 'use', 'dash']) m[k] = raw[0][k] || raw[1][k];
    const h = raw[0].heart || raw[1].heart; if (h && !hearts[0]) { active = 1 - active; game.settleInput(); Audio.play('click'); } hearts[0] = h;
    return active ? [{}, m] : [m, {}];
  }
  /* a line over the kitchen while a room waits for something */
  function news() {
    if (net.host) { const w = net.live.room.waiting; return w.length ? 'Waiting for ' + w.map(m => m.name).join(', ') + '…' : ''; }
    const { paused: why, mirror } = net.live; if (why) return why === 'recipe' ? net.owner + ' is reading a recipe' : why === 'away' ? net.owner + ' is away for a moment' : net.owner + ' paused the game';
    return !mirror.heard ? 'Waiting for the others…' : mirror.me < 0 && game.phase !== 'over' ? 'You cook from the next kitchen on' : '';
  }
  function loop(ms) {
    const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms; t += dt; requestAnimationFrame(loop); /* first, so one bad frame cannot stop the game */
    if (net.guest && App.screen === 'levels') for (acc += dt; acc >= STEP; acc -= STEP) net.nudge(mine()); /* no 3D map here, but this friend pushes the bus too */
    padMenu(); const real = Math.min(1, dt), mode = solid(); document.body.classList.toggle('solid', mode === 'on');
    if (onFrame) onFrame(); /* before drawing: level pictures borrow the 3D canvas */
    if (game) {
      if (!paused && mode !== 'wait') {
        if (net.guest && finished === 0 && App.screen !== 'recipe') net.ready();
        const wait = net.guest ? net.live.paused : net.host && net.live.room.waiting.length; if (!wait) acc += dt;
        while (acc >= STEP) { acc -= STEP; if (mode === 'on') world.snapshot(game); if (net.guest) net.step(ui.firstElementChild ? {} : mine()); else if (net.host) net.live.room.step(STEP, inputs()); else game.step(STEP, inputs()); }
        for (const e of game.events) { Audio.play(e.type); Render.onEvent(e, game); if (mode === 'on') world.event(e, game); }
        game.events.length = 0; Audio.clock(game.phase === 'play' ? game.timeLeft : Infinity);
        if (game.phase === 'over' && (finished += dt) > 1.6 && (!ui.firstElementChild || (net.guest && App.screen !== 'results'))) results();
      }
      const o = { chefs: crew(), names: net.live ? net.names : undefined, solo: alone() ? active : undefined, k: acc / STEP, results: App.screen === 'results' };
      if (mode === 'on') {
        try { world.play(game, W, H, ratio, paused ? 0 : dt, o); } catch (e) { fail(e); return; }
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, stage.width, stage.height); ctx.scale(ratio, ratio);
        Render.overlay(ctx, game, W, H, paused ? 0 : dt, { ...o, markers: world.steady, hud: game.phase === 'ready' ? 1 : world.hud }, (x, y, z) => world.project(x, y, z)); pace(real);
      } else if (mode === 'wait') { menuScene(dt); Render.text(ctx, 'Warming up the kitchen…', W / 2, H * 0.45, Math.min(46, W / 22), '#ffd35c'); }
      else Render.frame(ctx, game, W, H, ratio, paused ? 0 : dt, o);
      if (net.live && mode !== 'wait') { const s = news(), aside = net.guest && !net.live.paused && net.live.mirror.heard; /* aside: it stays for the whole round, so keep it off the chefs */ if (s) Render.text(ctx, s, W / 2, H * (aside ? 0.87 : 0.4), Math.min(aside ? 22 : 40, W / 24), '#ffd35c'); }
      if (game.phase === 'over' && !ui.firstElementChild) Render.text(ctx, 'Time’s up!', W / 2, H / 2, Math.min(W, H) * 0.17, '#ffd35c');
    } else if (trip && mode === 'off') list();
    else if (trip && mode === 'on') road(dt);
    else if (mode === 'on') {
      const pick = ui.querySelector('.stand') ? [...ui.querySelectorAll('.stand')].map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, id: e.dataset.chef, move: t - e.since }; }) : null;
      try { world.menu(W, H, ratio, dt, pick); } catch (e) { fail(e); return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, stage.width, stage.height); pace(real);
    } else { menuScene(dt); if (trip) Render.text(ctx, 'Warming up the bus…', W / 2, H * 0.45, Math.min(46, W / 22), '#ffd35c'); }
  }
  App.start = start;
  window.addEventListener('resize', size); size(); setLook(); title(); if (net.linkCode()) net.setup(net.linkCode()); requestAnimationFrame(loop);
  window.addEventListener('hashchange', () => { if (net.linkCode() && !net.live) { game = null; paused = false; net.setup(net.linkCode()); } });
})(window);
