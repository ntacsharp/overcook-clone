# Bakery Rush - design

An original co-op cooking game for two people on one PC, or up to four over the internet. It uses the
mechanics of the co-op cooking genre (orders, chop, cook, plate, wash, dash,
throw, fire). Name, characters, world, levels, art and music are its own.

## Premise
When the town falls asleep, eleven little snack spirits sneak into odd kitchens
and cook for the creatures of the night. Twilight palette: plum, butter yellow,
coral, mint. Thick soft outlines, blushing faces, squash and stretch.

Spirits: **Flan** (wobbly custard), **Pip** (a seed with a sprout),
**Mochi** (long-eared puff), **Nimbus** (tiny cloud).

## How it is made
- Plain JavaScript and canvas 2D, zero dependencies. Zero network, except in an online room (PeerJS, kept in `src/vendor`, loaded only then).
  Double-click `index.html` and play. Classic scripts, since ES modules do not
  load from `file://`.
- `src/data.js` ingredients, recipes, levels
- `src/game.js` pure simulation: `new Game(level, opts)`, `step(dt, inputs)`,
  emits events; no DOM, so Node can test it
- `src/art.js`, `src/render.js` drawing; `src/audio.js` synthesised sound; `src/music.js` the songs, notes only
- `src/drive.js` the map and the bus as plain numbers (also testable in Node);
  `src/route.js` what they look like
- `src/input.js` keyboard and gamepads; `src/main.js` screens and loop

Approaches considered: Three.js (prettier depth, but needs a download and a
build step), Godot/Unity (needs an engine install). Canvas 2D won because it
runs by double-click and gives full control over cute faces.

## Rules
- Buttons: Grab, Use (chop / roll / wash / spray / hold-and-release to throw), Dash,
  Heart (emote; two hearts close together make a big one).
- Chop and wash carry on until finished or the chef walks away.
- Baking: a bowl on a mixer takes the things of one mix (`MIXES`), a mix may grow into a bigger one,
  and it never burns. The dough is baked as it is or rolled on a board first (`BAKES`); an oven tray
  takes one piece. Trays: done -> warning -> burnt and on fire, after `BURN_TIME` (9 s; `burn` makes it
  longer on the first levels, Cozy mode doubles it). From 40% of that time the bake darkens in steps (`charred`) and smokes. Fire spreads to neighbouring counters and
  is put out with the extinguisher. Burnt food and wrong mixes go in the bin.
- Plates only accept a part that still leads to a dish on this level's menu.
- Plates are limited; served plates return dirty where the level has a sink.
- Only loose ingredients can be thrown. Flying food is caught by empty hands,
  or lands on counters, bowls, trays and plates; over a void it is lost.
- A throw starts at 1.2 tiles and grows to 7 while Use is held (`THROW_NEAR`, `THROW_FAR`, `THROW_GROW`).
- Belts move `BELT_SPEED` tiles a second; both looks read it from `Rules`. They are one plain white surface with pale arrows riding on it.
- The serving belt takes a plate anywhere along it. It must be on an outer edge of the map: each
  tile runs straight out, `BELT_OUT` tiles past the edge, and the dish rides out through the gate
  (`game.leaving`, only for show). `game.reach` is the kitchen with its belt; both cameras fit that.
- Falling into a void: chef returns after 3 s; plates, bowls, trays and extinguisher
  are never lost, they go back to a safe place.
- Orders: up to 5, each with a timer. Score = base + tip for speed, times a
  combo (up to x4) for serving in order. Expired order: -10 and combo lost.
- 1 to 3 stars per level, saved in localStorage.
- Cozy mode: longer orders, slower burning, more time.
- Solo mode: one person swaps between both chefs.

## Recipe pages
- `src/guide.js` draws one page for each dish. `steps` derives them from `MIXES`, `BAKES` and the recipe, so a new dish needs no
  drawing of its own; `layout` is pure numbers (tested). It is a treasure map:
  a winding trail of dashes with arrowheads, and an X at the serving belt. `draw` uses the flat drawings in both looks, then `age` goes over
  every pixel once: trembling lines, uneven washes of colour, brown ink, old paper. Handwriting is whatever font the system has (`HAND`).
  There is room for one chopped topping (from the left) and one loose one (from the right).
- `teach` in `src/main.js` shows the pages of dishes that are not in `save.known`, before the count. Saves from before this know the
  dishes of every kitchen already finished. Online each friend reads their own new pages: a friend reports ready only after the last one,
  and the round waits for that as long as for a slow computer (`WAIT`).

