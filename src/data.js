/* Midnight Snack Club - ingredients, baking, recipes, stages and their levels. */
(function (root) {
  'use strict';
  /* mix: goes into a mixing bowl. work: what a board does to it (chop with the knife, roll with the pin).
     made: comes out of a bowl, not out of a crate. The rest goes on a plate as it is. */
  const INGREDIENTS = {
    flour: { name: 'Flour', mix: true },
    egg: { name: 'Egg', mix: true },
    milk: { name: 'Milk', mix: true },
    butter: { name: 'Butter', mix: true },
    berry: { name: 'Strawberry', work: 'chop' },
    apple: { name: 'Apple', work: 'chop' },
    tomato: { name: 'Tomato', work: 'chop' },
    choc: { name: 'Chocolate', work: 'chop' },
    cream: { name: 'Whipped cream' },
    cheese: { name: 'Cheese' },
    dough: { name: 'Bread dough', work: 'roll', made: true },
    pastry: { name: 'Butter pastry', work: 'roll', made: true },
    batter: { name: 'Cake batter', made: true },
    choux: { name: 'Choux paste', made: true }
  };
  /* what the mixer makes. A mix may grow into a bigger one: dough plus an egg is cake batter */
  const MIXES = {
    dough: ['flour', 'milk'],
    pastry: ['flour', 'butter'],
    batter: ['flour', 'milk', 'egg'],
    choux: ['flour', 'butter', 'egg']
  };
  const MIX_TIME = 1.8; /* seconds for each thing in the bowl */
  /* what the oven makes of it, as it is or rolled flat first */
  const BAKES = {
    loaf: { from: 'dough' }, crust: { from: 'dough', rolled: true },
    croissant: { from: 'pastry' }, shell: { from: 'pastry', rolled: true },
    sponge: { from: 'batter' }, puff: { from: 'choux' }
  };
  const BAKE_TIME = 7;
  const RECIPES = {
    baguette: { name: 'Baguette', parts: ['loaf'], score: 22 },
    tomatoToast: { name: 'Tomato Baguette', parts: ['loaf', 'tomato:chop'], score: 32 },
    cheeseToast: { name: 'Cheese Baguette', parts: ['loaf', 'cheese'], score: 28 },
    cheesePizza: { name: 'Cheese Pizza', parts: ['crust', 'cheese'], score: 32 },
    pizza: { name: 'Tomato Pizza', parts: ['crust', 'tomato:chop', 'cheese'], score: 42 },
    croissant: { name: 'Croissant', parts: ['croissant'], score: 22 },
    chocCroissant: { name: 'Chocolate Croissant', parts: ['croissant', 'choc:chop'], score: 32 },
    appleTart: { name: 'Apple Tart', parts: ['shell', 'apple:chop'], score: 38 },
    berryTart: { name: 'Strawberry Tart', parts: ['shell', 'cream', 'berry:chop'], score: 44 },
    creamCake: { name: 'Cream Cake', parts: ['sponge', 'cream'], score: 34 },
    berryCake: { name: 'Strawberry Cake', parts: ['sponge', 'cream', 'berry:chop'], score: 46 },
    chocCake: { name: 'Chocolate Cake', parts: ['sponge', 'choc:chop'], score: 42 },
    creamPuff: { name: 'Cream Puff', parts: ['puff', 'cream'], score: 34 },
    eclair: { name: 'Chocolate Eclair', parts: ['puff', 'cream', 'choc:chop'], score: 46 },
    lavaCake: { name: 'Lava Cake', parts: ['sponge', 'choc:chop', 'cream'], score: 50 }
  };

  /* Map legend
     . floor   ~ ice   (space) void   X wall   # counter   C board
     M mixer with a bowl   O oven with a tray   P serving belt   R plate return   W sink
     T bin   E counter+extinguisher   D counter+plate   > < ^ v belts   @ portal
     1 2 chefs. Crates: */
  const CRATES = { f: 'flour', e: 'egg', m: 'milk', b: 'butter', s: 'berry', a: 'apple', t: 'tomato', c: 'choc', k: 'cream', h: 'cheese' };

  const pad = (x, y, dx, dy, o) => ({ x, y, w: 1.6, h: 1.6, dx, dy, period: 7, phase: 0, ...o });
  const cloud = (x, phase, o) => ({ x, y: 5, w: 1.8, h: 1.3, dx: 0, dy: 0.7, period: 6, phase, ...o });
  /* Each stage is a place with three levels. All levels of a stage have the same outer size, since the land around fits it */
  const STAGES = [
    {
      id: 'treehouse', name: 'Treehouse Nook',
      theme: { sky: ['#40356f', '#7c5a94'], floor: ['#d9a877', '#cf9b6a'], top: '#ffe3b3', side: '#b97a4f', voidKind: 'leaves' },
      levels: [
        {
          title: 'First Loaf', time: 150, gap: 17, patience: 90, stars: [50, 120, 190], menu: ['baguette'], weights: [1], burn: 1.4,
          tip: 'Put flour and milk in a mixer. Bake the dough in an oven, plate it, and set it on the serving belt.',
          map: ['##f#f#m#m##T#',
                'M...........#',
                'M...........P',
                '#...1###2...P',
                'D...........R',
                'D...........#',
                'O...........#',
                '##O##T##E#D##']
        },
        {
          title: 'Tomato Toast', time: 165, gap: 18, patience: 95, stars: [50, 110, 170], menu: ['baguette', 'tomatoToast'], weights: [1, 2], burn: 1.2,
          tip: 'Tomatoes go on a board first: press Use to chop. Then add them to the plate.',
          map: ['##f#m###t#t##',
                'M...........C',
                'M...........C',
                '#..1.###.2..#',
                'D...........P',
                'D...........P',
                'O...........R',
                '##O#T##E##D##']
        },
        {
          title: 'Bread Rush', time: 180, gap: 16, patience: 95, stars: [50, 120, 190], menu: ['baguette', 'tomatoToast', 'cheeseToast'], weights: [1, 2, 2],
          tip: 'A long counter splits the room. Hand things over it, and take bread out before it burns!',
          map: ['#f#m#t#h#t###',
                'M.....#.....C',
                'M.....#.....C',
                '#..1..#..2..#',
                'D.....#.....P',
                'D...........P',
                '#...........R',
                '#O#O#T#E#D###']
        }]
    },
    {
      id: 'pumpkin', name: 'Pumpkin Porch',
      theme: { sky: ['#2f2a5e', '#a1566a'], floor: ['#c98f7d', '#bf8270'], top: '#ffd9a8', side: '#9b5a5f', voidKind: 'leaves' },
      levels: [
        {
          title: 'Pizza Night', time: 180, gap: 20, patience: 105, stars: [80, 170, 270], menu: ['cheesePizza'], weights: [1],
          tip: 'Pizza dough goes on a board: press Use to roll it flat, then bake it. Wash the plates!',
          map: ['##f#m###h#h##',
                'M...........C',
                'M.....#.....C',
                '#..1..#..2..#',
                'D.....#.....O',
                'D.....#.....O',
                'D...........#',
                '##WR#PP#E##T#']
        },
        {
          title: 'Tomato Harvest', time: 190, gap: 20, patience: 120, stars: [50, 110, 180], menu: ['cheesePizza', 'pizza'], weights: [1, 2],
          tip: 'Boards roll dough and chop tomatoes. Share them out!',
          map: ['#f#m###t#h#t#',
                'C.....#.....M',
                'C.....#.....M',
                '#..1.....2..#',
                'O.....#.....D',
                'O.....#.....D',
                '#...........D',
                '#T#E#PP#RW###']
        },
        {
          title: 'Orchard Feast', time: 210, gap: 20, patience: 115, stars: [90, 190, 300], menu: ['cheesePizza', 'pizza', 'appleTart'], weights: [1, 2, 2],
          tip: 'Flour and butter make pastry. Roll it flat for a tart, and add chopped apple.',
          map: ['#f#m#b#a#t#h#',
                'M...........C',
                'M..##...##..C',
                '#..1.....2..#',
                'D...........O',
                'D..##...##..O',
                'D...........#',
                '##WR#PP#E##T#']
        }]
    },
    {
      id: 'pond', name: 'Lily Pond',
      theme: { sky: ['#1f3b63', '#2f6f7e'], floor: ['#9ccf9b', '#8fc48f'], top: '#fff0c7', side: '#5f8f77', voidKind: 'water' },
      levels: [
        {
          title: 'Across the Water', time: 180, gap: 19, patience: 105, stars: [80, 190, 310], menu: ['croissant'], weights: [1],
          tip: 'Hold Use to throw: the longer you hold, the farther it flies. Or ride the lily pad.',
          platforms: [pad(6, 3.6, 1.4, 0)],
          map: ['#f#b##   ##OO##',
                'M.....   .....#',
                'M.....   .....#',
                '#..1..   ..2..#',
                '#.....   .....P',
                '#.....   .....P',
                '#.....   .....R',
                '#f#b#T   EDDTW#']
        },
        {
          title: 'Two Lily Pads', time: 190, gap: 19, patience: 110, stars: [70, 160, 260], menu: ['croissant', 'chocCroissant'], weights: [1, 2],
          tip: 'Chop chocolate on this bank, bake on the other. Two pads drift between them.',
          platforms: [pad(6, 1.2, 1.4, 0), pad(6, 5, 1.4, 0, { phase: 0.5 })],
          map: ['#f#b##   ##O#O#',
                'M.....   .....D',
                'M.....   .....D',
                '#..1..   ..2..#',
                'C.....   .....P',
                'C.....   .....P',
                '#.....   .....R',
                '#c#c#T   E#DTW#']
        },
        {
          title: 'The Narrow Bridge', time: 210, gap: 20, patience: 115, stars: [80, 170, 280], menu: ['croissant', 'chocCroissant', 'berryTart'], weights: [1, 2, 2],
          tip: 'One bridge, one chef wide. Throwing is quicker than queueing.',
          map: ['#f#b##   ##O#O#',
                'M.....   .....E',
                'M.....   .....T',
                '#..1.......2..#',
                'C.....   .....P',
                'C.....   .....P',
                'T.....   .....R',
                '#c#s#k   #DDWD#']
        }]
    },
    {
      id: 'attic', name: 'Toybox Attic', split: true,
      theme: { sky: ['#4b2f63', '#8a4f7d'], floor: ['#a9b6e6', '#9dabdf'], top: '#ffe9d1', side: '#7a6bb5', voidKind: 'night' },
      levels: [
        {
          title: 'Apple Express', time: 180, gap: 21, patience: 110, stars: [50, 110, 180], menu: ['appleTart'], weights: [1],
          tip: 'The attic is split. Send pastry and apples along the belt to the other side.',
          map: ['#f#b###X##O#O##',
                'C......X......#',
                'C..1...X...2..P',
                '#......X......P',
                '#.>>>>>>>>>>#.R',
                '#......X......#',
                'M......X......W',
                '#a#M#T#X#E#DDT#']
        },
        {
          title: 'Strawberry Line', time: 200, gap: 21, patience: 115, stars: [70, 150, 250], menu: ['appleTart', 'berryTart'], weights: [1, 2],
          tip: 'One side makes pastry, the other side does all the rest. Keep it coming!',
          map: ['#f#b###X#a#s#k#',
                'C......X......C',
                'C..1...X...2..#',
                '#.>>>>>>>>>>#.P',
                '#......X......P',
                'M......X......R',
                'M......X......W',
                '##T####XOEODDT#']
        },
        {
          title: 'There and Back', time: 220, gap: 22, patience: 125, stars: [70, 150, 240], menu: ['appleTart', 'berryTart', 'croissant'], weights: [1, 2, 1],
          tip: 'The ovens are on the left, the plates on the right. Send plates over, and get them back full.',
          map: ['#f#b#O#X#a#s#k#',
                'M......X......C',
                'M..1...X...2..C',
                '#.>>>>>>>>>>#.P',
                '#.#<<<<<<<<<<.P',
                '#......X......R',
                'O......X......W',
                '##C#T#EX#DDDT##']
        }]
    },
    {
      id: 'clouds', name: 'Cloud Bakery',
      theme: { sky: ['#5c6fc4', '#f2a7b8'], floor: ['#fff4fb', '#f1e4f6'], top: '#ffd3df', side: '#b58ac9', voidKind: 'sky' },
      levels: [
        {
          title: 'Cream Clouds', time: 200, gap: 21, patience: 115, stars: [80, 180, 290], menu: ['creamCake'], weights: [1],
          tip: 'Cake needs flour, milk and an egg. Three islands, drifting clouds: watch your step!',
          platforms: [pad(6, 1.6, 1.4, 0), cloud(3.6, 0), cloud(9.6, 0.5)],
          map: ['#f#e##   ##O#O#',
                'm.....   .....#',
                'M.1...   ...2.D',
                'M.....   .....#',
                '#kT...   ...TE#',
                '               ',
                '               ',
                '  #.........#  ',
                '  #DTDPP#WR##  ']
        },
        {
          title: 'Berry Skies', time: 210, gap: 21, patience: 120, stars: [100, 210, 340], menu: ['creamCake', 'berryCake'], weights: [1, 2],
          tip: 'Strawberries here, cream over there. Throw what you can!',
          platforms: [pad(6, 1.6, 1.4, 0), cloud(3.6, 0), cloud(9.6, 0.5)],
          map: ['#f#e#m   #O#O##',
                'M.....   .....#',
                'M.1...   ...2.E',
                '#.....   .....T',
                '#sC...   ...Ck#',
                '               ',
                '               ',
                '  #.........#  ',
                '  #DTDPP#WR##  ']
        },
        {
          title: 'Stormy Sponge', time: 225, gap: 21, patience: 125, stars: [100, 210, 330], menu: ['creamCake', 'berryCake', 'chocCake'], weights: [1, 2, 2],
          tip: 'The wind is up: the clouds move faster today.',
          platforms: [pad(6, 1.6, 1.4, 0, { period: 5 }), cloud(3.6, 0, { period: 4.4 }), cloud(9.6, 0.5, { period: 4.4 })],
          map: ['#f#e#m   #O#O##',
                'M.....   .....#',
                'M.1...   ...2.E',
                'C.....   .....T',
                '#sc...   ...kD#',
                '               ',
                '               ',
                '  C.........#  ',
                '  #DT#PP#WR##  ']
        }]
    },
    {
      id: 'hollow', name: 'Mushroom Hollow',
      theme: { sky: ['#1f2b4d', '#4f3f86'], floor: ['#8fa8a0', '#839d96'], top: '#f3d9ff', side: '#6a5a9c', voidKind: 'night' },
      levels: [
        {
          title: 'Puff Portal', time: 200, gap: 20, patience: 115, stars: [100, 210, 340], menu: ['creamPuff'], weights: [1],
          tip: 'Flour, butter and an egg make choux. Step in a glowing ring to pop out of the other one.',
          map: ['#f#e#b#X#k#k###',
                'M......X......#',
                'M..@...#...@..#',
                '#......#......#',
                '#..1...#...2..P',
                '#......#......P',
                '#......X......R',
                '#D#T#D#X#OEODW#']
        },
        {
          title: 'Eclair Echo', time: 215, gap: 20, patience: 130, stars: [70, 160, 260], menu: ['creamPuff', 'eclair'], weights: [1, 2],
          tip: 'Hand things over the middle, or take the ring.',
          map: ['#f#e#b#X#k#c###',
                'M......X......C',
                'M..@...#...@..C',
                '#......#......#',
                '#..1...#...2..P',
                'O......#......P',
                'O......X......R',
                '#E#T#D#X#DDTW##']
        },
        {
          title: 'Deep Hollow', time: 230, gap: 21, patience: 125, stars: [80, 170, 270], menu: ['creamPuff', 'eclair', 'creamCake'], weights: [1, 2, 2],
          tip: 'Butter for choux, milk for cake. Read the card before you fill the bowl.',
          map: ['#f#e#b#X#k#c#m#',
                'M......X......C',
                'M.@....#......C',
                '#......#......#',
                '#..1...#...2..P',
                'O......#......P',
                'O......X....@.R',
                '#E#T#D#X#DDTW##']
        }]
    },
    {
      id: 'rink', name: 'Frosted Rink',
      theme: { sky: ['#2b4a7f', '#8fb7dd'], floor: ['#d8f1ff', '#c9e7fa'], top: '#ffffff', side: '#7ba3d0', voidKind: 'water' },
      levels: [
        {
          title: 'Thin Ice', time: 200, gap: 20, patience: 115, stars: [100, 210, 330], menu: ['croissant', 'creamPuff'], weights: [1, 2],
          tip: 'Slippery! Steer early, and mind the hole in the middle.',
          map: ['##f#b#e##OO#k##',
                'M~~~~~~~~~~~~~#',
                'M~~~~~   ~~~~~#',
                '#~~1~~   ~~2~~P',
                '#~~~~~   ~~~~~P',
                'D~~~~~   ~~~~~R',
                'D~~~~~~~~~~~~~#',
                '#D####T##E##W##']
        },
        {
          title: 'Twin Holes', time: 215, gap: 20, patience: 120, stars: [90, 190, 310], menu: ['croissant', 'chocCroissant', 'creamCake'], weights: [1, 2, 2],
          tip: 'Two holes now, and a slippery cross between them.',
          map: ['#f#b#e#m##O#O##',
                'M~~~~~~~~~~~~~#',
                'M~~   ~~~   ~~#',
                '#~~1~~~~~~2~~~P',
                'C~~   ~~~   ~~P',
                'C~~~~~~~~~~~~~R',
                'D~~~~~~~~~~~~~#',
                '#D#k#c#T#E#DW##']
        },
        {
          title: 'Ice Cream Cakes', time: 230, gap: 21, patience: 125, stars: [80, 170, 280], menu: ['creamPuff', 'berryCake', 'chocCroissant'], weights: [1, 2, 2],
          tip: 'Everything is on ice. Hold Use longer to throw over the hole.',
          map: ['#f#b#e#m#s#O#O#',
                'M~~~~~~~~~~~~~#',
                'M~~~~     ~~~~#',
                '#~~1~     ~2~~P',
                'C~~~~     ~~~~P',
                'C~~~~     ~~~~R',
                'D~~~~~~~~~~~~~#',
                '#D#k#c#T#E#DW##']
        }]
    },
    {
      id: 'comet', name: 'Comet Rooftop',
      theme: { sky: ['#191536', '#5a3b86'], floor: ['#8d86c9', '#827bbf'], top: '#ffe08f', side: '#5b4a94', voidKind: 'night' },
      levels: [
        {
          title: 'City Orders', time: 240, gap: 22, patience: 130, stars: [80, 180, 290], menu: ['pizza', 'appleTart', 'croissant'], weights: [2, 2, 1],
          tip: 'Two belts, two comets. One side mixes, the other side bakes.',
          platforms: [pad(7, 2, 1.4, 0), pad(7, 6.2, 1.4, 0, { phase: 0.5 })],
          map: ['#f#m#b#   #t#h#a#',
                'M.....#   #.....C',
                'M......   ......C',
                '#..1...   ...2..#',
                '#.....>>>>#.....#',
                'D.....#<<<<.....O',
                'D......   ......O',
                '#......   ......#',
                '#TCDD#W   RPP#TE#']
        },
        {
          title: 'Sweet Skyline', time: 250, gap: 22, patience: 155, stars: [80, 170, 270], menu: ['berryTart', 'eclair', 'chocCake'], weights: [1, 1, 1],
          tip: 'Three mixes from four crates. Say out loud what you are making!',
          platforms: [pad(7, 2, 1.4, 0, { period: 6 }), pad(7, 6.2, 1.4, 0, { period: 6, phase: 0.5 })],
          map: ['#f#b#e#   #k#c#s#',
                'M.....#   #.....C',
                'M......   ......C',
                'm..1...   ...2..#',
                '#.....>>>>#.....#',
                'O.....#<<<<.....D',
                'O......   ......D',
                '#......   ......#',
                '#TE#D#W   RPP#T##']
        },
        {
          title: 'The Grand Bake', time: 270, gap: 22, patience: 160, stars: [70, 150, 230], menu: ['pizza', 'berryCake', 'eclair', 'appleTart'], weights: [1, 1, 1, 1],
          tip: 'The last one! Every crate, every trick you know.',
          platforms: [pad(7, 2, 1.4, 0, { period: 6 }), pad(7, 6.2, 1.4, 0, { period: 6, phase: 0.5 })],
          map: ['#f#m#b#   #t#h#k#',
                'M.....#   #.....C',
                'M......   ......C',
                'e..1...   ...2..s',
                '#.....>>>>#.....a',
                'O.....#<<<<.....c',
                'O......   ......D',
                '#......   ......D',
                '#TE#D#W   RPP#T##']
        }]
    },
    { /* lava: now and then a blob of it lands on a counter and sets it on fire. first: after how many seconds, every: how often */
      id: 'ember', name: 'Lava Cake Crater',
      theme: { sky: ['#3a1430', '#c2512f'], floor: ['#a7808c', '#987280'], top: '#ffe3bd', side: '#8a4338', voidKind: 'lava' },
      levels: [
        {
          title: 'First Eruption', time: 215, gap: 21, patience: 130, stars: [70, 160, 260], menu: ['chocCake', 'lavaCake'], weights: [1, 2], lava: { first: 30, every: 38 },
          tip: 'The volcano spits! Watch for the red ring: lava lands there. Keep the extinguisher close.',
          map: ['#f#m#e##c#k#T#',
                'M............C',
                'M....    ....C',
                '#..1......2..P',
                'D....    ....P',
                'D............R',
                'O............#',
                '##O#T##E##DWD#']
        },
        {
          title: 'Hot Crossing', time: 235, gap: 22, patience: 135, stars: [70, 180, 300], menu: ['tomatoToast', 'cheeseToast', 'pizza'], weights: [1, 1, 2], lava: { first: 34, every: 36 },
          tip: 'Slabs of rock drift over the lava. Mix on the left, bake on the right.',
          platforms: [pad(5, 1.2, 2.4, 0), pad(5, 5.2, 2.4, 0, { phase: 0.5 })],
          map: ['#f#m#    #t#h#',
                'M....    ....C',
                'M....    ....C',
                'E..1.    .2..P',
                '#....>>>>....P',
                'D....    ....R',
                'D....    ....O',
                '#WTDD    TE#O#']
        },
        {
          title: 'Dragon Feast', time: 260, gap: 22, patience: 150, stars: [80, 190, 310], menu: ['chocCroissant', 'eclair', 'lavaCake'], weights: [1, 1, 2], lava: { first: 28, every: 32 },
          tip: 'The dragon is hungry. Two pools of lava, six crates, and more eruptions than ever.',
          map: ['#f#b#e#m#c#k##',
                'M............#',
                'M..  ....  ..C',
                '#..  1..2  ..C',
                'D..  ....  ..P',
                'D............P',
                'O............R',
                '#OO#T##E##DWD#']
        }]
    }
  ];
  /* all levels in a row. stage: the id of its place, part: 0, 1 or 2 */
  const LEVELS = STAGES.flatMap((s, n) => s.levels.map((l, k) => ({ ...l, id: s.id + '-' + (k + 1), stage: s.id, stageNo: n, part: k, code: (n + 1) + '-' + (k + 1), place: s.name, name: l.title, split: !!s.split, theme: s.theme })));

  /* by number of chefs: how much faster orders come, and how much higher the star goals are */
  const RUSH = { 2: 1, 3: 1.2, 4: 1.4 };

  root.MSC = root.MSC || {};
  root.MSC.Data = { INGREDIENTS, MIXES, MIX_TIME, BAKES, BAKE_TIME, RECIPES, CRATES, STAGES, LEVELS, RUSH };
})(typeof window !== 'undefined' ? window : globalThis);
