# Changelog

All notable changes to CoinDrift are documented here. This project follows semver.

## [0.1.0] - 2026-11-30

First playable release.

### Added
- Genuine double-entry ledger core: every event posts debit/credit; the ledger must balance after every action or the run is audited and fails
- Procedurally generated vault rooms, each a ledger puzzle: reconcile, hedge, pay-debt, arbitrage — each with a checkable solution validator
- Snap decisions: carrying more cash/assets slows you down; bank at the exit chute before the Receiver (insolvency) arrives
- Quarter-close income statement after each room with a dry auditor's note
- Between-run holdco office: capex shop (better ledger pen, interest shield, cash magnet, audit insurance)
- Death is insolvency: liquidation notice screen
- Deterministic seeded runs with a replay log of every posting (`verifyReplay`)
- Keyboard/controller support and 1–2 players local co-op (1P/2P toggle, P1 keyboard · P2 gamepad)
- Browser UI (canvas/DOM) rendering ledger, room, and statement from core state
- Framework-free `src/core/` package with a pure API (`createGame`, `applyAction`, `incomeStatement`, `balanceSheet`, `audit`, `generateRooms`, `validateSolution`, `createHoldco`, `buyCapex`, `replayGame`, `verifyReplay`)
