# Network players - design

Status: approved on 2026-12-31.

## Why
Play with friends over the internet, not only on one PC. One person makes a room and shares a link; up to three
friends open it and join. The room plays on its creator's progress. Hosting must be free.

## Goals
- A room of 1 to 4 people, one chef per computer, joined by a link. No accounts, no install.
- The creator's stars, best scores and open kitchens are the room's. Results are saved for the creator only.
- Works as plain files on GitHub Pages. No server of our own.
- Local play for two on one PC, and double-clicking `index.html` with no internet, stay exactly as they are.

## Not now
Public matchmaking, chat, two people on one computer inside a room, touch controls, moving a room to another host,
joining a round halfway as a new player, protection against a cheating host. Turning GitHub Pages on is a later step.

## It would be a failure if
- your own chef feels late when you press a key on a normal connection;
- a friend's visit changes their own saved game, or a drop-out spoils the round for the others;
- local play gets worse.

## Approaches
| | How | Trade-off |
|---|---|---|
| **A. The creator's browser runs the game (picked)** | Browsers connect to each other over WebRTC. PeerJS introduces them. | Free, only static files. The room lives as long as the creator's tab. Depends on a free public service. |
| B. A relay on Cloudflare's free plan | Same game code, but messages pass through a small Worker. | Works on nearly every network. A second thing to deploy, with a daily free limit. |
| C. Every browser runs the same game and only keys are sent | Lockstep. | Least data, but browsers may round sums differently, so games drift apart. Everyone waits for the slowest. |

A was approved in conversation on 2026-12-31. All connection code sits behind one small interface (`send`, `onMessage`,
`onClose`), so B can replace PeerJS later without touching the game.

**No GPU on the host.** GitHub Pages only hands out files. Each player's own computer draws the game, with its own
Graphics setting.

## What players see
1. **Title:** a new `Play online` button beside `Play`.
2. **Creator:** enters a name, picks a chef, gets the lobby: the link with `Copy`, four seats, Cozy mode, `To the kitchens`.
3. **Friend:** opens the link, enters a name, picks a chef, sits down in the lobby. Everyone uses the Player 1 keys or
   a gamepad. Both key sets and any gamepad drive your one chef.
4. **Map:** everyone pushes the one bus. The creator's stars and open kitchens show. Only the creator's Grab or Use
   starts a kitchen. The lobby link stays reachable from here. If the creator's computer shows no 3D, everyone gets the
   level list instead. A friend whose own computer shows no 3D sees that list with the kitchen the bus is nearest to marked.
5. **Kitchen:** two to four chefs, each with a scarf colour and a name over the head. The countdown waits until every
   friend's computer is ready to draw, 20 seconds at most.
6. **Results:** everyone sees them. Only the creator can press `Again` or go back to the map.

```
  Your room                         Link: https://.../#room=k7f2m9qxwa  [Copy]
  [ Anh  Flan ]  [ Linh  Mochi ]  [ waiting... ]  [ waiting... ]
  [Cozy mode]                       [Leave]   [To the kitchens]
```

## Rules
- **Starting spots.** Chefs 1 and 2 start where the map says. Chef 3 starts on the nearest free floor tile on chef 1's
  side, chef 4 on chef 2's. This is a rule in the code, not 27 map edits: in every kitchen both sides have equal floor
  (at least 18 tiles each). A test checks every kitchen.
- **The creator is always chef 1.** Friends fill chefs 2 to 4, packed without gaps when a round starts.
- **One person in a room** runs chefs 1 and 2 and swaps with Heart, like today's One person mode.
- **More chefs, more orders.** With 3 chefs orders come 1.2 times as fast and star goals are 1.2 times as high; with 4,
  1.4 times. Two chefs: unchanged. If someone drops out, order pace
  and star goals ease to the number still there and do not rise again that round. These are starting guesses, kept in
  `src/data.js`, to adjust after real play.
- **Best scores** share one record per kitchen, whatever the number of chefs.
- **Pausing.** The creator's Esc, or the creator hiding or minimising the tab, pauses everyone, and friends see why. Just
  clicking another window, such as a voice chat, does not pause a room (local play still does). A friend's Esc opens a
  menu only for them; their chef stands still.
- **Dropping out.** After 10 seconds without any sign of life a friend counts as gone. What they held goes back safely
  (`lose`), their chef leaves the kitchen, the round goes on. A token kept in the browser gives the same seat back, even
  mid-round. Two cases need care:
  - Only the creator is left: they swap between chefs 1 and 2 with Heart.
  - Toybox Attic, the one stage with sealed halves: if chefs 2 and 4 are both gone, chef 3 moves to the other half.
