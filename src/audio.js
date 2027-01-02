/* Bakery Rush - all sound is synthesised here. Original tunes, no files. */
(function (root) {
  'use strict';
  let ctx = null, master, musicBus, sfxBus, timer = null, step = 0, nextAt = 0, song = null;
  const vol = { music: 0.5, sfx: 0.7 };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
      musicBus = ctx.createGain(); sfxBus = ctx.createGain();
      musicBus.connect(master); sfxBus.connect(master);
      setVolume('music', vol.music); setVolume('sfx', vol.sfx);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function setVolume(k, v) {
    vol[k] = v;
    if (ctx) (k === 'music' ? musicBus : sfxBus).gain.value = v * v * (k === 'music' ? 0.55 : 1);
  }
  function note(bus, type, f0, f1, at, len, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.03);
  }
  let noiseBuf;
  function hiss(bus, at, len, gain, freq, kind) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = kind || 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f); f.connect(g); g.connect(bus); s.start(at, Math.random() * 0.5, len + 0.02);
  }
  const FX = {
    pick: t => note(sfxBus, 'triangle', 420, 640, t, 0.09, 0.25),
    put: t => note(sfxBus, 'triangle', 380, 240, t, 0.09, 0.25),
    nope: t => note(sfxBus, 'square', 170, 140, t, 0.09, 0.06),
    chop: t => { hiss(sfxBus, t, 0.05, 0.35, 1900); note(sfxBus, 'triangle', 260, 130, t, 0.05, 0.2); },
    roll: t => { hiss(sfxBus, t, 0.12, 0.1, 700); note(sfxBus, 'sine', 150, 120, t, 0.1, 0.16); },
    wash: t => hiss(sfxBus, t, 0.14, 0.16, 3200),
    chopped: t => { note(sfxBus, 'sine', 660, 660, t, 0.09, 0.2); note(sfxBus, 'sine', 880, 880, t + 0.07, 0.14, 0.2); },
    washed: t => note(sfxBus, 'sine', 990, 1400, t, 0.16, 0.18),
    dash: t => hiss(sfxBus, t, 0.17, 0.2, 900),
    afloat: t => { hiss(sfxBus, t, 0.35, 0.2, 700); note(sfxBus, 'sine', 210, 520, t + 0.05, 0.16, 0.14); note(sfxBus, 'sine', 260, 640, t + 0.13, 0.16, 0.12); },
    ashore: t => { note(sfxBus, 'sine', 560, 190, t, 0.14, 0.14); hiss(sfxBus, t + 0.02, 0.16, 0.08, 1500); },
    rustle: t => { hiss(sfxBus, t, 0.12, 0.12, 2600); hiss(sfxBus, t + 0.06, 0.1, 0.07, 3800); },
    bump: t => note(sfxBus, 'sine', 210, 90, t, 0.14, 0.4),
    throw: t => note(sfxBus, 'sine', 300, 820, t, 0.17, 0.2),
    catch: t => { note(sfxBus, 'triangle', 700, 700, t, 0.06, 0.25); note(sfxBus, 'triangle', 940, 940, t + 0.05, 0.1, 0.25); },
    land: t => note(sfxBus, 'sine', 240, 140, t, 0.09, 0.25),
    splash: t => { hiss(sfxBus, t, 0.35, 0.22, 700); note(sfxBus, 'sine', 500, 120, t, 0.3, 0.15); },
    trash: t => { hiss(sfxBus, t, 0.14, 0.2, 500); note(sfxBus, 'triangle', 200, 90, t, 0.15, 0.2); },
    fall: t => note(sfxBus, 'triangle', 760, 120, t, 0.6, 0.25),
    respawn: t => [523, 659, 784].forEach((f, i) => note(sfxBus, 'sine', f, f, t + i * 0.06, 0.13, 0.16)),
    portal: t => note(sfxBus, 'sine', 300, 1200, t, 0.22, 0.13),
    ding: t => { note(sfxBus, 'sine', 1319, 1319, t, 0.6, 0.25); note(sfxBus, 'sine', 1976, 1976, t, 0.4, 0.09); },
    warn: t => note(sfxBus, 'square', 940, 940, t, 0.07, 0.07),
    fire: t => { hiss(sfxBus, t, 0.6, 0.35, 420, 'lowpass'); note(sfxBus, 'sawtooth', 500, 180, t, 0.35, 0.1); },
    ember: t => { hiss(sfxBus, t, 1.1, 0.4, 160, 'lowpass'); note(sfxBus, 'sawtooth', 70, 45, t, 0.8, 0.22); [0, 0.45, 0.9, 1.35].forEach(d => note(sfxBus, 'square', 880, 700, t + 0.5 + d, 0.09, 0.06)); },
    fireout: t => hiss(sfxBus, t, 0.4, 0.2, 5000, 'highpass'),
    order: t => { note(sfxBus, 'triangle', 784, 784, t, 0.08, 0.13); note(sfxBus, 'triangle', 988, 988, t + 0.08, 0.13, 0.13); },
    expired: t => { note(sfxBus, 'triangle', 330, 311, t, 0.22, 0.22); note(sfxBus, 'triangle', 233, 208, t + 0.2, 0.4, 0.22); },
    wrong: t => { note(sfxBus, 'square', 220, 200, t, 0.16, 0.08); note(sfxBus, 'square', 165, 150, t + 0.17, 0.26, 0.08); },
    served: t => { [659, 831, 988, 1319].forEach((f, i) => note(sfxBus, 'triangle', f, f, t + i * 0.055, 0.22, 0.2)); hiss(sfxBus, t + 0.18, 0.12, 0.06, 7000, 'highpass'); },
    plate: t => note(sfxBus, 'sine', 1240, 1060, t, 0.12, 0.13),
    heart: t => { note(sfxBus, 'sine', 740, 880, t, 0.12, 0.18); note(sfxBus, 'sine', 988, 1175, t + 0.11, 0.18, 0.18); },
    bigheart: t => [587, 740, 880, 1175, 1480].forEach((f, i) => note(sfxBus, 'sine', f, f, t + i * 0.08, 0.4, 0.17)),
    tick: t => note(sfxBus, 'square', 700, 700, t, 0.05, 0.08),
    go: t => [523, 784, 1047].forEach(f => note(sfxBus, 'triangle', f, f, t, 0.45, 0.16)),
    over: t => [784, 659, 523, 1047].forEach((f, i) => note(sfxBus, 'triangle', f, f, t + i * 0.14, 0.4, 0.2)),
    star: t => { note(sfxBus, 'sine', 1047, 1047, t, 0.3, 0.2); note(sfxBus, 'sine', 1568, 1568, t + 0.09, 0.5, 0.2); },
    click: t => note(sfxBus, 'triangle', 620, 820, t, 0.06, 0.18)
  };
  const last = {};
  function play(name) {
    if (!ctx || !FX[name] || !vol.sfx) return;
    const t = ctx.currentTime;
    if (last[name] && t - last[name] < 0.035) return;
    last[name] = t; FX[name](t + 0.004);
  }

  /* The instruments of music.js. Each gets where to play, the frequency, when, how long and how loud */
  const VOICES = {
    bass: (b, f, t, len, g) => note(b, 'triangle', f, f, t, len, g),
    flute: (b, f, t, len, g) => { note(b, 'sine', f, f, t, len * 1.1, 0.19 * g); note(b, 'triangle', f * 2, f * 2, t, len * 0.35, 0.035 * g); },
    soft: (b, f, t, len, g) => note(b, 'sine', f, f, t, len, 0.07 * g),
    pad: (b, f, t, len, g) => { note(b, 'sine', f, f, t, len, 0.085 * g); note(b, 'triangle', f * 1.004, f * 1.004, t, len, 0.03 * g); },
    pluck: (b, f, t, len, g) => note(b, 'triangle', f, f, t, len * 0.7, 0.075 * g),
    banjo: (b, f, t, len, g) => { note(b, 'triangle', f, f, t, len * 0.6, 0.2 * g); note(b, 'square', f * 2, f * 2, t, 0.07, 0.03 * g); },
    drop: (b, f, t, len, g) => { note(b, 'sine', f * 0.8, f, t, len * 0.3, 0.1 * g); note(b, 'sine', f, f, t + 0.03, len * 0.9, 0.17 * g); },
    box: (b, f, t, len, g) => { note(b, 'sine', f, f, t, len * 1.2, 0.13 * g); note(b, 'sine', f * 4, f * 4, t, 0.12, 0.03 * g); },
    bell: (b, f, t, len, g) => { note(b, 'sine', f, f, t, len * 1.4, 0.15 * g); note(b, 'sine', f * 2.76, f * 2.76, t, len * 0.4, 0.03 * g); },
    mallet: (b, f, t, len, g) => { note(b, 'sine', f, f, t, len * 0.6, 0.14 * g); note(b, 'sine', f * 4, f * 4, t, 0.05, 0.05 * g); },
    synth: (b, f, t, len, g) => { note(b, 'square', f, f, t, len * 0.6, 0.024 * g); note(b, 'sine', f, f, t, len * 0.8, 0.055 * g); },
    horn: (b, f, t, len, g) => { note(b, 'sawtooth', f / 2, f / 2, t, len * 0.9, 0.05 * g); note(b, 'triangle', f / 2, f / 2, t, len, 0.16 * g); },
    k: (b, f, t, len, g) => note(b, 'sine', 130, 45, t, 0.13, 0.32 * g),
    s: (b, f, t, len, g) => hiss(b, t, 0.08, 0.14 * g, 1700),
    h: (b, f, t, len, g) => hiss(b, t, 0.03, 0.06 * g, 7500, 'highpass'),
    w: (b, f, t, len, g) => note(b, 'sine', 950, 800, t, 0.045, 0.08 * g),
    j: (b, f, t, len, g) => hiss(b, t, 0.07, 0.06 * g, 9000, 'highpass'),
    t: (b, f, t, len, g) => note(b, 'sine', 100, 62, t, 0.2, 0.26 * g)
  };
  /* name: a region or 'menu'. calm: the slow version without drums, for driving there. A tune that is playing ends its bar first */
  const { SONGS, rush, beat } = root.MSC.Music;
  let calm = false, next = null, heat = 0, want = 1, speed = 1;
  function music(name, quiet = false) {
    const s = SONGS[name] || null, now = next || { song, calm }; if (now.song === s && now.calm === quiet) return;
    if (song && s && quiet) next = { song: s, calm: quiet }; else { next = null; song = s; calm = quiet; step = 0; if (ctx) nextAt = ctx.currentTime + 0.08; }
    clock(Infinity); if (!timer) timer = setInterval(pump, 40);
  }
  /* how many seconds are left: near the end the music hurries */
  function clock(left) { const r = rush(left); heat = r.heat; want = r.speed; }
  function pump() {
    if (!ctx || !song || ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.16) {
      if (next && step % song.beat === 0) { ({ song, calm } = next); next = null; step = 0; }
      speed += (want - speed) * 0.3; const eighth = 30 / (song.bpm * (calm ? 0.84 : speed));
      for (const [voice, n, at, len, loud] of beat(song, step, heat, calm)) VOICES[voice](musicBus, n && hz(n), nextAt + at * eighth, len * eighth, loud);
      nextAt += eighth; step++;
    }
  }
  root.MSC.Audio = { unlock, play, music, clock, setVolume, vol, VOICES, stop: () => { song = next = null; } };
})(window);
