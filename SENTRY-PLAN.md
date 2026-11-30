# CoinDrift

> CoinDrift is a browser economy/roguelike where every puzzle is a transaction: you run a tiny ledger through procedurally generated vaults, and money is the mechanic — every move, hazard, and reward is a double-entry posting that must balance.

Task: CoinDrift: browser economy/roguelike where you manage a tiny ledger and solve puzzles; better than generic roguelikes by making money the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- crypto-roguelike: deterministic matching engine and double-entry ledger, but no puzzle layer — CoinDrift makes each room a ledger puzzle (balance, reconcile, hedge) rather than a trade
- Overburden: genuine double-entry accounting and quarter-close statements, but it's a platformer — CoinDrift keeps the books as the core game loop with puzzles, not just flavor

## Features
- Genuine double-entry ledger core: every event posts debit/credit; the ledger must balance after every action or the game crashes (audited)
- Procedurally generated vault rooms, each a ledger puzzle: reconcile a mismatched ledger, hedge a volatile asset, pay a debt before interest compounds, or arbitrage two currencies
- Snap decisions: carrying more cash/assets slows you down; bank at the exit chute before the Receiver (insolvency) arrives
- Quarter-close income statement after each room with a dry auditor's note
- Between-run meta: holdco office to buy capex (better ledger pen, interest shield, cash magnet, audit insurance)
- Death is insolvency: liquidation notice worth reading
- Deterministic seeded runs with a replay log of every posting
- Keyboard/controller support, 1–2 players local co-op

## Stack
TypeScript + Vite + plain Web Canvas/DOM UI, Node test runner (vitest), zero paid services; core logic in a framework-free package (src/core) with no DOM imports

## Becoming a plugin
Core ledger/room/puzzle logic lives in src/core with zero DOM dependencies and a pure API (createGame, applyAction, getStatement). Wrap it as a plugin by importing the core in any host (e.g. a Discord bot, a spreadsheet add-in, or another game) and rendering its state with your own UI; ship as an ESM package with a typed interface.

## Steps
- [x] 1. npm init and install typescript, vite, vitest; add tsconfig and a failing smoke test; run it to confirm the harness works
- [x] 2. Implement the double-entry ledger in src/core (post, balance check, statement) with unit tests for balanced/unbalanced postings
- [x] 3. Implement the seeded RNG and room generator in src/core; test that a seed reproduces the same room
- [x] 4. Implement the puzzle engine: reconcile, hedge, pay-debt, arbitrage room types, each with a checkable solution validator and tests
- [x] 5. Implement the game loop (move, post, hazard, bank) in src/core with tests for insolvency and quarter-close
- [x] 6. Build the browser UI (canvas/DOM) that renders the ledger, room, and statement from core state; wire keyboard/controller input
- [x] 7. Add the between-run holdco office (capex shop) and liquidation notice screen
- [x] 8. Add deterministic replay: log every posting, replay a seed and verify identical final ledger
- [x] 9. Write the README: how to run locally, how to run tests, and how to wrap src/core as a plugin
- [x] 10. Fix pay-debt/ledger posting so liabilities are credited (or the balance sheet accounts for the debt) so balanceSheet reports balanced:true
- [x] 11. Add a 'preview' script to package.json (vite preview) to match the README
- [x] 12. Implement 1–2 player local co-op and handle the '1' key (and 1–4 puzzle answer keys) in the UI
- [x] 13. Resolve the npm install arborist 'edgesOut' error so a clean install works
