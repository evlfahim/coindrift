# CoinDrift

A browser economy/roguelike where every puzzle is a transaction. You run a tiny
ledger through procedurally generated vaults; every move, hazard, and reward is
a double-entry posting that must balance.

## How to run locally

Requires Node.js 20+.

```bash
npm install
npm run dev      # start the Vite dev server (open the printed URL)
```

Production build:

```bash
npm run build    # tsc --noEmit && vite build  -> dist/
npm run preview  # serve the production build
```

## How to run tests

```bash
npm test         # vitest run (full suite)
```

Tests live in `test/` and cover the ledger, rooms, puzzles, game loop, holdco
capex, and deterministic replay.

## How to wrap src/core as a plugin

`src/core/` is framework-free TypeScript with zero DOM imports. It exposes a
pure API you can import from any host (a Discord bot, a spreadsheet add-in,
another game) and render with your own UI.

Key entry points:

- `createGame(seed, roomCount?, holdco?)` — start a run (`src/core/game.ts`)
- `applyAction(state, action)` — advance the game; actions are
  `{ type: 'move' | 'hazard' | 'bank' | 'next' }` and
  `{ type: 'solve', answer: number }`
- `incomeStatement(ledger)` / `balanceSheet(ledger)` / `audit(ledger)` —
  statements and audit (`src/core/ledger.ts`)
- `generateRooms(seed, count)` — deterministic room generation
  (`src/core/rooms.ts`)
- `expectedSolution(room)` / `validateSolution(room, answer)` — puzzle checks
  (`src/core/puzzles.ts`)
- `createHoldco()` / `buyCapex(holdco, id)` / `hasUpgrade(holdco, id)` —
  between-run capex shop (`src/core/holdco.ts`)
- `postingLog(ledger)` / `ledgerFingerprint(ledger)` / `replayGame(seed, actions)` /
  `verifyReplay(seed, actions)` — deterministic replay (`src/core/replay.ts`)

Example host code:

```ts
import { createGame, applyAction } from './src/core/game';
import { incomeStatement } from './src/core/ledger';

let state = createGame('my-seed');
state = applyAction(state, { type: 'solve', answer: 42 });
console.log(incomeStatement(state.ledger));
```

To ship as an ESM package, point your host's bundler at `src/core/` (or build
it with `tsc` into an `dist/` with `"type": "module"`) and import the modules
above. The core has no runtime dependencies and no DOM/Node globals, so it runs
in browsers, workers, and Node alike.

## Controls

- Keyboard: Enter/Space to advance, 1–4 to pick puzzle answers, arrows/A on
  gamepad to move
- Restart after the liquidation notice

## Determinism

Runs are seeded: the same seed + action script always produces the same ledger
(verified by `verifyReplay`). The UI shows a live fingerprint of the posting
log.
