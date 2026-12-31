/* Not a test: prints what one lone bot scores, to set star goals. node tests/balance.js */
'use strict';
const { Data, start, Bot } = require('./helpers');
for (const l of Data.LEVELS) {
  const out = [];
  for (const seed of [1, 2, 3]) {
    const g = start(l.id, { seed }), bot = new Bot(g);
    try { while (g.phase === 'play') { if (l.lava) bot.douse(); bot.cook(g.orders[0].recipe); } } catch (e) { if (g.phase === 'play') { if (!l.lava) throw e; console.log(l.id, 'stopped with', Math.round(g.timeLeft), 's left:', e.message); } }
    out.push(g.score + ' (' + g.stats.served + ' served, ' + g.stats.expired + ' late)');
  }
  console.log(l.id.padEnd(10), l.stars.join('/').padEnd(12), out.join('  '));
}
