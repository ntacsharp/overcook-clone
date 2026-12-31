/* Midnight Snack Club - all sound is synthesised here. Original tunes, no files. */
(function (root) {
  'use strict';
  let ctx = null, master, musicBus, sfxBus, timer = null, step = 0, nextAt = 0, song = null, hurry = false;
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

  /* Music: two short original loops. Each bar is a chord; the melody is made by
     walking a seeded path through the scale, so it is a composition, not a copy. */
  const SONGS = {
    menu: { bpm: 84, root: 62, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], tune: [11, null, 12, 7, null, 4, null, null, 9, null, 7, 4, null, 2, null, null, 12, null, 9, 16, null, 14, 12, null, 11, null, 7, null, 14, null, null, null] },
    play: { bpm: 116, root: 60, chords: [[0, 4, 7], [2, 5, 9], [4, 7, 11], [5, 9, 12], [0, 4, 7], [9, 12, 16], [2, 5, 9], [7, 11, 14]], tune: [7, null, 9, 12, null, 9, null, 4, 5, null, 9, null, 14, null, 12, null, 11, null, 7, 4, null, 7, 11, null, 12, null, 9, null, 5, null, null, 4, 7, null, 4, 7, null, 12, null, 14, 16, null, null, 12, null, 9, null, null, 14, null, 9, 5, null, 9, 14, null, 11, null, 14, null, 7, null, null, null] }
  };
  function music(name) {
    if (song === SONGS[name]) return;
    song = SONGS[name] || null; step = 0; hurry = false;
    if (ctx) nextAt = ctx.currentTime + 0.08;
    if (!timer) timer = setInterval(pump, 40);
  }
  function pump() {
    if (!ctx || !song || ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.16) {
      const eighth = 30 / (song.bpm * (hurry ? 1.28 : 1));
      const n = song.tune.length, i = step % n, chord = song.chords[Math.floor(i / 8) % song.chords.length], k = i % 8;
      if (k === 0 || k === 4 || (song === SONGS.play && k === 6)) note(musicBus, 'triangle', hz(song.root - 24 + chord[k === 4 ? 2 : 0]), hz(song.root - 24 + chord[k === 4 ? 2 : 0]), nextAt, eighth * 1.7, 0.42);
      if (k % 2 === 1) for (const c of chord.slice(0, 3)) note(musicBus, 'sine', hz(song.root + c), hz(song.root + c), nextAt, eighth * 1.2, 0.07);
      if (song.tune[i] !== null) {
        const f = hz(song.root + 12 + song.tune[i]);
        note(musicBus, 'sine', f, f, nextAt, eighth * 2.2, 0.19); note(musicBus, 'triangle', f * 2, f * 2, nextAt, eighth * 0.7, 0.035);
      }
      if (song === SONGS.play) { if (k % 2 === 0) hiss(musicBus, nextAt, 0.035, 0.09, 7500, 'highpass'); if (k === 2 || k === 6) hiss(musicBus, nextAt, 0.07, 0.13, 1700); }
      nextAt += eighth; step++;
    }
  }
  root.MSC.Audio = { unlock, play, music, setVolume, vol, hurry: v => { hurry = v; }, stop: () => { song = null; } };
})(window);