- **Someone new mid-round** waits, watching, and cooks from the next round.
- **The creator leaves or reloads:** the room ends and friends get a clear message.
- **Opened as a file** (no web address, so no link to share): `Play online` explains that it needs the hosted game.
- **Full room, dead link, or another version of the game:** a plain message with a way back to the title.

## How it works
- **The creator's game is the only real one.** It steps the rules at 60 per second as today. Friends send their buttons;
  the creator applies them.
- **State** goes out about 20 times a second, whole, in short form, holding only what is drawn. A rough first measure is
  1 to 3 KB each, so about 0.5 Mbit/s per friend at most. On a slow line old states are skipped, never events: sounds and
  sparkles travel as the game's existing events, each exactly once.
- **Friends draw a copy.** Items, food in flight and food on the floor carry numbers, so each stays the same object from
  one update to the next; the drawing code relies on that. Others' movement is smoothed between updates.
- **Your own chef moves at once.** A friend's buttons are numbered per step. The creator applies them in order and says
  which was the last. The friend takes the creator's state and replays the newer buttons on top, for walking, dashing,
  aiming, ice, portals, moving platforms and bumping into counters. This keeps the chef facing the tile it will really
  grab. If buttons pile up the creator catches up a little per step; if they are late it repeats the last direction
  only briefly. Grabbing, chopping, throwing, falling and bumping into other chefs wait for the creator.
- **The bus** is shared the same way: the creator drives it, friends see position and events.
- **Buttons are not lost.** A tap shorter than one message still counts.

- **Signs of life** go both ways once a second on a timer, not with the drawing, because browsers stop drawing hidden
  tabs. If the creator's computer slept, everyone's 10 seconds start again.
- **Meeting service lost:** people already in the room keep playing; the creator's browser reconnects to it so that
  others can still join.
- **Whose progress:** screens read a session (local, creator or friend) instead of the saved game directly, so a friend's
  browser never writes the creator's stars over its own.

## Safety
- Room codes are random (10 characters or more) and sit after `#`, which is not sent to GitHub.
- Everything a friend sends is checked: sizes, types, ranges, chef names, message rate. Names are at most 12 characters and are
  written as text, never as HTML.
- Direct connections let players in a room see each other's IP address. The online screen says so in a line.

## New and changed parts
- `src/vendor/peerjs.min.js`: PeerJS 1.5.5, MIT licence, from `https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js`,
  stored in the repo and loaded only when someone goes online. **Approving this design approves that download.**
- `src/net.js`: the connection and room. `src/sync.js`: game state to message and back; no DOM, so Node can test it.
- `src/online.js`: the online screens. `src/game.js`: 2 to 4 chefs. `src/render.js`, `src/world.js`: four scarf colours
  and names, where two chefs are assumed today. `src/route.js`: four seats on the bus. `src/main.js`: local, creator or friend. README and `docs/DESIGN.md` get updated.

PeerJS introduces the browsers through its free public service, and its defaults include shared relays for networks that
block direct connections. Neither is guaranteed. If they prove unreliable, move to approach B.
Checked on 2026-12-31 with two browsers on one computer: the direct way worked, the shared relay did not connect within 12
seconds. So expect networks that block direct connections to fail until a relay of our own is set in `ICE` in `src/net.js`.

## Order of work
1. A small throwaway page that only connects two browsers through PeerJS. Its real test is two different networks, which
   needs it online for a moment and a friend; nothing is published without a separate yes.
2. Two to four chefs in the rules and the drawing. 3. State there and back, with replayed movement. 4. Rooms.
5. Lobby and screens. 6. Tests in real browsers, README and `docs/DESIGN.md`.

## Proof that it works
- All existing tests still pass, and the local game looks and plays the same.
- Node: every kitchen with 3 and 4 chefs; state survives the trip there and back in every kitchen after random button
  mashing; replayed movement matches the creator's under delay; a bot cooks through a pretend slow connection; bad
  messages are refused; drop out and rejoin.
- Real browsers: four at once, each with its own browser profile, through a round, a drop-out, a rejoin and a tab hidden
  for 6 minutes, with screenshots.

## My calls, to check
Chef 3 and 4 starting by rule; 1.2 and 1.4 times orders and goals; shared best scores; only the creator starts
kitchens; goals ease after a drop-out; clicking another window does not pause a room; newcomers wait for the next round; two friends may pick the same chef.