## Music
- Each region has its own tune, mood, instruments and drums (`SONGS` in `src/music.js`), written as short strings: one word a bar.
- On the map the tune of the land under the bus plays, slowly and without drums. It changes at the end of a bar, and only well inside
  a region. The kitchen plays the full version, the results the slow one again.
- `rush` makes it hurry during the last minute: steadily faster (up to 1.46 times), and at 60, 30 and 10 seconds more joins in: a ticking
  clock, a running bass in a higher key, then a gallop with the tune doubled.

## Online rooms
- The creator's browser runs the only real game. `Packer` (`src/sync.js`) sends the whole drawn state 20 times a second,
  with the events since the last one. A friend's `Mirror` keeps a `Game` that never steps itself: it is overwritten in
  place, and the same number stays the same object, since the drawing remembers things by object.
- A friend's buttons go out as numbered rows, one for each step. The creator's `Queue` plays them in order and sends back the
  last number used; `Mirror` replays the newer ones on top with `stepPlayer(..., dry)`, so the own chef moves at once.
  Anything new that moves a chef must work in a dry step too, and its numbers must be in the state.
- New things to draw in a kitchen need a place in `Packer.state` and `Mirror.apply`; `tests/sync.test.js` compares both.
- `Room` and `Visit` (`src/net.js`) speak over a line of any kind; PeerJS is only at the bottom of that file. Change a
  message, and raise `VERSION`.
- Never trust a friend's message: `cleanInputs`, `cleanName`, known chefs only, a limit on size and number.
- `book()` in `src/main.js` is whose stars count: a friend sees the creator's, and never saves them.
- Chefs 3 and 4 start by rule (`spotBeside`); `RUSH` in `src/data.js` sets their order pace and star goals.
- Checked on 2026-12-31: direct connections through PeerJS's public service work; its shared relay did not connect.

## Levels
Nine stages (`STAGES`) of three levels. A stage is one place on the map with one land, light and
floor; its levels share an outer size, because the land around is fitted to it. `level.stage` names
the place, `level.id` is the stage and a number.
1. Treehouse Nook - baguettes with tomato or cheese, no washing up
2. Pumpkin Porch - pizza, then apple tart; rolling, sink
3. Lily Pond - two banks, one lily pad, two pads, a narrow bridge; croissants, strawberry tart
4. Toybox Attic - sealed halves joined by one belt, then two; tarts
5. Cloud Bakery - three islands, moving clouds, faster ones at the end; cakes
6. Mushroom Hollow - portals and a hand-over counter; cream puffs and eclairs
7. Frosted Rink - slippery floor, one hole, two, a wide one; a mix of all the doughs
8. Comet Rooftop - platforms plus two opposite belts; everything
9. Lava Cake Crater - lava for a floor; `lava: {first, every}` in a level sends an `ember` at a random counter or board.
   A ring warns for `EMBER_FLY` seconds, then it burns. Never two at once, never while something burns, never at the extinguisher.

## Chefs
`Art.CHEFS` lists them; `SKIN`, `BODY` and `HAT` in `src/models.js` hold their 3D look, `BUILD` in `src/art.js` the
bodies for the flat look. `Art.move(id, seconds)` gives the pose of a chef's own move (`MOVES`, 1.9 s): shift, turn, roll,
pitch and stretch, for both looks. It must begin and end at rest. `SPARKS` in `src/world.js` is what flies off. The move
plays when a chef is picked, and in turn on the title screen; it is for show.
All wear the same hat (`toque`): plain white, a short band and a puff of round lobes. The player's colour is on the scarf.
Miette, the baguette cat, is a tall loaf with a small face and cuts that follow the body (`cut`). The paint is of the kind
`toasted`: the shaders darken what looks to the front (`TOAST`). Whatever is carried sits at the chef's own `HOLD`, above the head, and presses the hat flat.
A served dish makes both chefs with empty hands jump and turn (`Art.hooray`). After a round with at least one star they repeat their
own moves under confetti (`Art.dance`), and the bus hops as it is back on the map (`party` in `src/main.js`).
A round always leads back to the bus at that kitchen's stop, or to the level list in the flat look.

## Telling things apart
- Flour, milk and cream carry their name (`word:` in `src/models.js` has only the letters used so far). Every crate shows one big piece of what is in it.
  A chef at a crate sees its name above it (`nameOf`).
- The oven is a red cooker whose window slopes to the camera and has no glass, so the tray stays in view.
- Blue means dishes: the sink (steel basin, tall tap, sponge, soap, rack for clean plates; dry when empty, water and foam only while dirty plates are in it) and the plate return, a hollow in the shape of a plate. The bin is the only black hole, and an open box as wide as its tile.
  Plates have a broad blue rim (grey-blue when dirty), so they show on every counter.
