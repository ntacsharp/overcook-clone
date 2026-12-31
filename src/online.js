/* Bakery Rush - the online screens: name and chef, the lobby, and what becomes of the messages of a room.
   main.js hands in its own tools as `kit` */
(function (root) {
  'use strict';
  const { Data, Art, Audio, Net, Sync, Drive: { STOPS } } = root.MSC;
  const TOKEN = 'bakery-rush.seat';
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const known = id => Art.CHEFS.some(c => c.id === id) ? id : 'flan';
  const WHY = {
    file: ['This needs the game on the web', 'You opened the game as a file on your computer, so there is no link to share. Put it on a web address first; the README says how.'],
    nobody: ['Nobody is home', 'This room is closed, or the link has a mistake. Ask for a fresh one.'],
    closed: ['The room is closed', 'The player who made this room has left.'],
    lost: ['The line went quiet', 'The connection to the room broke. You can go back in: your chef is kept for you while the round lasts.'],
    lan: ['No room server here', 'Playing in the same network needs the game’s own server, which did not answer at this address. The README says how to start it; then everyone opens the address it shows.'],
    blocked: ['No way through', 'The room is there, but your network or theirs does not allow a direct connection. Another network, such as a phone hotspot, often helps.'],
    service: ['The meeting service does not answer', 'Check your internet connection and try again in a moment.'],
    library: ['The meeting service does not answer', 'Check your internet connection and try again in a moment.'],
    full: ['The room is full', 'Four chefs are in there already.'],
    version: ['Not the same version', 'Your game and theirs are different versions. Both refresh the page (Ctrl + F5) and try again.'],
    broken: ['Something went wrong', 'The room sent something this game does not understand. Refresh the page and try again.']
  };
  /* numbers only, for kitchens that exist: this comes from another computer and ends up on the page */
  function cleanBest(b) { const o = {}; for (const id of [...Data.LEVELS.map(l => l.id), ...Data.STAGES.map(s => s.id)]) if (b && b[id]) o[id] = { score: Math.round(+b[id].score) || 0, stars: Math.max(0, Math.min(3, Math.round(+b[id].stars) || 0)) }; return o; }
  const store = (where, v) => { try { if (v === undefined) return root[where].getItem(TOKEN); root[where].setItem(TOKEN, v); } catch (e) { return null; } };
  /* a room: its code, and whether it is one in the same network */
  const linkCode = () => { const m = /^#(room|lan)=([a-z0-9]{5,32})$/.exec(root.location.hash); return m ? { code: m[2], lan: m[1] === 'lan' } : null; };
  const linkTo = (code, lan) => root.location.href.split('#')[0] + (lan ? '#lan=' : '#room=') + code;
  /* an address that only this computer understands */
  const alone = () => /^(localhost|127\.|\[::1\])/.test(root.location.hostname);
  const dropHash = () => { if (root.location.hash) root.history.replaceState(null, '', root.location.pathname + root.location.search); };

  root.MSC.Online = kit => {
    let live = null, trying = 0; /* trying: which attempt to connect counts; older ones are dropped */
    const { save } = kit;
    const seats = () => live.host ? live.room.here.map(m => ({ name: m.name, chef: m.chef })) : live.people;

    /* ---------- screens ---------- */
    /* a row of small faces to pick a chef from; redrawn when the 3D pictures are ready */
    const faces = () => '<div class="faces">' + Art.CHEFS.map(d => '<button data-face="' + d.id + '" aria-label="' + d.name + '"><canvas width="104" height="104"></canvas></button>').join('') + '</div>';
    function drawFaces(s) { const v = kit.icons(); if (s.drawn === v) return; s.drawn = v; s.querySelectorAll('[data-face]').forEach(b => kit.portrait(b.firstElementChild, b.dataset.face)); }
    const choose = (s, chef) => s.querySelectorAll('[data-face]').forEach(b => { const on = b.dataset.face === chef; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    function setup({ code, lan }) {
      if (root.location.protocol === 'file:') return sorry(lan ? 'lan' : 'file');
      let chef = save.chefs[0];
      const s = kit.show('online', '<h2>' + (code ? 'Join the kitchen' : lan ? 'Same network' : 'Play online') + '</h2><div class="row"><label class="name light">Your name <input type="text" maxlength="12" autocomplete="off" spellcheck="false" autofocus></label>' + (lan && !code ? '<label class="name light">Room code <input type="text" maxlength="5" size="9" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="to join" data-code></label>' : '') + '</div><div class="pick one"><div class="panel p1"><canvas class="stand" width="380" height="380"></canvas><strong data-n style="font-size:24px"></strong><span class="muted" data-b></span>' + faces() + '</div></div><p class="light">' + (code ? 'You use the Player 1 keys, the Player 2 keys or a gamepad, as you like.' : lan ? 'Make a room, or type the code of a friend’s room to join it. Up to four can play.' : 'Up to three friends can join with a link. The room plays with your stars and your open kitchens.') + '<br>' + (lan ? 'No internet needed: all of it stays in your network.' : 'Players in a room connect directly, so they can see each other’s IP address.') + '</p><div class="row"><button data-back>Back</button><button class="big" data-go>' + (code ? 'Join' : 'Make a room') + '</button></div>', {
        back: () => { dropHash(); kit.title(); }, frame: () => { kit.stands(s); drawFaces(s); }
      });
      const name = s.querySelector('input'); name.value = save.name;
      const paint = () => { const d = Art.CHEFS.find(c => c.id === chef), cv = s.querySelector('.stand'); cv.dataset.chef = chef; cv.since = kit.time() + 0.1; s.querySelector('[data-n]').textContent = d.name; s.querySelector('[data-b]').innerHTML = d.blurb + '<br><b>★ ' + d.move + '</b>'; choose(s, chef); };
      paint(); kit.on('[data-face]', b => { chef = b.dataset.face; Audio.play('ding'); paint(); });
      kit.on('[data-back]', () => { dropHash(); kit.title(); });
      const typed = s.querySelector('[data-code]'), wish = () => typed ? typed.value.trim().toLowerCase() : '';
      if (typed) { typed.addEventListener('input', () => { s.querySelector('[data-go]').textContent = wish() ? 'Join' : 'Make a room'; }); typed.addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); go(); } }); }
      const go = () => { if (wish() && !Net.LAN_CODE.test(wish())) return typed.focus(); save.name = name.value.trim() ? Net.cleanName(name.value) : ''; save.chefs[0] = chef; kit.store(); const to = code || wish(); if (to) join(to, lan); else host(lan); };
      kit.on('[data-go]', go); name.addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); go(); } });
    }
    function busy(text) { const quit = () => { trying++; if (live) return leave(); dropHash(); kit.title(); }; kit.show('wait', '<h2>' + text + '</h2><p class="light">This can take a few seconds.</p><button data-back>Cancel</button>', { back: quit }); kit.on('[data-back]', quit); }
    function sorry(why, code, lan) {
      const [head, text] = WHY[why] || WHY.lost, home = () => { dropHash(); kit.title(); };
      kit.show('sorry', '<h2>' + head + '</h2><p class="light">' + text + '</p><div class="row"><button data-back>To the title</button>' + (code ? '<button class="big" autofocus data-again>Try again</button>' : '') + '</div>', { back: home });
      kit.on('[data-back]', home); kit.on('[data-again]', () => join(code, lan));
    }
    let drawnSeats = null, stood = []; /* stood: who stands on each seat, and since when */
    function lobby() {
      if (live.host) { kit.clear(); live.room.lobby(); } drawnSeats = null; stood = [];
      const s = kit.show('lobby', '<h2 data-head></h2><div class="link"><input type="text" readonly aria-label="Link to this room"><button data-copy>Copy link</button></div>' + (live.host && live.lan ? '<p class="light">' + (alone() ? 'Friends cannot open this address: only this computer knows it. Start the server for your network, and open the address it shows.' : 'Friends in this network open <b>' + esc(root.location.host + root.location.pathname) + '</b>, press Same network and type <b class="code">' + live.door.code + '</b>') + '</p>' : '') + '<div class="seats"></div><p class="light" data-note></p><div class="panel yours"><strong>Your chef: <span data-n></span></strong>' + faces() + '</div><div class="row"><button data-leave>Leave</button>' + (live.host ? '<button data-cozy>Cozy mode</button><button class="big" autofocus data-go>To the kitchens</button>' : '') + '</div>', { frame: () => { paintLobby(s); kit.stands(s); drawFaces(s); } });
      paintLobby(s);
      const link = s.querySelector('.link input'); link.value = live.link; link.addEventListener('focus', () => link.select());
      kit.on('[data-copy]', async b => { let ok = true; try { await root.navigator.clipboard.writeText(live.link); } catch (e) { link.focus(); link.select(); ok = document.execCommand('copy'); } b.textContent = ok ? 'Copied!' : 'Press Ctrl + C'; setTimeout(() => { b.textContent = 'Copy link'; }, 1800); });
      kit.on('[data-face]', b => {
        const chef = save.chefs[0] = b.dataset.face, cv = s.querySelectorAll('.stand')[mySeat()]; kit.store(); Audio.play('ding');
        if (cv && cv.dataset.chef === chef) cv.since = stood[mySeat()].since = kit.time() + 0.1; /* the same one again: just show the move once more */
        else if (live.host) live.room.change({ chef }); else live.visit.tell({ k: 'chef', chef });
      });
      kit.on('[data-leave]', leave); kit.on('[data-cozy]', () => { save.cozy = !save.cozy; kit.store(); live.room.change({ cozy: save.cozy }); }); kit.on('[data-go]', kit.levels);
    }
    const mySeat = () => live.host ? 0 : live.you;
    /* only when something changed */
    function paintLobby(s) {
      const list = seats(), cozy = live.host ? live.room.cozy : live.cozy, sign = JSON.stringify([list, cozy, mySeat()]); if (sign === drawnSeats) return; drawnSeats = sign;
      s.querySelector('[data-head]').textContent = live.host ? 'Your room' : list[0].name + '’s room';
      s.querySelector('.seats').innerHTML = [0, 1, 2, 3].map(i => '<div class="seat p' + (i + 1) + (list[i] ? '' : ' empty') + '">' + (list[i] ? '<canvas class="stand" width="380" height="380"></canvas><strong>' + esc(list[i].name) + (i === mySeat() ? ' (you)' : '') + '</strong>' : '<span>Waiting for a friend</span>') + '</div>').join('');
      stood = list.map((m, i) => stood[i] && stood[i].name === m.name && stood[i].chef === m.chef ? stood[i] : { ...m, since: kit.time() + 0.1 });
      s.querySelectorAll('.stand').forEach((cv, i) => { cv.dataset.chef = list[i].chef; cv.since = stood[i].since; });
      const me = list[mySeat()]; if (me) { choose(s, me.chef); s.querySelector('[data-n]').textContent = Art.CHEFS.find(c => c.id === me.chef).name; }
      s.querySelector('[data-note]').textContent = (cozy ? 'Cozy mode is on: more time and no penalties. ' : '') + (live.host ? (list.length < 2 ? 'Send the link to your friends. You can also start: they can join later.' : 'Everyone drives the bus. You choose the kitchen.') : list[0].name + ' chooses when to start.');
      const b = s.querySelector('[data-cozy]'); if (b) b.classList.toggle('on', cozy);
    }

    /* ---------- in and out ---------- */
    const beat = () => { if (live) (live.host ? live.room : live.visit).beat(); };
    setInterval(beat, 1000);
    async function host(lan) {
      const n = ++trying; busy('Opening a room…'); let room = null; const early = [];
      try {
        const door = await (lan ? Net.openLan : Net.openRoom)(line => room ? room.accept(line) : early.push(line)); if (n !== trying) return door.close();
        room = new Net.Room({ name: save.name, chef: save.chefs[0], spare: save.chefs[1], chefs: Art.CHEFS.map(c => c.id), cozy: save.cozy, onChange: what => { Audio.play(what === 'join' ? 'ding' : 'warn'); } });
        live = { host: true, lan, room, door, link: linkTo(door.code, lan) }; early.forEach(l => room.accept(l)); lobby();
      } catch (e) { if (n === trying) sorry(e.message); }
    }
    /* in the same network a room whose creator dropped out for a moment comes back under its code */
    async function join(code, lan) {
      const n = ++trying; busy('Looking for the room…');
      try {
        const line = await (lan ? Net.joinLan : Net.joinRoom)(code); if (n !== trying) return line.close();
        const here = store('sessionStorage'); live = { host: false, code, lan, link: linkTo(code, lan), people: [], names: [], chefs: [], progress: { best: {}, all: false }, seq: 0, rows: [], paused: null, mirror: null, bus: null };
        const mine = live; live.visit = new Net.Visit(line, { name: save.name, chef: save.chefs[0], token: here || store('localStorage') || undefined, same: !!here, on: m => { if (live === mine) hear(m); }, onEnd: why => { if (live !== mine) return; live = null; kit.clear(); Audio.play('warn'); sorry(why, why === 'version' || why === 'closed' ? null : code, lan); } });
      } catch (e) { if (n === trying) sorry(e.message, e.message === 'nobody' && !lan ? null : code, lan); }
    }
    function leave() { const was = live; live = null; if (was) { if (was.host) { was.room.close(); was.door.close(); } else was.visit.leave(); } dropHash(); kit.clear(); kit.title(); }
    root.addEventListener('pagehide', () => { if (live) { if (live.host) live.room.close(); else live.visit.leave(); } });

    /* ---------- what a friend hears ---------- */
    function hear(m) {
      switch (m.k) {
        case 'you': store('sessionStorage', String(m.token)); store('localStorage', String(m.token)); break;
        case 'room': { const first = !live.people.length; live.people = m.people.slice(0, 4).map(([name, chef]) => ({ name: Net.cleanName(name), chef: known(chef) })); live.cozy = !!m.cozy; live.you = Number.isInteger(m.you) ? m.you : -1; if (first) lobby(); break; }
        case 'lobby': live.mirror = live.bus = null; kit.clear(); lobby(); break;
        case 'map': live.progress = { best: cleanBest(m.best), all: !!m.all }; live.mirror = live.bus = null; live.rows = []; live.near = -1; kit.map({ at: Data.LEVELS[m.at] ? m.at : 0, parked: !!m.parked, list: !!m.list }); break;
        case 'progress': if (m.best) live.progress.best = cleanBest(m.best); if (m.all !== undefined) live.progress.all = !!m.all; kit.progress(!!m.party); break;
        case 'bus': if (!Array.isArray(m.d) || !m.d.every(Number.isFinite)) break; if (live.bus) live.bus.receive(m); live.near = STOPS.reduce((b, s, i) => { const d = Math.hypot(s.x - m.d[0], s.z - m.d[1]); return d < b[1] ? [i, d] : b; }, [-1, 1e9])[0]; break;
        case 'round': {
          const l = Data.LEVELS[m.level]; if (!l) throw new Error('no such kitchen');
          if (m.best) live.progress = { best: cleanBest(m.best), all: !!m.all }; live.round = m.r; live.chefs = m.chefs.slice(0, 4).map(known); live.names = m.names.map(n => n ? Net.cleanName(n) : ''); live.rows = []; live.bus = null; live.ready = false; live.paused = null;
          live.mirror = new Sync.Mirror(l, { chefs: live.chefs.length, me: m.me > 0 && m.me < live.chefs.length ? m.me : -1, cozy: !!m.cozy, seq: live.seq }); kit.round(m.level, live.mirror.game); break;
        }
        case 's': if (live.mirror && m.r === live.round) live.mirror.receive(m.g, m.a, m.e); break;
        case 'names': live.names = m.names.map(n => n ? Net.cleanName(n) : ''); break;
        case 'pause': live.paused = m.why; break;
      }
    }
    const send = q => { if (q) live.visit.tell({ k: 'in', ...q }); };

    return {
      get live() { return live; }, get host() { return !!live && live.host; }, get guest() { return !!live && !live.host; },
      setup, lobby, leave, linkCode,
      get chefs() { if (live.host) return kit.playing() ? live.room.stage.chefs : live.room.here.map(m => m.chef); return live.mirror ? live.chefs : live.people.map(p => p.chef); },
      get names() { return live.host ? live.room.stage.names : live.names; },
      get owner() { return live.host ? live.room.members[0].name : live.people[0].name; },
      /* one step of a friend's copy of the round, with their own buttons */
      step(input) { const v = live.mirror; v.step(input); live.seq = v.seq; if (v.out.length > 1) send(v.flush()); },
      /* the same on the map */
      drive(trip, input) { if (!live.bus || live.bus.trip !== trip) live.bus = new Sync.BusMirror(trip); this.nudge(input); live.bus.step(); },
      nudge(input) { live.rows.push(Sync.packInput(input)); live.seq++; if (live.rows.length > 1) { send({ n: live.seq - live.rows.length + 1, b: live.rows }); live.rows = []; } },
      ready() { if (!live.ready) { live.ready = true; live.visit.tell({ k: 'ready', r: live.round }); } }
    };
  };
})(window);
