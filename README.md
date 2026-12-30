# Midnight Snack Club

A cute two-player couch co-op cooking game. Four little snack spirits sneak into
odd kitchens at night and cook for whoever is hungry. An original game: its own
characters, kitchens, art and music.

## Play
Double-click `index.html` (Chrome or Edge work best). No install, no internet.
Press F11 for full screen.

| | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move | W A S D | Arrow keys | Stick or D-pad |
| Grab / put down / serve | F | K or Num 1 | A |
| Use: chop, wash, spray, throw | G | L or Num 2 | X |
| Dash | H | ; or Num 3 | B |
| Heart | T | O or Num 0 | Y |

- Pick a kitchen on a board-game map: both players drive the snack bus with their move
  keys, and it goes the way you push. Dash works too, and holding Heart shows the whole
  map. The map is an island: eight lands of different sizes, joined by roads that fork,
  cross a bridge and end at a pier. Each land has the ground, plants, weather and animals
  of its kitchen. Trees, pumpkins, flowers and other small things do not stop the bus:
  they turn see-through while you drive through them. Only big things block the way.
  Ponds and the sea are open too: on water the tires turn into swimming rings by themselves.
  Stop in a glowing circle and press Grab or Use. Tab (Select on a gamepad) shows all kitchens as cards
  instead, Esc (Start) goes back.
- Esc pauses. Keys can be changed under Controls.
- One gamepad goes to Player 2, two go to both. Swap them under Controls.
- Throw: hold food, hold Use to aim, let go.
- If keys get ignored when you both press a lot, open Controls and use the key
  tester. Many keyboards cannot send that many keys at once; a gamepad fixes it.
- Num keys need Num Lock on.
- Cozy mode (on the chef screen) gives more time and removes penalties.

## Graphics
The game is drawn in 3D: soft shadows, ambient occlusion, clearcoat paint, sky
scattering, light shining through leaves, water that mirrors what stands by it,
bloom and ACES tone mapping. Automatic quality adapts to the computer.
The Graphics screen (title or pause) has High, Medium, Low and Flat (the first,
hand-drawn look). Motion blur and soft backgrounds are off; they can be switched on
there and show on High only. Camera moves have a switch too. The screen also says
which graphics card is in use.

Every kitchen sits in its own little world: hills, water, trees and grass that
sways in the wind, weather (rain, snow, falling leaves, petals, glowing spores)
and small animals going about their evening. Every animal is also something from a bakery: a
baguette cat, a croissant crab, a cream puff hen, a layer-cake whale, a pizza mouse and more. None of it touches the rules or gets
in the way of the counters. Medium and Low draw less grass and weather.

On a laptop with two graphics cards the browser may pick the weak one. In Windows
open Settings > System > Display > Graphics, add your browser, set it to High
performance, and restart the browser.

## Kitchens
Treehouse Nook, Pumpkin Porch, Lily Pond, Toybox Attic, Cloud Bakery, Mushroom
Hollow, Frosted Rink, Comet Rooftop. Finishing one opens the next.

## Change it
Kitchens, recipes, times and star goals are in `src/data.js`; maps are drawn as
text, with a legend above them. After a change run `npm test`: it checks that
every kitchen can be reached and that a bot can cook every dish in it.
`node tests/balance.js` prints what one lone bot scores, to help set star goals.
