# Midnight Snack Club - design

An original couch co-op cooking game for two people on one PC. It uses the
mechanics of the co-op cooking genre (orders, chop, cook, plate, wash, dash,
throw, fire). Name, characters, world, levels, art and music are its own.

## Premise
When the town falls asleep, four little snack spirits sneak into odd kitchens
and cook for the creatures of the night. Twilight palette: plum, butter yellow,
coral, mint. Thick soft outlines, blushing faces, squash and stretch.

Spirits: **Flan** (wobbly custard), **Pip** (a seed with a sprout),
**Mochi** (long-eared puff), **Nimbus** (tiny cloud).

## How it is made
- Plain JavaScript and canvas 2D, zero dependencies, zero network.
  Double-click `index.html` and play. Classic scripts, since ES modules do not
  load from `file://`.
- `src/data.js` ingredients, recipes, levels
- `src/game.js` pure simulation: `new Game(level, opts)`, `step(dt, inputs)`,
  emits events; no DOM, so Node can test it
- `src/art.js`, `src/render.js` drawing; `src/audio.js` synthesised sound
- `src/drive.js` the map and the bus as plain numbers (also testable in Node);
  `src/route.js` what they look like
- `src/input.js` keyboard and gamepads; `src/main.js` screens and loop

Approaches considered: Three.js (prettier depth, but needs a download and a
build step), Godot/Unity (needs an engine install). Canvas 2D won because it
runs by double-click and gives full control over cute faces.

## Rules
- Buttons: Grab, Use (chop / wash / spray / hold-and-release to throw), Dash,
  Heart (emote; two hearts close together make a big one).
- Chop and wash carry on until finished or the chef walks away.
- Pots take a recipe's ingredients (3 for soup, 1 for rice); pans take 1.
  Done -> warning -> burnt -> fire. Fire spreads to neighbouring counters and
  is put out with the extinguisher. Burnt food goes in the bin.
- Plates only accept a part that still leads to a dish on this level's menu.
- Plates are limited; served plates return dirty where the level has a sink.
- Only loose ingredients can be thrown. Flying food is caught by empty hands,
  or lands on counters, pans, pots and plates; over a void it is lost.
- Falling into a void: chef returns after 3 s; plates, pots and extinguisher
  are never lost, they go back to a safe place.
- Orders: up to 5, each with a timer. Score = base + tip for speed, times a
  combo (up to x4) for serving in order. Expired order: -10 and combo lost.
- 1 to 3 stars per level, saved in localStorage.
- Cozy mode: longer orders, slower burning, more time.
- Solo mode: one person swaps between both chefs.

## Levels
1. Treehouse Nook - salads, no washing up
2. Pumpkin Porch - soups, sink, fire
3. Lily Pond - two banks, drifting lily pad, throwing; rice balls
4. Toybox Attic - sealed halves joined by a conveyor; tacos
5. Cloud Bakery - three islands, moving clouds; pancakes
6. Mushroom Hollow - portals and a hand-over counter; stew and salad
7. Frosted Rink - slippery floor around a hole; rice balls and tacos
8. Comet Rooftop - platforms plus two opposite belts; everything

## Proof
Node tests for each rule, reachability of every level, and a bot that cooks
every dish on every level. Then a browser playthrough with screenshots.

## Changes after critique
- Every sealed area with a stove has its own bin and extinguisher. Binning a
  plate, pot or pan empties it and keeps the container.
- Fire never destroys anything; an extinguisher can be taken from a fire.
- Facing open floor, Grab puts the held item on the floor. Floor items never
  block movement.
- Returned plates use a reserved tile. A lost pot, pan or extinguisher goes to
  its home tile, else the nearest free counter, else it waits until one frees.
- Holding loose food: Use always throws. Empty hands: Use always works.
- P2 has two bindings at once: K L ; O and Numpad 1 2 3 0. All keys use
  `event.code`, can be rebound, and are released on window blur. A key tester
  shows which keys arrive together.
- Finishing a level unlocks the next one, whatever the stars.
- Cozy mode has no penalty for expired orders: no points or combo lost. Rounds start with 2 orders.
- Tests include seeded random input followed by the bot serving every dish.

## 3D version
The rules (`game.js`) do not change. Only drawing does.

- Own WebGL2 renderer, still zero dependencies and no build, so double-click
  keeps working. Three.js was considered: it would need a download and a
  bundled copy, and per-object motion blur would still be custom.
- `src/models.js` geometry and models, no GL, testable in Node.
  `src/scenery.js` the world round each kitchen, no GL either.
  `src/shaders.js` GLSL. `src/engine.js` passes. `src/world.js` moods,
  scene, camera, particles, icons. The 2D canvas stays on top for order cards, bars and text.
