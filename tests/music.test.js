'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Data } = require('./helpers');
require(path.join(__dirname, '..', 'src', 'music.js'));
const { SONGS, rush, beat } = globalThis.MSC.Music;
const DRUMS = 'kshwjt';

test('every region has its own tune', () => {
  const ids = Data.STAGES.map(s => s.id); for (const id of ids) assert.ok(SONGS[id], id + ' has no tune');
  assert.equal(new Set(ids.map(id => SONGS[id].tune.join(' '))).size, ids.length); assert.equal(new Set(ids.map(id => SONGS[id].bpm + SONGS[id].lead + SONGS[id].drums)).size, ids.length);
});

test('the songs are written down right: even bars, notes of the scale, and each bar starts in its chord', () => {
  for (const [id, s] of Object.entries(SONGS)) {
    assert.equal(s.chords.length, s.tune.length, id); for (const q of [...s.tune, s.bass, s.comp, ...s.drums]) assert.equal(q.length, s.beat, id + ': ' + q);
    s.tune.forEach((bar, i) => { if (bar[0] !== '.') assert.ok((id === 'menu' ? [0, 2, 4, 6] : [0, 2, 4]).includes((parseInt(bar[0], 16) - +s.chords[i] + 14) % 7), id + ' bar ' + (i + 1) + ' starts outside its chord'); });
    for (const calm of [true, false]) for (let heat = 0; heat < 4; heat++) for (let i = 0; i < s.steps; i++) for (const [v, n, at, len, loud] of beat(s, i, heat, calm)) { assert.ok([n, at, len, loud].every(Number.isFinite), id); if (DRUMS.includes(v)) assert.ok(!calm, id + ': drums on the map'); else assert.ok(n > 24 && n <= 110, id + ': ' + v + ' plays ' + n); }
  }
});

test('the music hurries more and more in the last minute', () => {
  assert.deepEqual(rush(Infinity), { heat: 0, speed: 1 }); assert.deepEqual(rush(61), { heat: 0, speed: 1 });
  let last = rush(61); for (let t = 60; t >= 0; t--) { const r = rush(t); assert.ok(r.speed > last.speed && r.heat >= last.heat); last = r; } assert.equal(last.heat, 3);
  for (const [id, s] of Object.entries(SONGS)) { const busy = h => { let n = 0; for (let i = 0; i < s.steps; i++) n += beat(s, i, h).length; return n; }; for (let h = 1; h < 4; h++) assert.ok(busy(h) > busy(h - 1), id + ' at heat ' + h); }
});