- What a chef faces gets four slim corners (`corners`), which go up to the roof of an oven.

## Proof
Node tests for each rule, reachability of every level, and a bot that cooks
every dish on every level. Then a browser playthrough with screenshots.

## Changes after critique
- Every sealed area with an oven has its own bin and extinguisher. Binning a
  plate, bowl or tray empties it and keeps the container.
- Fire never destroys anything; an extinguisher can be taken from a fire.
- Facing open floor, Grab puts the held item on the floor. Floor items never
  block movement.
- Returned plates use a reserved tile. A lost bowl, tray or extinguisher goes to
  its home tile, else the nearest free counter, else it waits until one frees.
- Holding loose food: Use always throws. Empty hands: Use always works.
- P2 has two bindings at once: K L ; O and Numpad 1 2 3 0. All keys use
  `event.code`, can be rebound, and are released on window blur. A key tester
  shows which keys arrive together.
- Finishing a level unlocks the next one of its stage, and the first one unlocks the next stage,
  whatever the stars. Saves from when a stage was one level keep their stages open.
- Cozy mode has no penalty for expired orders: no points or combo lost. Rounds start with 2 orders.
- Tests include seeded random input followed by the bot serving every dish.

## 3D version
The rules (`game.js`) know nothing about drawing.

- Own WebGL2 renderer, still zero dependencies and no build, so double-click
  keeps working. Three.js was considered: it would need a download and a
  bundled copy, and per-object motion blur would still be custom.
- `src/models.js` geometry and models, no GL, testable in Node.
  `src/critters.js` the animals. `src/town.js` the food houses of the rooftops. `src/scenery.js` the world round each kitchen, no GL either.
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
- Nothing is see-through, except water and the things the bus drives through on the map:
  particles shrink instead of fading. No sorting.
- Camera: High sweeps in while the countdown runs. Medium and Low show a still
  opening shot, then cut. Both then hold a view of the whole kitchen.
- Order cards, level pictures and chef previews are rendered by the same engine.
- Quality High / Medium / Low / Flat (the old 2D drawing). `Pace` watches the frame
  time on Automatic: it drops a level first, and only then sharpness, once, to 86 %.
  A step that did not help is undone. No WebGL2 or float targets, a drawing error, or a
  lost context -> Flat, and the round goes on.
- Shaders must stay small per program: one big texture shader made the Windows
  shader compiler fail and took the graphics context with it.
- Speed on Intel UHD, Medium, 1920 x 950, by the card's own timer: kitchens 6 to
  13 ms a frame, each land of the map 10 to 13 ms, all of the map in view 15 to 17 ms.

### The map (choosing a kitchen)
- A tilted board on a table, always seen from the front at about 50 degrees. The camera only
  slides with the bus and stops at the edges, so directions never turn. Holding Heart, and
  the first visit, show the whole board. With camera moves off, that first view is skipped.
- An island in a wooden tray of sea. `LANDS` in `src/drive.js` holds the layout: each land is a few
  circles, so sizes differ and lands press against each other; `coast()` joins the circles and adds
  bays (more than 0 is land), `region()` says whose land a point is.
- Roads are open runs through points (`PATHS`), kept in one list (`ROAD`) with `RUNS` telling where
  each begins and ends. Never step past the end of a run. Every level has its own
  stop on the road (`STOPS`, in the order of `LEVELS`; `n` is its land), three to a land, listed as `stops` in
  `LANDS`; short side roads lead to some. Each land has one landmark (`MARKS`). Where the shore is
  close or gone (`BRIDGE`), planks and posts are drawn and `ground()` stays 0.
- A land without room for its landmark or special things stops loading with an error that names it.
- A lane is `WIDE` (half its width) and slimmer than the bus; bridges keep `DECK`, so the bus fits on the planks.
- Each stop is a pie in the outline of its land (`PIE` in `src/route.js`) and a cake stall (`cx`, `cz`, chosen in
  `src/drive.js` where it hides nothing). `stop` and `stall` draw three states: raw and shut, baked and glowing, iced with a
  candle per star. The bus drives over both; the stall ducks.
- `save.all` opens every kitchen without touching stars, so it can be undone.
- Nine lands (`Drive.SITES`). A land has the name
  of its kitchen's `PLACES` entry, so both share ground, plants, weather and most animals. The bus
  also waits beside each kitchen (`Route.park`), on open ground or on a cloud, never in front.
