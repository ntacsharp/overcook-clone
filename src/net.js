/* Bakery Rush - rooms. Room is the creator's side, Visit a friend's. Both talk over a line:
   { send(text), close(), busy(), onMessage, onClose }. The lines at the bottom are WebRTC, set up by PeerJS; everything
   above them runs in Node too. */
(function (root) {
  'use strict';
  const { Sync } = root.MSC, { Queue, Packer } = Sync;
  const VERSION = 2, SEATS = 4, SILENT = 10000, WAIT = 20000, EVERY = 3;
  const key = n => { const abc = 'abcdefghjkmnpqrstuvwxyz23456789', a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return [...a].map(v => abc[v % abc.length]).join(''); };
  const cleanName = s => [...(typeof s === 'string' ? s.slice(0, 200) : '').normalize('NFC').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, 12).join('').trim() || 'Chef';

  class Room {
    /* o: name, chef, spare (the second chef of someone alone), chefs (ids that exist), cozy, now(), onChange(what, member) */
    constructor(o) {
      this.now = o.now || (() => Date.now()); this.ids = new Set(o.chefs); this.spare = o.spare; this.cozy = !!o.cozy; this.onChange = o.onChange || (() => {});
      this.stage = { k: 'lobby' }; this.game = null; this.paused = null; this.lines = new Set(); this.ticks = 0; this.last = this.now();
      this.members = [{ host: true, here: true, name: cleanName(o.name), chef: o.chef, at: 0 }];
    }
    get here() { return this.members.filter(m => m.here); }
    get friends() { return this.members.filter(m => m.here && !m.host); }
    /* nobody else is cooking, so the creator runs two chefs */
    get alone() { return !this.friends.some(m => !this.game || m.at >= 0); }

    /* ---------- people come and go ---------- */
    accept(line) {
      if (this.lines.size > 12) return line.close();
      const c = { line, since: this.now(), count: 0, second: 0, member: null }; this.lines.add(c);
      line.onMessage = text => { try { this.hear(c, text); } catch (e) { this.cut(c); } };
      line.onClose = () => this.cut(c);
    }
    cut(c) { if (!this.lines.delete(c)) return; c.line.onMessage = c.line.onClose = null; c.line.close(); if (c.member && c.member.wire === c) this.gone(c.member); }
    refuse(c, why) { this.tell(c, { k: 'no', why }); this.lines.delete(c); c.line.onMessage = c.line.onClose = null; setTimeout(() => c.line.close(), 500); }
    tell(c, m) { c.line.send(JSON.stringify(m)); }
    all(m) { const text = JSON.stringify(m); for (const f of this.friends) f.wire.line.send(text); }
    hear(c, text) {
      const now = this.now(), second = Math.floor(now / 1000); if (second !== c.second) { c.second = second; c.count = 0; }
      if (typeof text !== 'string' || text.length > 8000 || ++c.count > 300) return this.cut(c);
      const m = JSON.parse(text), f = c.member; if (!m || typeof m !== 'object') return this.cut(c);
      c.seen = now;
      if (!f) return m.k === 'hi' ? this.join(c, m) : this.cut(c);
      if (m.k === 'in') { const q = Sync.cleanInputs(m); if (!q) return this.cut(c); f.queue.push(q.n, q.rows); }
      else if (m.k === 'ready') { if (m.r === this.stage.r) f.ready = true; }
      else if (m.k === 'chef') { if (!this.game && this.ids.has(m.chef) && m.chef !== f.chef) { f.chef = m.chef; this.tellRoom(); } }
      else if (m.k === 'bye') this.cut(c);
    }
    join(c, m) {
      if (m.v !== VERSION) return this.refuse(c, 'version');
      const token = typeof m.token === 'string' && /^[a-z0-9]{16}$/.test(m.token) ? m.token : key(16), chef = this.ids.has(m.chef) ? m.chef : this.members[0].chef;
      let f = this.members.find(q => !q.host && q.token === token);
      /* the same browser in a second tab, while the first still plays: someone new */
      if (f && f.here && !m.same && this.now() - f.wire.seen < 3000) { f = null; m.token = null; }
      if (f && f.here) { const old = f.wire; f.wire = c; this.lines.delete(old); old.line.onMessage = old.line.onClose = null; old.line.close(); }
      else if (!f && this.members.length >= SEATS) return this.refuse(c, 'full'); /* with the seats kept for those who may come back */
      if (!f) { f = { token: m.token === token ? token : key(16), at: this.game ? -1 : 0 }; this.members.push(f); }
      const at = f.at; Object.assign(f, { here: true, name: cleanName(m.name), chef: at > 0 && f.chef ? f.chef : chef, wire: c, queue: new Queue(), ready: false, events: [] }); c.member = f;
      this.tell(c, { k: 'you', token: f.token }); this.tellRoom();
      if (this.stage.k === 'map') this.tell(c, this.stage); else if (this.game) { this.crew(); this.tell(c, this.roundFor(f)); }
      if (this.paused) this.tell(c, { k: 'pause', why: this.paused });
      this.onChange('join', f);
    }
    gone(f) {
      f.here = false; f.wire = null;
      if (!this.game || f.at < 0) this.members = this.members.filter(q => q !== f);
      if (this.game) this.crew();
      this.tellRoom(); this.onChange('leave', f);
    }
    tellRoom() { const people = this.here; for (const f of this.friends) this.tell(f.wire, { k: 'room', cozy: this.cozy, you: people.indexOf(f), people: people.map(m => [m.name, m.chef]) }); }
    change(o) { if (o.chef) this.members[0].chef = o.chef; if (o.cozy !== undefined) this.cozy = o.cozy; this.tellRoom(); }
    /* once a second, from a timer: hidden tabs stop drawing, but timers go on */
    beat() {
      const now = this.now(), slept = now - this.last > 5000; this.last = now;
      for (const c of [...this.lines]) { if (slept) { c.seen = c.since = now; continue; } if (now - (c.seen || c.since) > SILENT) { this.cut(c); continue; } if (c.member) this.tell(c, { k: 'beat' }); }
    }
    pause(why) { why = why || null; if (this.paused === why) return; this.paused = why; this.all({ k: 'pause', why }); }
    close() { this.all({ k: 'bye' }); for (const c of [...this.lines]) { c.line.onMessage = c.line.onClose = null; this.lines.delete(c); setTimeout(() => c.line.close(), 300); } this.members.length = 1; }

    /* ---------- the map ---------- */
    lobby() { this.end(); this.stage = { k: 'lobby' }; this.all(this.stage); }
    /* m: at, parked, list (cards instead of the bus), best, all */
    map(m) { this.end(); this.stage = { k: 'map', ...m }; this.all(this.stage); }
    end() { this.game = null; this.members = this.here; for (const f of this.friends) { f.at = 0; f.queue.calm(); } this.tellRoom(); }
    progress(m) { if (this.stage.k !== 'map') return; Object.assign(this.stage, m); this.all({ k: 'progress', ...m }); }
    inputs() { return this.friends.map(f => f.queue.take()); }
    bus(trip, wheel) {
      if (++this.ticks % EVERY) return; const m = Sync.packBus(trip, wheel); this.stage.at = trip.stop >= 0 ? trip.stop : this.stage.at;
      const text = JSON.stringify({ k: 'bus', ...m }); for (const f of this.friends) if (!f.wire.line.busy()) f.wire.line.send(text);
    }

    /* ---------- a round ---------- */
    /* seats without gaps; returns the chefs of the round, two at least */
    begin(level, book) {
      this.end(); this.here.forEach((m, i) => { m.at = i; }); const chefs = this.here.map(m => m.chef), names = this.here.map(m => m.name);
      if (chefs.length < 2) { chefs.push(this.spare); names.push(''); }
      this.paused = null; this.stage = { k: 'round', r: key(8), level, cozy: this.cozy, chefs, names, ...book }; return chefs;
    }
    play(game) { this.game = game; this.packer = new Packer(game); this.since = this.now(); this.ticks = 0; for (const f of this.friends) { f.ready = false; f.events = []; this.tell(f.wire, this.roundFor(f)); } }
    roundFor(f) { return { ...this.stage, me: f.at }; }
    /* friends whose computers are still getting ready to draw */
    get waiting() { return this.now() - this.since > WAIT || this.game.phase !== 'ready' ? [] : this.friends.filter(f => f.at >= 0 && !f.ready); }
    /* who is there decides which chefs are. Alone, the creator also gets chef 2 */
    crew() {
      const g = this.game, here = new Set(this.here.map(m => m.at)); if (here.size === 1 || ![...here].some(i => i > 0)) here.add(1);
      g.players.forEach(p => { if (here.has(p.i)) g.comeback(p.i); }); g.players.forEach(p => { if (!here.has(p.i)) g.leave(p.i); });
      const names = this.stage.names = g.players.map((p, i) => { const m = this.here.find(q => q.at === i); return m ? m.name : ''; }); this.all({ k: 'names', names });
    }
    /* one step of the real game. mine: the creator's own buttons, for one chef or, alone, for two */
    step(dt, mine) {
      const g = this.game, inputs = [...mine], before = g.events.length; for (const f of this.friends) { const q = f.queue.take(); if (f.at > 0) inputs[f.at] = q; }
      g.step(dt, inputs); const news = g.events.slice(before); for (const f of this.friends) { f.events.push(...news); if (f.events.length > 200) f.events.splice(0, f.events.length - 200); }
      if (++this.ticks % EVERY && g.phase !== 'over') return;
      if (g.phase === 'over' && this.ticks % 20) return;
      this.send();
    }
    send() { let state; for (const f of this.friends) { if (f.wire.line.busy()) continue; state = state || JSON.stringify(this.packer.state()); f.wire.line.send('{"k":"s","r":"' + this.stage.r + '","a":' + f.queue.ack + ',"e":' + JSON.stringify(f.events) + ',"g":' + state + '}'); f.events = []; } }
  }

  class Visit {
    /* o: name, chef, token, same (this very tab has been here before), now(), on(message), onEnd(why) */
    constructor(line, o) {
      this.line = line; this.o = o; this.now = o.now || (() => Date.now()); this.seen = this.last = this.now(); this.over = false;
      line.onMessage = text => { if (this.over) return; try { this.hear(JSON.parse(text)); } catch (e) { root.console.warn('Online:', e); this.end('broken'); } };
      line.onClose = () => this.end('lost');
      this.tell({ k: 'hi', v: VERSION, token: o.token, same: !!o.same, name: o.name, chef: o.chef });
    }
    tell(m) { if (!this.over) this.line.send(JSON.stringify(m)); }
    hear(m) { this.seen = this.now(); if (m.k === 'no') return this.end(m.why); if (m.k === 'bye') return this.end('closed'); if (m.k !== 'beat') this.o.on(m); }
    beat() { const now = this.now(), slept = now - this.last > 5000; this.last = now; if (slept) this.seen = now; if (now - this.seen > SILENT) return this.end('lost'); this.tell({ k: 'beat' }); }
    leave() { this.tell({ k: 'bye' }); this.over = true; this.line.onMessage = this.line.onClose = null; setTimeout(() => this.line.close(), 300); }
    end(why) { if (this.over) return; this.over = true; this.line.onMessage = this.line.onClose = null; this.line.close(); this.o.onEnd(why); }
  }

  /* ---------- WebRTC lines through PeerJS ---------- */
  /* ICE: how browsers find a way to each other. null takes PeerJS's own list, with free public servers. To add a relay of
     your own, for networks that block direct connections: { iceServers: [{ urls: 'stun:...' }, { urls: 'turn:...', username, credential }] } */
  const ICE = null, PREFIX = 'bakery-rush-';
  let loading = null;
  const library = () => loading || (loading = new Promise((ok, no) => { if (root.Peer) return ok(); const s = document.createElement('script'); s.src = 'src/vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { loading = null; s.remove(); no(new Error('library')); }; document.head.append(s); }));
  const options = () => ICE ? { config: ICE } : {};
  function lineOf(conn) {
    const line = { onMessage: null, onClose: null, send: t => { if (conn.open) conn.send(t); }, close: () => conn.close(), busy: () => !!conn.dataChannel && conn.dataChannel.bufferedAmount > 24000 };
    conn.on('data', d => line.onMessage && line.onMessage(d)); conn.on('close', () => line.onClose && line.onClose()); conn.on('error', () => line.onClose && line.onClose()); return line;
  }
  /* opens a room under a new code; onLine(line) for each friend. Gives { code, close() } */
  async function openRoom(onLine) {
    await library();
    return new Promise((ok, no) => {
      const code = key(12), peer = new root.Peer(PREFIX + code, options()); let done = false, wait = 1000;
      const late = setTimeout(() => { if (!done) { done = true; peer.destroy(); no(new Error('service')); } }, 15000);
      peer.on('open', () => { wait = 1000; if (done) return; done = true; clearTimeout(late); ok({ code, close: () => { done = 'closed'; setTimeout(() => peer.destroy(), 400); } }); });
      peer.on('connection', conn => conn.serialization === 'raw' ? conn.on('open', () => onLine(lineOf(conn))) : conn.close()); /* the other kinds piece big messages together before anyone can refuse them */
      /* the meeting service hung up: friends stay connected, but nobody new could join, so call it again */
      peer.on('disconnected', () => { if (done === true) setTimeout(() => { if (done === true && !peer.destroyed && peer.disconnected) peer.reconnect(); }, wait = Math.min(30000, wait * 2)); });
      peer.on('error', () => { if (!done) { done = true; clearTimeout(late); peer.destroy(); no(new Error('service')); } });
    });
  }
  async function joinRoom(code) {
    await library();
    return new Promise((ok, no) => {
      const peer = new root.Peer(options()); let done = false;
      const fail = why => { if (done) return; done = true; clearTimeout(late); peer.destroy(); no(new Error(why)); }, late = setTimeout(() => fail(peer.open ? 'blocked' : 'service'), 20000);
      peer.on('error', e => fail(e.type === 'peer-unavailable' ? 'nobody' : 'service'));
      peer.on('open', () => { if (done) return; const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'raw' }); conn.on('open', () => { if (done) return; done = true; clearTimeout(late); const line = lineOf(conn), close = line.close; line.close = () => { close(); setTimeout(() => peer.destroy(), 400); }; ok(line); }); });
    });
  }
  /* ---------- lines in one local network: through the server that sent this page, without the internet ----------
     lan.js says what the two sides tell each other */
  const LAN_CODE = /^[a-z0-9]{5}$/;
  /* gives the socket and the first thing it hears. After that nothing is missed: the caller goes on before the next message */
  const dial = query => new Promise((ok, no) => {
    const u = new URL('lan?' + query, root.location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.hash = '';
    const ws = new root.WebSocket(u), fail = why => { clearTimeout(late); ws.onmessage = ws.onclose = null; ws.close(); no(new Error(why)); }, late = setTimeout(() => fail('lan'), 8000);
    ws.onclose = () => fail('lan'); ws.onmessage = e => { if (e.data === 'no') return fail('nobody'); clearTimeout(late); ws.onmessage = ws.onclose = null; ok({ ws, first: e.data }); };
  });
  const say = (ws, t) => { if (ws.readyState === 1) ws.send(t); };
  async function openLan(onLine) {
    let ws = null, over = false, wait = 500; const lines = new Map();
    const lineTo = (ws, id) => ({ slow: false, onMessage: null, onClose: null, send: t => say(ws, id + ' ' + t), close: () => { if (lines.delete(id)) say(ws, '-' + id); }, busy() { return this.slow || ws.bufferedAmount > 24000; } });
    const drop = id => { const l = lines.get(id); if (lines.delete(id) && l.onClose) l.onClose(); };
    const listen = d => {
      ws = d.ws; wait = 500; if (over) return ws.close();
      ws.onmessage = e => { const m = /^([+*=-]?)(\d+)(?: ([^]*))?$/.exec(e.data); if (!m) return; const id = m[2]; if (m[1] === '+') { const l = lineTo(ws, id); lines.set(id, l); onLine(l); } else if (m[1] === '-') drop(id); else { const l = lines.get(id); if (l && m[1]) l.slow = m[1] === '*'; else if (l && l.onMessage) l.onMessage(m[3] || ''); } };
      ws.onclose = () => { [...lines.keys()].forEach(drop); again(); };
    };
    const first = await dial('make'), code = first.first;
    /* the line to the server broke: ask for the same code, so the link still works */
    const again = () => { if (!over) setTimeout(() => { if (!over) dial('make=' + code).then(listen, again); }, wait = Math.min(8000, wait * 2)); };
    listen(first); return { code, close: () => { over = true; setTimeout(() => ws.close(), 400); } };
  }
  async function joinLan(code) {
    const { ws } = await dial('code=' + code), line = { onMessage: null, onClose: null, send: t => say(ws, t), close: () => ws.close(), busy: () => ws.bufferedAmount > 24000 };
    ws.onmessage = e => line.onMessage && line.onMessage(e.data); ws.onclose = () => line.onClose && line.onClose(); return line;
  }
  root.MSC.Net = { Room, Visit, openRoom, joinRoom, openLan, joinLan, LAN_CODE, cleanName, key, VERSION, SEATS };
})(typeof window !== 'undefined' ? window : globalThis);
