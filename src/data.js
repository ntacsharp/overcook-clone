/* Midnight Snack Club - ingredients, recipes, levels. */
(function (root) {
  'use strict';
  /* chop: needs the board first. cook: which cookware can take it afterwards. */
  const INGREDIENTS = {
    leaf: { name: 'Starleaf', chop: true },
    tomato: { name: 'Tomato', chop: true },
    berry: { name: 'Berry', chop: true },
    pumpkin: { name: 'Pumpkin', chop: true, cook: ['pot'] },
    mushroom: { name: 'Mushroom', chop: true, cook: ['pot', 'pan'] },
    fish: { name: 'Fish', chop: true, cook: ['pan'] },
    rice: { name: 'Rice', cook: ['pot'] },
    batter: { name: 'Batter', cook: ['pan'] },
    nori: { name: 'Nori' },
    tortilla: { name: 'Tortilla' }
  };
  const POT_RECIPES = [
    { out: 'rice:boil', need: ['rice'], time: 6 },
    { out: 'soup:pumpkin', need: ['pumpkin', 'pumpkin', 'pumpkin'], time: 9 },
    { out: 'soup:mushroom', need: ['mushroom', 'mushroom', 'mushroom'], time: 9 },
    { out: 'soup:stew', need: ['mushroom', 'mushroom', 'pumpkin'], time: 9 }
  ];
  const PAN_TIME = 6;
  const RECIPES = {
    salad: { name: 'Starleaf Salad', parts: ['leaf:chop'], score: 16 },
    gardenSalad: { name: 'Garden Salad', parts: ['leaf:chop', 'tomato:chop'], score: 24 },
    pumpkinSoup: { name: 'Pumpkin Soup', parts: ['soup:pumpkin'], score: 36 },
    mushroomSoup: { name: 'Mushroom Soup', parts: ['soup:mushroom'], score: 36 },
    stew: { name: 'Hollow Stew', parts: ['soup:stew'], score: 40 },
    riceBall: { name: 'Moon Rice Ball', parts: ['rice:boil', 'nori'], score: 26 },
    fishBall: { name: 'Fishy Rice Ball', parts: ['rice:boil', 'nori', 'fish:fry'], score: 38 },
    fishTaco: { name: 'Fish Taco', parts: ['tortilla', 'fish:fry', 'leaf:chop'], score: 38 },
    mushTaco: { name: 'Mushroom Taco', parts: ['tortilla', 'mushroom:fry'], score: 30 },
    pancake: { name: 'Sleepy Pancakes', parts: ['batter:fry'], score: 22 },
    berryPancake: { name: 'Berry Pancakes', parts: ['batter:fry', 'berry:chop'], score: 32 }
  };

  /* Map legend
     . floor   ~ ice   (space) void   X wall   # counter   C chopping board
     S stove+pot   F stove+pan   P serving hatch   R plate return   W sink
     T bin   E counter+extinguisher   D counter+plate   > < ^ v belts   @ portal
     1 2 chefs. Crates: */
  const CRATES = { l: 'leaf', t: 'tomato', p: 'pumpkin', m: 'mushroom', r: 'rice', n: 'nori', f: 'fish', o: 'tortilla', b: 'batter', s: 'berry' };

  const LEVELS = [
    {
      id: 'treehouse', name: 'Treehouse Nook', time: 150, gap: 15, patience: 80, stars: [80, 200, 340],
      menu: ['salad', 'gardenSalad'], weights: [2, 1],
      tip: 'Grab food, put it on a board, press Use to chop, then plate it and serve at the hatch.',
      theme: { sky: ['#40356f', '#7c5a94'], floor: ['#d9a877', '#cf9b6a'], top: '#ffe3b3', side: '#b97a4f', voidKind: 'leaves' },
      map: ['##l#l##t#t###',
            '#...........C',
            '#...........C',
            'D...1###2...P',
            'D...........P',
            '#...........R',
            'C...........#',
            '##T##C#D#####']
    },
    {
      id: 'pumpkin', name: 'Pumpkin Porch', time: 180, gap: 20, patience: 100, stars: [70, 150, 250],
      menu: ['pumpkinSoup', 'mushroomSoup'], weights: [1, 1],
      tip: 'Soup needs three chopped pieces in one pot. Do not let it burn. Wash the plates!',
      theme: { sky: ['#2f2a5e', '#a1566a'], floor: ['#c98f7d', '#bf8270'], top: '#ffd9a8', side: '#9b5a5f', voidKind: 'leaves' },
      map: ['##p#p###m#m##',
            'C...........C',
            'C.....#.....C',
            '#..1..#..2..#',
            'D.....#.....S',
            'D.....#.....S',
            'D...........#',
            '##WR#PP#E##T#']
    },
    {
      id: 'pond', name: 'Lily Pond', time: 180, gap: 20, patience: 100, stars: [80, 180, 300],
      menu: ['riceBall', 'fishBall'], weights: [3, 2],
      tip: 'Hold Use to aim, let go to throw. Ride the lily pad, or just throw it all across.',
      theme: { sky: ['#1f3b63', '#2f6f7e'], floor: ['#9ccf9b', '#8fc48f'], top: '#fff0c7', side: '#5f8f77', voidKind: 'water' },
      platforms: [{ x: 6, y: 3.6, w: 1.6, h: 1.6, dx: 1.4, dy: 0, period: 7, phase: 0 }],
      map: ['#r#r##   ##SS##',
            'n.....   .....F',
            'n.....   .....F',
            '#..1..   ..2..#',
            '#.....   .....P',
            'C.....   .....P',
            'C.....   .....R',
            '#f#f#T   EDDTW#']
    },
    {
      id: 'attic', name: 'Toybox Attic', time: 180, gap: 20, patience: 105, stars: [70, 160, 260],
      menu: ['mushTaco', 'fishTaco'], weights: [1, 1],
      tip: 'The attic is split. Send food along the belt to the other side.',
      theme: { sky: ['#4b2f63', '#8a4f7d'], floor: ['#a9b6e6', '#9dabdf'], top: '#ffe9d1', side: '#7a6bb5', voidKind: 'night' },
      map: ['#o#l###X##F#F##',
            'C......X......#',
            'C..1...X...2..P',
            '#......X......P',
            '#.>>>>>>>>>>#.R',
            '#......X......#',
            'C......X......W',
            '#f#m#T#X#E#DDT#']
    },
    {
      id: 'clouds', name: 'Cloud Bakery', time: 200, gap: 21, patience: 110, stars: [100, 230, 380],
      menu: ['pancake', 'berryPancake'], weights: [1, 1],
      tip: 'Three islands, drifting clouds. Watch your step: the way down is long and fluffy.',
      theme: { sky: ['#5c6fc4', '#f2a7b8'], floor: ['#fff4fb', '#f1e4f6'], top: '#ffd3df', side: '#b58ac9', voidKind: 'sky' },
      platforms: [
        { x: 6, y: 1.6, w: 1.6, h: 1.6, dx: 1.4, dy: 0, period: 7, phase: 0 },
        { x: 3.6, y: 5, w: 1.8, h: 1.3, dx: 0, dy: 0.7, period: 6, phase: 0 },
        { x: 9.6, y: 5, w: 1.8, h: 1.3, dx: 0, dy: 0.7, period: 6, phase: 0.5 }],
      map: ['#b#b##   ##F#F#',
            's.....   .....#',
            's..1..   ..2..F',
            'C.....   .....#',
            '#CT...   ...TE#',
            '               ',
            '               ',
            '  #.........#  ',
            '  #DTDPP#WR##  ']
    },
    {
      id: 'hollow', name: 'Mushroom Hollow', time: 200, gap: 20, patience: 110, stars: [80, 190, 310],
      menu: ['stew', 'pumpkinSoup', 'gardenSalad'], weights: [2, 1, 2],
      tip: 'Step in a glowing ring to pop out of the other one, or hand things over the middle.',
      theme: { sky: ['#1f2b4d', '#4f3f86'], floor: ['#8fa8a0', '#839d96'], top: '#f3d9ff', side: '#6a5a9c', voidKind: 'night' },
      map: ['#p#m#m#X#l#t###',
            'C......X......C',
            'C..@...#..@...C',
            '#......#......#',
            '#..1...#...2..P',
            'S......#......P',
            'S......X......R',
            '##E#T##X#DDTW##']
    },
    {
      id: 'rink', name: 'Frosted Rink', time: 200, gap: 20, patience: 110, stars: [90, 210, 340],
      menu: ['riceBall', 'fishBall', 'mushTaco'], weights: [2, 1, 2],
      tip: 'Slippery! Steer early, and mind the hole in the middle.',
      theme: { sky: ['#2b4a7f', '#8fb7dd'], floor: ['#d8f1ff', '#c9e7fa'], top: '#ffffff', side: '#7ba3d0', voidKind: 'water' },
      map: ['##r#n#m##SS#F##',
            'C~~~~~~~~~~~~~F',
            'C~~~~~   ~~~~~#',
            '#~~1~~   ~~2~~P',
            'o~~~~~   ~~~~~P',
            'D~~~~~   ~~~~~R',
            'D~~~~~~~~~~~~~#',
            '#D#f##T##E##W##']
    },
    {
      id: 'comet', name: 'Comet Rooftop', time: 240, gap: 22, patience: 125, stars: [90, 210, 350],
      menu: ['pumpkinSoup', 'fishTaco', 'berryPancake'], weights: [1, 1, 1],
      tip: 'The big one! Two belts, two comets, every trick you know.',
      theme: { sky: ['#191536', '#5a3b86'], floor: ['#8d86c9', '#827bbf'], top: '#ffe08f', side: '#5b4a94', voidKind: 'night' },
      platforms: [
        { x: 7, y: 2, w: 1.6, h: 1.6, dx: 1.4, dy: 0, period: 7, phase: 0 },
        { x: 7, y: 6.2, w: 1.6, h: 1.6, dx: 1.4, dy: 0, period: 7, phase: 0.5 }],
      map: ['#p#f#o#   #b#s#l#',
            'C.....#   #.....C',
            'C......   ......C',
            '#..1...   ...2..#',
            '#.....>>>>#.....#',
            'S.....#<<<<.....F',
            'S......   ......F',
            '#......   ......#',
            '#TEDD#W   RPP#TE#']
    }
  ];

  root.MSC = root.MSC || {};
  root.MSC.Data = { INGREDIENTS, POT_RECIPES, PAN_TIME, RECIPES, CRATES, LEVELS };
})(typeof window !== 'undefined' ? window : globalThis);