- The bus goes where you push; both pushes are added up. Dash: 0.45 s, then a 1.1 s rest. Grab
  or Use at a stop starts it, after the button was let go once.
- Only big things block the bus: `SOLID` in `src/drive.js` is the houses, windmill, igloo and peaks (`HARD`), the
  middle of five landmarks (`CORE`) and the lighthouse. A landmark's other pieces (`MARK` in `src/route.js`) are things of their own. All other
  things are `SOFT`: the bus drives through, they rustle and turn see-through, and so does anything tall that
  hides the bus. `Route.build` returns `things`, each with the parts it owns. `World.fade` takes a thing
  out of the finished map (`Engine.hide`) and draws it again as a ghost: first its depth only, then
  its colour, so its own back never shows through. Its shadow stays, as the map's shadows are drawn once;
  nothing fades before they are done. Its reflection goes when it is half faded. Grass flattens under
  the bus in the vertex shader; flowers turn see-through like the rest.
- The whole tray is open to the bus, up to its wooden rim (`inside`). `dry` is the older, smaller area that
  things are placed in. `level(x, z)` says what carries the bus: planks, ground or water (`WATERS` are the ponds), and
  whether it is wet there. On water `Drive.float` goes to 1: tires fold away and four swimming rings blow up. It is
  slower there and glides. The height and tilt it is drawn with are eased in `World.drive`, since planks and water
  meet in a step. Foam and wake are in the `WATER` shader (`uWake`). Ducks dive when the bus comes.
- `Drive.step` never leaves the bus inside anything solid: tests drive it at random. Tests also check
  that no tree or house on the map hides the road or a stop. Trees and lamps keep away from the stops,
  so the bus can drive off freely.
- The ground's colours are painted once into a picture (`Route.tint`): land, border and which
  texture. How far the shore is goes into a second picture; the water reads its foam and depth from it. Each land has one sheet of weather that shrinks to nothing outside it.
- The camera moves, so nothing can be kept from frame to frame. All quality levels use the
  short shader (`ROAM`). It skips the back sides of things (2.8 of 16 ms), so every shape must
  face outwards; a test checks this. Grass blades are drawn from both sides.
- Order matters: standing things from near to far, then road, kerb, ground, weather, water and last the ghosts. What lies under
  something is then never shaded, which saved 1 to 2 ms.
- Measure real frames, not only graphics time: 13 ms of graphics work gives 60 a second at
  1920x990 on Intel UHD, 16 ms gave only 34. On a 144 Hz screen the steps are 6.9 ms, so frame
  times jump; compare versions by turns, in the same minutes.
- The map stays loaded beside the kitchen, so coming back is quick. If it fails, or on Flat,
  the card list opens instead.

### Water
- `WAVES` in `src/shaders.js` is the one place for its movement: a slow swell, two crossing sets of
  waves and a drift, used by the map and by kitchens. Foam runs up the shore and back.
- Mirrors: everything near water is drawn once more upside down (`Engine.mirror`) into a half-size
  picture, clipped at the water line, and the water reads it bent by its waves. Waters at
  different heights need a drawing each, so `sheets` lists each water with only what can be seen in it.
  The mirrored picture shows front sides reversed: cull FRONT there.
- Kitchens on Medium and Low keep the mirror of what stands still with the finished picture, and
  draw only moving animals into it each frame.
- Never read a shadow map in a vertex shader: Intel's driver restarts and the page loses its graphics.

### Light through leaves
- `GLOW` in `src/shaders.js`. The shadow map is asked again a little nearer to the light: lit there means
  the leaves are thin here, so light comes out on the shaded side, in a warmer, stronger colour of the
  leaf. Leaves (texture `foliage`) get the most; skin, petals and other things with `soft` a little.

### Pools on the map
- Never a plain disc: `bank0`-`bank2` are uneven lips of earth, `pool0`-`pool2` what stands in them (water or lava), with the same outline (`shore`); 3 and 4 are
  more ragged, for lava.
- Flying animals have no round shadow on the ground; it looked like a hole.

### Volcanoes
- Three shapes made from one profile (`HILL` in `src/scenery.js`): the mountain, the dark inside of its bowl, and the lava. The pool lies below the
  rim; `STREAMS` says where it spills over, and each stream lies in a bed cut into the slope.

