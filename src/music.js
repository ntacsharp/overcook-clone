/* Bakery Rush - the songs: one original tune for each region, and one for the menus. Only notes here, no sound (see audio.js), so
   that they can be checked without a browser. */
(function (root) {
  'use strict';
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], LYDIAN = [0, 2, 4, 6, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], EMBER = [0, 1, 4, 5, 7, 8, 10];
  /* tune: one word for each bar, one sign for each eighth: '.' rests, 0-9 and a-e are steps of the scale (7: an octave up).
     chords: the step each bar's chord stands on. bass: r root, f fifth, o octave. comp: x where the chord is struck.
     drums: k kick, s snare, h hat, w wood block, j sleigh bells, t low drum. swing: how late every second eighth comes */
  const SONGS = {
    menu: { bpm: 84, root: 62, scale: MAJOR, lead: 'flute', chordal: 'soft', chords: '0534', bass: 'r...f...', comp: '.x.x.x.x', drums: [], tune: '6.74.2.. 5.42.1.. 7.59.87. 6.4.8...' },
    /* a forest walk: flute, plucked strings and wood blocks */
    treehouse: { bpm: 112, root: 60, scale: MAJOR, lead: 'flute', chordal: 'pluck', swing: 0.16, chords: '0304534030345144', bass: 'r...f.r.', comp: '..x...x.', drums: ['k...k...', 'w..w..w.', '..h...h.'], tune: '4.5.7.4. 5.7.5.3. 4.2.4.7. 6...4... 7.5.7.9. a.9.7.5. 6.8.6.4. 7....... a..a9.7. 9..97.4. 5.7.a.7. 8...6... 9..97.5. 8..85.3. 4.5.6.8. b.8.6.4.' },
    /* a barn dance: banjo over an oom-pah bass */
    pumpkin: { bpm: 126, root: 55, scale: MAJOR, lead: 'banjo', chordal: 'pluck', chords: '0030004033003040', bass: 'r.f.r.f.', comp: '.x.x.x.x', drums: ['k...k...', '..s...s.', '.h.h.hhh'], tune: '4457.754 2.4.2.0. 3357.a75 4.2...4. 4457.754 2.4.7.9. 8.6.4.6. 7...7... a.a97.5. 7.a.c.a. b.9.7.9. b...4... a.a97.5. 9.974.2. 6.8.b.8. 7..77...' },
    /* drops on a pond: a slow bossa */
    pond: { bpm: 104, root: 53, scale: LYDIAN, lead: 'drop', chordal: 'soft', chords: '0101514025142514', bass: 'r..fr..f', comp: 'x..x..x.', drums: ['k..kk..k', 'w..w..w.', 'hhhhhhhh'], tune: '4..6.4.. 5..8.5.. 4..6.9.. 8...6.5. 9..7.5.. 8..5.3.. 6..4.8.. 7....... b..9.6.. c..9.7.. a..8.5.. b..8.6.. 9..b.9.. 7..9.5.. 5.8.a.8. b.......' },
    /* a music box that waltzes: six eighths to a bar */
    attic: { bpm: 138, root: 62, scale: MAJOR, lead: 'box', chordal: 'box', chords: '0403140052305144', bass: 'r.....', comp: '..x.x.', drums: ['k.....', '..w.w.'], tune: '7.4.2. 6.4.8. 7.9.b. a..97. 8.a.8. 6.8.4. 7.2.4. 7..... c.9.7. b.9.6. a.7.5. 9.7.4. 7.9.c. a.8.5. b.8.6. 8.6.4.' },
    /* floating: long soft chords and high bells */
    clouds: { bpm: 100, root: 57, scale: MAJOR, lead: 'bell', chordal: 'pad', chords: '0230534434253400', bass: 'r.....f.', comp: 'x.......', drums: ['k.......', '....s...', '..h...h.'], tune: 'b...9... b...d.b. a...c.a. 9...7... 9...c.9. a...7... 8...6.8. b....... c.a.7... b.8.6... d.b.9... c.9.7... a.c.a.7. 8.b.8.6. 7...4... 7.......' },
    /* something tiptoes between the mushrooms: marimba */
    hollow: { bpm: 110, root: 64, scale: DORIAN, lead: 'mallet', chordal: 'mallet', swing: 0.28, chords: '0303063026302644', bass: 'r..r..f.', comp: '..x..x..', drums: ['k.....k.', '...w...w', '.h.h.h.h'], tune: '0.2.4.2. 5..3...5 4.2.0.2. 3...5.7. 7.9.7.4. 8..6.3.. 5.3.5.7. 4....... 9.b.9.6. 8..a.8.. 7.5.3.5. 4...2... 6.9.b.9. a..8.6.. 8.6.4.6. b...8...' },
    /* skating: glockenspiel and sleigh bells */
    rink: { bpm: 130, root: 58, scale: MAJOR, lead: 'bell', chordal: 'pluck', chords: '0453034034251404', bass: 'r...f...', comp: '..x...x.', drums: ['k...k...', '....s...', 'j.jjj.jj'], tune: '7.797.4. 6.686.4. 5.7.9.c. a...7... b.b.9.7. a.a.7.5. 8.9.8.6. 7...4... a.c.a.7. b.8.6.8. 9.b.d.b. c...9... 8.a.8.5. 6.8.b.8. 9.7.4.7. 8...b...' },
    /* a dance floor among the stars */
    comet: { bpm: 122, root: 59, scale: MINOR, lead: 'synth', chordal: 'synth', chords: '0526053456005624', bass: 'r.orr.or', comp: '.x.x.x.x', drums: ['k.k.k.k.', '..s...s.', '.h.h.h.h'], tune: '7.7.9.b. c..b9... b.9.6.9. 8...a... b.b.9.7. 9..7c... a.c.a.7. 8...b... c.c.b.9. a.a.8.6. b..97... 9.b.e.b. c.9.7.9. d.a.8.a. 9.b.d.b. b.8.6.8.' },
    /* the dragon's drums: low horns, dark and heavy */
    ember: { bpm: 124, root: 52, scale: EMBER, lead: 'horn', chordal: 'mallet', chords: '0101031030103110', bass: 'r.rr..rf', comp: 'x..x....', drums: ['k..k..k.', 't.tt.tt.', '....s...'], tune: '7.787.4. 5...3.1. 0.2.4.5. 3...5... 7.787.9. a.9.8.7. 8.5.3.1. 0....... a..a9.7. b..9.7.. a.8.a.c. b...9... c.a.7.a. 8.a.8.5. 3.5.8.5. 7...4...' }
  };
  for (const s of Object.values(SONGS)) { s.tune = s.tune.split(' '); s.beat = s.tune[0].length; s.steps = s.tune.length * s.beat; }

  /* How hard the clock presses. It starts a minute before the end: the song gets steadily faster, and at 60, 30 and 10 seconds
     more joins in (heat 1, 2, 3) */
  const FROM = 60;
  function rush(left) { return left > FROM ? { heat: 0, speed: 1 } : { heat: left > 30 ? 1 : left > 10 ? 2 : 3, speed: 1.06 + 0.4 * (1 - Math.max(0, left) / FROM) }; }

  /* What sounds at one step of a song: [voice, note or 0, when (in eighths after the step), how long (in eighths), how loud].
     calm: without drums, for the map. heat: see rush */
  function beat(song, step, heat = 0, calm = false) {
    const i = step % song.steps, bar = Math.floor(i / song.beat), k = i % song.beat, late = k % 2 ? song.swing || 0 : 0, out = [], up = calm ? 0 : [0, 0, 1, 3][heat], of = q => song.root + up + 12 * Math.floor(q / 7) + song.scale[q % 7];
    const chord = +song.chords[bar], add = (...n) => out.push(n), low = song.root > 57 ? 24 : 12, b = song.bass[k];
    if (b !== '.') add('bass', of(chord + (b === 'f' ? 4 : 0)) - low + (b === 'o' ? 12 : 0), late, 1.7, 0.4);
    else if (heat > 1 && !calm) add('bass', of(chord) - low + (k % 2 ? 12 : 0), late, 0.7, 0.28); /* the bass starts to run */
    if (song.comp[k] === 'x') for (const q of [0, 2, 4]) add(song.chordal, of(chord + q), late, song.chordal === 'pad' ? song.beat : 1.3, 1);
    const m = song.tune[bar][k]; if (m !== '.') { const q = parseInt(m, 16); add(song.lead, of(q) + 12, late, 2, 1); if (heat > 2 && !calm) add(song.lead, of(q) + 24, late, 1, 0.45); }
    if (calm) return out;
    for (const d of song.drums) if (d[k] !== '.') add(d[k], 0, late, 0, 1);
    if (heat) { add('h', 0, 0, 0, 0.8); if (heat > 1) add('h', 0, 0.5, 0, 0.7); if (k % 2 === 0) add('w', 0, 0, 0, k % 4 ? 0.7 : 1); if (heat > 1 && k % 2 === 0) add('k', 0, 0, 0, 0.8); if (heat > 2 && k % 2) add('s', 0, 0, 0, 0.7); } /* a ticking clock, then a gallop */
    return out;
  }
  root.MSC = root.MSC || {};
  root.MSC.Music = { SONGS, FROM, rush, beat };
})(typeof window !== 'undefined' ? window : globalThis);
