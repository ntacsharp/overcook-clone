/* Midnight Snack Club - keyboards and gamepads. Keys are physical positions (event.code), so
   Vietnamese typing tools and other layouts do not matter. */
(function (root) {
  'use strict';
  const ACTIONS = ['up', 'down', 'left', 'right', 'grab', 'use', 'dash', 'heart'];
  const DEFAULTS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], grab: ['KeyF'], use: ['KeyG'], dash: ['KeyH'], heart: ['KeyT'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], grab: ['KeyK', 'Numpad1'], use: ['KeyL', 'Numpad2'], dash: ['Semicolon', 'Numpad3'], heart: ['KeyO', 'Numpad0'] }
  ];
  const clone = o => JSON.parse(JSON.stringify(o));
  let binds = clone(DEFAULTS), swapped = false, capture = null;
  const down = new Set();
  const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Space: 'Space', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
  function label(code) { return NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); }

  function valid(b) { return Array.isArray(b) && b.length === 2 && b.every(p => p && ACTIONS.every(a => Array.isArray(p[a]) && p[a].length && p[a].every(k => typeof k === 'string'))); }
  function load(saved) { if (saved && valid(saved.binds)) binds = clone(saved.binds); swapped = !!(saved && saved.swapped); }
  function save() { return { binds: clone(binds), swapped }; }
  function reset() { binds = clone(DEFAULTS); swapped = false; }
  /* a key can only do one thing: taking it frees it elsewhere, by swapping */
  function rebind(player, action, code) {
    const old = binds[player][action];
    if (old.includes(code)) return;
    binds.forEach(p => ACTIONS.forEach(a => { p[a] = p[a].map(k => k === code ? old[0] : k); }));
    binds[player][action] = [code, ...old.slice(1)];
  }

  window.addEventListener('keydown', e => {
    if (capture) { e.preventDefault(); e.stopImmediatePropagation(); const f = capture; capture = null; f(e.code); return; }
    const used = binds.some(p => ACTIONS.some(a => p[a].includes(e.code)));
    if (used && !(e.ctrlKey || e.metaKey || e.altKey) && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName)) {
      if (Input.playing || e.code.startsWith('Arrow')) e.preventDefault();
    }
    down.add(e.code);
  });
  window.addEventListener('keyup', e => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  function pads() { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected).slice(0, 2); }
  /* one pad goes to chef 2 (chef 1 keeps the keyboard), two pads go to both */
  function padFor(i, list) {
    const slot = swapped ? 1 - i : i;
    return list.length === 1 ? (slot === 1 ? list[0] : null) : list[slot] || null;
  }
  function read(i, list) {
    const on = a => binds[i][a].some(k => down.has(k));
    const o = { x: on('right') - on('left'), y: on('down') - on('up'), grab: on('grab'), use: on('use'), dash: on('dash'), heart: on('heart') };
    const g = padFor(i, list || pads());
    if (g) {
      const b = n => !!(g.buttons[n] && g.buttons[n].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.3) { o.x = ax; o.y = ay; }
      if (b(12) || b(13) || b(14) || b(15)) { o.x = b(15) - b(14); o.y = b(13) - b(12); }
      o.grab = o.grab || b(0); o.use = o.use || b(2); o.dash = o.dash || b(1); o.heart = o.heart || b(3);
      o.pause = b(9);
    }
    return o;
  }
  const Input = {
    ACTIONS, playing: false, down, label, load, save, reset, rebind, pads, padFor,
    get binds() { return binds; },
    get swapped() { return swapped; }, set swapped(v) { swapped = v; },
    readAll() { const l = pads(); return [read(0, l), read(1, l)]; },
    capture(f) { capture = f; }, cancelCapture() { capture = null; },
    keysFor(i, a) { return binds[i][a].map(label).join(' / '); }
  };
  root.MSC.Input = Input;
})(window);