### Animals
- All in `src/critters.js`. Each is also a baked good, and that must show at map size: crab = croissant (its
  claws too), hen = cream puff, whale = layer cake, bunny = fruit tart, duck = doughnut, penguin = chocolate cupcake in a paper cup, with a swirl of frosting on its head, snail = cinnamon
  roll, frog = melon bread, owl = chocolate chip muffin, mouse = pizza slice, jellyfish = berry pie, bird = brioche with
  cookie wings, moth = palmier, dragon = spicy nachos: a red chilli with jalapeno horns, tortilla chip wings and melted cheese (full grown, on four legs; neck and tail are curves of short sticks, `bend`; a single big one: it lives by the volcano on the map and on its own rock, `L.nest`, by a kitchen; `day` plays its whole day in a loop: walk, breathe fire, stretch, turn round, lie, sleep curled up, shake, yawn, fly with glides and a roll; it takes off when the bus comes at it). `bird` flies, `sparrow` is the same bird on the ground (`brioche` draws both). The baguette cat is a chef. The food is the body itself, in its own shape, not a pattern on an animal. No fruit or sweets alone.
- The whale does what whales do (`whaleNow`): spout, breach head over heels, roll, slap its tail, wave a fin, stand up to look round, sing, dive. The one that
  swims under the kitchen only does what needs no room above it.
- Oven colours are shared: `CRUMB`, `DOUGH`, `GOLD`, `BROWN`, `DARK`. Shapes from the oven stand together (`lid2` is choux,
  `frill` whipped cream, `caketop` icing that runs down, `lattice`, `crimp`, `palmier`, `fan` a tail of three feathers...).
- A wing is one closed outline (`slab`): round front edge, five feathers behind. Built from separate ridges it looked like an arm with a hand.
- Crabs walk sideways, on the sand of the map (`BEACHES` in `src/drive.js`) and by the pond.
- Skins are lumps of clay (`CLAY`) melted together (`Models.sculpt`), in the manner of the chefs: round, big
  head, shiny eyes, cheeks. Eyes and cheeks find their place on the skin by themselves (`on`), so a body can be
  changed freely. A renderer without skinning cannot bend a skin, so animals are jointed: body, neck, head, legs
  (`limb`), tail in links, wings in one piece.
- An animal once was one stiff piece on a circle at constant speed and looked like wax. Now `wander` turns, walks,
  stops and rests, all from the time alone; it returns a place and a pose. `WALK` lists strides and acts (preen, wash,
  peck, flap...). `foot` moves a standing foot back just as fast as the body goes forward, so it does not slip.
  Bunnies and frogs move only in the air. Tests check slipping, jumps between frames, patches, and that nothing is stiff.
- On the map they look at the bus and step aside, or hop over it when it comes straight at them. In kitchens each walker has a patch
  of its own (`home` in `src/scenery.js`), clear of the parked bus and of water.
- The light version of a skin has about a quarter of the triangles. Keep an animal below 4500, the whale below 6500 (tested).
  Eyes and cheeks are half balls (`dome`), spots on the ground have no underside (`coin`): there are hundreds.
- `sprinkle` is the same shape as `flake`; `flake` is weather, and weaker settings leave part of it out.

### Rooftops
- `src/town.js`: whole houses for the map (`HOUSE`: gingerbread, teapot, cupcake, and the doughnut bakery beside the star tower), the last level's
  `tower`, small soft things (`THING`: noodle cart, parasol, washing line), and `block`, a city block for kitchen 8 with one
  of the roofs in `ROOF`. Steam, washing and hopping sparrows move; fairy lights hang between the houses.
- Kitchen 8 has 80 blocks, so what repeats has a shape of its own: `icicles` (five drops of icing in one piece), `frame` and
  `glass` (a window), `attic` (below a pitched roof), `petals` (half a parasol), `bulb`, `cord`. Made of balls and boxes
  the same city had 2 million triangles; now it has 0.6 million. The limit is 650,000 (tested).
- A new house must not be taller than `PROPS` says (tested), or it hides the road.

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
- Land and leaves have soft, broad colour only (`surf` in `src/shaders.js`, layers moss, soil, snow, foliage) and skip the fine
  second normal map: fine grain there looked like sandpaper. Tree crowns are round lobes (`bush`), firs wavy skirts (`skirt`).
- Lava is paint of kind `lava`: a flow made in the shader, bright by itself. In kitchens it is drawn in `life`, because the
  still picture would freeze it. `splash`, `smoke` and `erupt` are shared with the map.
- Creatures are pure functions of time (`life`), so any moment can be drawn.
- The landscape has its own shadow map, drawn once per kitchen.
- What costs time is triangles, not pixels. So scenery is sorted into patches and
  skipped when out of view (`freezeWide`, `seen`), and uses lighter shapes: a mesh
  name ending in `~` is the light version. Medium and Low use light boxes in the
  kitchen too, and draw a share of the grass and weather.
