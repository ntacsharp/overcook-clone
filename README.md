# Bakery Rush

A cute co-op cooking game for two on one couch, or up to four over the internet. Eleven little snack spirits sneak into
odd kitchens at night and bake for whoever is hungry. An original game: its own
characters, kitchens, art and music.

## Play
Double-click `index.html` (Chrome or Edge work best). No install, no internet.
Press F11 for full screen. Playing online needs the game on a web address, and playing in the same network a small server; see below.

| | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move | W A S D | Arrow keys | Stick or D-pad |
| Grab / put down / serve | F | K or Num 1 | A |
| Use: chop, roll, wash, spray, throw | G | L or Num 2 | X |
| Dash | H | ; or Num 3 | B |
| Heart | T | O or Num 0 | Y |

- The first time a dish is on the menu, one drawn page shows how to make it, step by step with arrows. Grab or Use turns
  the page. Pause and choose Recipes to read it again.
- Every region has its own music, and it gets faster and wilder in the last minute.
- Pick a kitchen on a board-game map: both players drive the snack bus with their move
  keys, and it goes the way you push. Dash works too, and holding Heart shows the whole
  map. The map is an island: nine lands of different sizes, joined by roads that fork,
  cross two bridges. Each land has the ground, plants, weather and animals
  of its kitchen. Trees, pumpkins, flowers and other small things do not stop the bus:
  they turn see-through while you drive through them. Only big things block the way.
  Ponds and the sea are open too: on water the tires turn into swimming rings by themselves.
  Every kitchen has its own big pie to park on, three in each land, with a cake stall beside it. A closed kitchen is raw
  dough with its stall shut, an open one is baked and glows, and a finished one is iced, with a candle on the cake for each star.
  Stop on a glowing pie and press Grab or Use. Tab (Select on a gamepad) shows all kitchens as cards
  instead, Esc (Start) goes back. "Unlock all levels" (on the map and under the cards) opens every kitchen; press it again to undo that. Kitchens you played meanwhile stay open and keep their stars.
- Esc pauses. Keys can be changed under Controls.
- One gamepad goes to Player 2, two go to both. Swap them under Controls.
- Throw: with food in hand, hold Use. The longer you hold, the farther it goes; let go to throw.
- If keys get ignored when you both press a lot, open Controls and use the key
  tester. Many keyboards cannot send that many keys at once; a gamepad fixes it.
- Num keys need Num Lock on.
- Cozy mode (on the chef screen) gives more time and removes penalties.

## Play online
Press Play online, pick a name and a chef, and send the link to up to three friends. They open it, and everybody waits in the
lobby until you go on. Everyone can change chef there; Room and link on the map brings the whole room back to it. Each person has one chef on their own computer and may use either set of keys or a gamepad.
- The room plays with the stars and open kitchens of whoever made it. Only their game is saved.
- Everyone pushes the bus; only the room's maker starts a kitchen, pauses it or goes on after it.
- With three or four chefs orders come faster and the star goals are higher.
- If someone drops out, the others go on. The same link brings them back to their chef. Someone new joins at the next kitchen.
- The room lives in its maker's browser tab. Keep that tab in sight: while it is hidden everyone waits, and closing or
  reloading it closes the room.
- Players in a room connect directly, so they can see each other's IP address.

## Play in the same network
For computers on the same Wi-Fi or cable, without the internet. One of them needs [Node.js](https://nodejs.org) 18 or newer, the others only a browser:

```sh
node lan.js
```

It prints an address such as `http://192.168.1.20:8765`. Everyone opens it, the one who started it too. One presses **Same network**
and makes a room; the others press the same button and type its five-letter code, or open the link. The rest is as online, except
that all messages go through that computer, and players do not see each other's address.
- If the page does not open for the others, let Node.js through the firewall of that computer (Windows asks the first time: allow
  private networks). Guest Wi-Fi often keeps its devices apart.
- With several network cards it may pick the wrong one: `node lan.js 192.168.1.20` takes that address, `node lan.js 192.168.1.20 8766` another port, too.
- Everyone in the network can open the page, but a room needs its code. The traffic is not encrypted.
- If the connection of the room's maker breaks, the room comes back under the same code; friends press Try again.

## Put it on the internet for free
The game is only files, so any static host will do, and the host needs no graphics card: each player's own computer draws.
With GitHub Pages: push the game to a public repository, open Settings > Pages, choose "Deploy from a branch", then the
branch and the folder `/ (root)`. After a minute or two the game is at `https://<name>.github.io/<repository>/`.
To try it on one computer first: `python -m http.server 8765`, then open `http://localhost:8765` in two windows.

Browsers find each other through the free public service of [PeerJS](https://peerjs.com). Some office, school and mobile
networks block direct connections; the game then says "No way through". A relay (a TURN server) solves that: put its address
in `ICE` in `src/net.js`.

## Chefs
Flan, Pip, Mochi, Nimbus, Bao, Cinna, Ginger, Dottie, Toasty, Minty and Miette, the baguette cat. Pick one on the chef
screen and they show their own move, from a bunny backflip to a toaster jump. Click them again to see
it once more. The chefs differ in looks only: all cook, run and throw alike.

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
brioche bird, a croissant crab, a cream puff hen, a layer-cake whale, a pizza mouse, a nacho dragon and more. None of it touches the rules or gets
in the way of the counters. Medium and Low draw less grass and weather.

On a laptop with two graphics cards the browser may pick the weak one. In Windows
open Settings > System > Display > Graphics, add your browser, set it to High
performance, and restart the browser.

## Baking
1. Mix in a bowl on a mixer. Flour + milk is bread dough, flour + butter is pastry. Add an egg
   to them for cake batter and choux paste.
2. Roll it on a board (Use) for a pizza base or a tart shell, or leave it for a baguette or a croissant.
3. Bake it in an oven, and take it out before it burns.
4. Put it on a plate with the rest: chopped fruit, tomato or chocolate, cream, cheese.
5. Set the plate on the serving belt (white, with a star gate), which carries it out of the kitchen.

The cards along the top show all this in pictures: things in one blue box share a bowl.

## Kitchens
Treehouse Nook, Pumpkin Porch, Lily Pond, Toybox Attic, Cloud Bakery, Mushroom
Hollow, Frosted Rink, Comet Rooftop, Lava Cake Crater: nine stages with three kitchens each, 27 in all.
In the Crater lava flies in now and then: a red ring closes on a counter, and soon after it burns. Keep the extinguisher near.
Finishing a kitchen opens the next one of its stage; the first one also opens the next stage.

## Change it
Kitchens, recipes, times and star goals are in `src/data.js`; maps are drawn as
text, with a legend above them. After a change run `npm test`: it checks that
every kitchen can be reached and that a bot can cook every dish in it.
`node tests/balance.js` prints what one lone bot scores, to help set star goals.
