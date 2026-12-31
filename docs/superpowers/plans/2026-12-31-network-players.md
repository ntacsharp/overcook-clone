# Network players - build plan

Design: `docs/superpowers/specs/2026-12-31-network-players-design.md`. Each step ends with `flow-verify`.

1. **Connection check.** Two Chrome instances through the real PeerJS service, directly and forced through its relay.
2. **Two to four chefs** (`src/data.js`, `src/game.js`, `src/render.js`, `src/world.js`, `src/route.js`).
   `new Game(level, { chefs })`; chefs 3 and 4 placed by rule; `goals` and order pace by crew; `leave(i)` and `comeback(i)`;
   pushes and hearts between any two; `stepPlayer(..., dry)` moves a chef without touching the kitchen.
   Tests: `tests/crew.test.js`, all 27 kitchens with 3 and 4 chefs.
3. **State sync** (`src/sync.js`, no DOM). `Packer` (host), `Mirror` (friend: apply, replay, smooth), `Queue` (numbered
   buttons on the host), `clean` (checks what friends send). Tests: `tests/sync.test.js`.
4. **Rooms** (`src/net.js`). `Room` and `Visit` over any line with `send`, `close`, `onMessage`, `onClose`, `busy`; PeerJS lines
   beside them. Tests: `tests/net.test.js` with pretend lines that are slow.
5. **Screens** (`src/online.js`, `src/main.js`, `src/style.css`, `index.html`). Name and chef, lobby, map, round, results.
6. **Four real browsers**, then review, README and `docs/DESIGN.md`.