- One instanced uber-material. Each part carries its current and previous
  matrix, which gives per-object motion vectors.
- Passes on High: sky table (Rayleigh + Mie, once per kitchen) -> shadow map ->
  depth/normal/velocity -> half-size AO + blur -> HDR forward (GGX, clearcoat
  lobe, triplanar PBR textures, PCSS-style soft shadows, point lights, aerial
  haze), 4x MSAA -> bloom -> ACES, grade, vignette. Motion blur and depth of field
  are behind one switch that is off by default: they made the picture tiring to look at.
- Medium and Low keep the camera still in a kitchen, so everything that never moves
  is drawn once, with all of the above, into a finished picture (`T.still`: colour,
  the share of it that is direct moonlight, depth). A frame is then: live shadow map ->
  picture + live shadows + water ripples -> moving things in final colours -> edge
  smoothing near moving things only. The kitchen's picture is prepared during the
  opening shot, so the cut to it does not stall.
- PBR textures (albedo, normal, roughness, occlusion) are generated on the GPU
  at start: wood, planks, ceramic, metal, cloth, stone, moss, ice, food skin,
  bark, soil, shingle, brick, snow, foliage, waves. One small program per layer.
- Nothing is see-through: particles shrink instead of fading. No sorting.
- Camera: High sweeps in while the countdown runs. Medium and Low show a still
  opening shot, then cut. Both then hold a view of the whole kitchen.
- Order cards, level pictures and chef previews are rendered by the same engine.
- Quality High / Medium / Low / Flat (the old 2D drawing). `Pace` watches the frame
  time on Automatic: it drops a level first, and only then sharpness, once, to 86 %.
  A step that did not help is undone. No WebGL2 or float targets, a drawing error, or a
  lost context -> Flat, and the round goes on.
- Shaders must stay small per program: one big texture shader made the Windows
  shader compiler fail and took the graphics context with it.
- Speed on Intel UHD, Medium, 1920 x 950, by the card's own timer: kitchens 11 to
  13 ms a frame, the map about 13 ms on every level.

### The map (choosing a kitchen)
- A tilted board on a table, always seen from the front at about 50 degrees. The camera only
  slides with the bus and stops at the edges, so directions never turn. Holding Heart, and
  the first visit, show the whole board. With camera moves off, that first view is skipped.
- One closed road with a stop per kitchen, in eight lands (`Drive.SITES`). A land has the name
  of its kitchen's `PLACES` entry, so both share ground, plants, weather and most animals. The bus
  also waits beside each kitchen (`Route.park`), on open ground or on a cloud, never in front.
- The bus goes where you push; both pushes are added up. Dash: 0.45 s, then a 1.1 s rest. Grab
  or Use at a stop starts it, after the button was let go once.
- `Drive.step` never leaves the bus inside anything: tests drive it at random. Tests also check
  that no tree or house on the map hides the road or a stop. The big treehouse by stop 1 covers
  a little of the road's edge.
- The ground's colours are painted once into a picture (`Route.tint`): land, border and which
  texture. Each land has one sheet of weather that shrinks to nothing outside it.
- The camera moves, so nothing can be kept from frame to frame. All quality levels use the
  short shader (`ROAM`). It skips the back sides of things (2.8 of 16 ms), so every shape must
  face outwards; a test checks this. Grass blades are drawn from both sides.
- Measure real frames, not only graphics time: 13 ms of graphics work gives 60 a second at
  1920x990 on Intel UHD, 16 ms gave only 34. The whole-board view is slower, about 47.
- The map stays loaded beside the kitchen, so coming back is quick. If it fails, or on Flat,
  the card list opens instead.

### Scenery
- Each kitchen has a place (`PLACES`): height function, ground texture, second
  ground colour, cliff colour, what settles on top, wind, weather, grass.
- Land is a warped grid, fine near the kitchen and coarse at the horizon, cut into
  patches. It must stay below the floor inside the kitchen, and things in front
  must stay low (`headroom`), so nothing hides the play area. Tests check both land
  and creatures.
- Scenery adds a second, finer normal map and bare rock on slopes. Snow or moss
  settles on whatever faces up.
- Grass and weather are instanced and moved in the vertex shader, so they cost the
  processor nothing. Weather wraps inside a box and is made small over the kitchen.
- Creatures are pure functions of time (`life`), so any moment can be drawn.
- The landscape has its own shadow map, drawn once per kitchen.
- What costs time is triangles, not pixels. So scenery is sorted into patches and
  skipped when out of view (`freezeWide`, `seen`), and uses lighter shapes: a mesh
  name ending in `~` is the light version. Medium and Low use light boxes in the
  kitchen too, and draw a share of the grass and weather.
