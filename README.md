# CoinDrift

A browser economy/roguelike where every puzzle is a transaction — run a tiny ledger through procedurally generated vaults, and every move, hazard, and reward is a double-entry posting that must balance.

![CoinDrift desktop](docs/screenshots/desktop.png)
![CoinDrift mobile](docs/screenshots/mobile.png)

## Why CoinDrift

| | CoinDrift | crypto-roguelike | Overburden |
|---|---|---|---|
| Core mechanic | Ledger puzzle (balance, reconcile, hedge, pay debt, arbitrage) | Deterministic matching engine | Platformer with accounting flavor |
| Money | The puzzle itself — every action is a posting | A trade | Flavor / quarter-close statements |
| Ledger | Genuine double-entry, audited after every action | Balanced by construction | Genuine double-entry |
| Determinism | Seeded runs + replay log | Deterministic | — |
| 1–2 player local co-op | Yes (keyboard + gamepad) | — | — |

## Features

- **Genuine double-entry ledger core** — every event posts debit/credit; the ledger must balance after every action or the run is audited and fails
- **Procedurally generated vault rooms** — each a ledger puzzle: reconcile a mismatched ledger, hedge a volatile asset, pay a debt before interest compounds, or arbitrage two currencies
- **Snap decisions** — carrying more cash/assets slows you down; bank at the exit chute before the Receiver (insolvency) arrives
- **Quarter-close income statement** after each room, with a dry auditor's note
- **Between-run holdco office** — buy capex (better ledger pen, interest shield, cash magnet, audit insurance)
- **Death is insolvency** — a liquidation notice worth reading
- **Deterministic seeded runs** with a replay log of every posting
- **Keyboard/controller support, 1–2 players local co-op**

## Install and run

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

## Tests

```bash
npm test         # vitest run (full suite)
```

Tests live in `test/` and cover the ledger, rooms, puzzles, game loop, holdco capex, and deterministic replay.

## Controls

- Keyboard: Enter/Space to advance, 1–4 to pick puzzle answers, arrows/A on gamepad to move
- 1P/2P mode toggle (button or `P`) — 2P shows "P1 keyboard · P2 gamepad"
- Restart after the liquidation notice

## Determinism

Runs are seeded: the same seed + action script always produces the same ledger (verified by `verifyReplay`). The UI shows a live fingerprint of the posting log.

## Plugin / embedding

`src/core/` is framework-free TypeScript with zero DOM imports. It exposes a pure API you can import from any host (a Discord bot, a spreadsheet add-in, another game) and render with your own UI.

Key entry points:

- `createGame(seed, roomCount?, holdco?)` — start a run (`src/core/game.ts`)
- `applyAction(state, action)` — advance the game; actions are `{ type: 'move' | 'hazard' | 'bank' | 'next' }` and `{ type: 'solve', answer: number }`
- `incomeStatement(ledger)` / `balanceSheet(ledger)` / `audit(ledger)` — statements and audit (`src/core/ledger.ts`)
- `generateRooms(seed, count)` — deterministic room generation (`src/core/rooms.ts`)
- `expectedSolution(room)` / `validateSolution(room, answer)` — puzzle checks (`src/core/puzzles.ts`)
- `createHoldco()` / `buyCapex(holdco, id)` / `hasUpgrade(holdco, id)` — between-run capex shop (`src/core/holdco.ts`)
- `postingLog(ledger)` / `ledgerFingerprint(ledger)` / `replayGame(seed, actions)` / `verifyReplay(seed, actions)` — deterministic replay (`src/core/replay.ts`)

Example host code:

```ts
import { createGame, applyAction } from './src/core/game';
import { incomeStatement } from './src/core/ledger';

let state = createGame('my-seed');
state = applyAction(state, { type: 'solve', answer: 42 });
console.log(incomeStatement(state.ledger));
```

To ship as an ESM package, point your host's bundler at `src/core/` (or build it with `tsc` into an `dist/` with `"type": "module"`) and import the modules above. The core has no runtime dependencies and no DOM/Node globals, so it runs in browsers, workers, and Node alike.
