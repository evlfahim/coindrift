// CoinDrift core: game loop. No DOM imports.
import { createLedger, addAccount, post, audit, accountBalance, incomeStatement, type Ledger, type IncomeStatement } from './ledger';
import { generateRooms } from './rooms';
import type { Room } from './rooms';
import { validateSolution } from './puzzles';
import { hasUpgrade } from './holdco';

export type Phase = 'puzzle' | 'move' | 'hazard' | 'bank' | 'quarter-close' | 'gameover';

export type GameAction =
  | { type: 'move' }
  | { type: 'solve'; answer: number }
  | { type: 'hazard' }
  | { type: 'bank' }
  | { type: 'next' };

export interface GameState {
  seed: string;
  ledger: Ledger;
  rooms: Room[];
  roomIndex: number;
  phase: Phase;
  tick: number;
  hazardTick: number;
  banked: number;
  insolvent: boolean;
  won: boolean;
  statement: IncomeStatement | null;
  auditorNote: string;
  lastMessage: string;
  log: string[];
  holdco: string[];
  insuranceUsed: boolean;
}

export function createGame(seed: string, roomCount = 4, holdco: string[] = []): GameState {
  const ledger = createLedger();
  addAccount(ledger, { id: 'cash', name: 'Cash', type: 'asset' });
  addAccount(ledger, { id: 'bank', name: 'Bank', type: 'asset' });
  addAccount(ledger, { id: 'revenue', name: 'Revenue', type: 'revenue' });
  addAccount(ledger, { id: 'expense', name: 'Expenses', type: 'expense' });
  addAccount(ledger, { id: 'debt', name: 'Debt', type: 'liability' });
  // opening float: 10000.00 borrowed as a loan (liability)
  post(ledger, 'Opening float (loan)', [
    { accountId: 'cash', debit: 1000000, credit: 0 },
    { accountId: 'debt', debit: 0, credit: 1000000 },
  ], 0);
  const rooms = generateRooms(seed, roomCount);
  return {
    seed,
    ledger,
    rooms,
    roomIndex: 0,
    phase: 'puzzle',
    tick: 0,
    hazardTick: 0,
    banked: 0,
    insolvent: false,
    won: false,
    statement: null,
    auditorNote: '',
    lastMessage: `Entering room 1: ${rooms[0].title}`,
    log: [`Entering room 1: ${rooms[0].title}`],
    holdco: [...holdco],
    insuranceUsed: false,
  };
}

function cashCents(state: GameState): number {
  return accountBalance(state.ledger, 'cash');
}

// Carrying more cash slows you down: hazard arrives sooner.
function hazardTickFor(ledger: Ledger, holdco: string[] = []): number {
  const cash = accountBalance(ledger, 'cash');
  const base = Math.max(2, 6 - Math.floor(cash / 100000));
  return hasUpgrade(holdco, 'cash-magnet') ? base + 1 : base;
}

function log(state: GameState, msg: string): void {
  state.log.push(msg);
  state.lastMessage = msg;
}

function checkInsolvency(state: GameState): boolean {
  const a = audit(state.ledger);
  const cash = cashCents(state);
  if (cash < 0 || !a.ok) {
    if (hasUpgrade(state.holdco, 'audit-insurance') && !state.insuranceUsed) {
      state.insuranceUsed = true;
      if (cash < 0) {
        // waive the negative-cash insolvency by posting an insurance top-up
        post(state.ledger, 'Audit insurance top-up', [
          { accountId: 'cash', debit: -cash, credit: 0 },
          { accountId: 'revenue', debit: 0, credit: -cash },
        ], state.tick);
      }
      log(state, 'Audit insurance waived the insolvency.');
      return false;
    }
    state.insolvent = true;
    state.phase = 'gameover';
    state.won = false;
    log(state, `INSOLVENT — liquidation notice. ${a.ok ? 'Cash is negative.' : a.errors.join('; ')}`);
    return true;
  }
  return false;
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.phase === 'gameover') return state;
  switch (action.type) {
    case 'solve': {
      if (state.phase !== 'puzzle') { log(state, 'Not in puzzle phase.'); return state; }
      const room = state.rooms[state.roomIndex];
      const result = validateSolution(room, action.answer);
      if (!result.ok) { log(state, result.message); return state; }
      let amount = Math.round(result.expected * 100);
      if (hasUpgrade(state.holdco, 'ledger-pen') && (room.type === 'reconcile' || room.type === 'arbitrage')) {
        amount = Math.round(amount * 1.1);
      }
      if (room.type === 'pay-debt') {
        post(state.ledger, `Paid debt in ${room.title}`, [
          { accountId: 'debt', debit: amount, credit: 0 },
          { accountId: 'cash', debit: 0, credit: amount },
        ], state.tick);
      } else if (room.type === 'hedge') {
        post(state.ledger, `Hedged in ${room.title}`, [
          { accountId: 'expense', debit: amount, credit: 0 },
          { accountId: 'cash', debit: 0, credit: amount },
        ], state.tick);
      } else {
        post(state.ledger, `Solved ${room.title}`, [
          { accountId: 'cash', debit: amount, credit: 0 },
          { accountId: 'revenue', debit: 0, credit: amount },
        ], state.tick);
      }
      log(state, `${result.message} (${(amount / 100).toFixed(2)})`);
      if (checkInsolvency(state)) return state;
      state.tick = 0;
      state.hazardTick = hazardTickFor(state.ledger, state.holdco);
      state.phase = 'move';
      return state;
    }
    case 'move': {
      if (state.phase !== 'move') { log(state, 'Not in move phase.'); return state; }
      state.tick++;
      log(state, `Moved (tick ${state.tick}/${state.hazardTick}).`);
      if (state.tick >= state.hazardTick) {
        state.phase = 'hazard';
        log(state, 'The Receiver arrives!');
      }
      return state;
    }
    case 'hazard': {
      if (state.phase !== 'hazard') { log(state, 'Not in hazard phase.'); return state; }
      const cash = cashCents(state);
      const fine = Math.min(cash, Math.round(cash * (hasUpgrade(state.holdco, 'interest-shield') ? 0.05 : 0.1)));
      if (fine > 0) {
        post(state.ledger, 'Receiver fine', [
          { accountId: 'expense', debit: fine, credit: 0 },
          { accountId: 'cash', debit: 0, credit: fine },
        ], state.tick);
        log(state, `Receiver took ${(fine / 100).toFixed(2)} as a fine.`);
      } else {
        log(state, 'Receiver arrives but takes nothing.');
      }
      if (checkInsolvency(state)) return state;
      state.phase = 'bank';
      return state;
    }
    case 'bank': {
      if (state.phase !== 'bank') { log(state, 'Not in bank phase.'); return state; }
      const cash = cashCents(state);
      if (cash > 0) {
        post(state.ledger, 'Banked at exit chute', [
          { accountId: 'bank', debit: cash, credit: 0 },
          { accountId: 'cash', debit: 0, credit: cash },
        ], state.tick);
        state.banked += cash;
        log(state, `Banked ${(cash / 100).toFixed(2)}.`);
      } else {
        log(state, 'Nothing to bank.');
      }
      state.statement = incomeStatement(state.ledger);
      state.auditorNote = auditorNote(state.statement);
      state.phase = 'quarter-close';
      return state;
    }
    case 'next': {
      if (state.phase !== 'quarter-close') { log(state, 'Not in quarter-close phase.'); return state; }
      state.roomIndex++;
      if (state.roomIndex >= state.rooms.length) {
        state.phase = 'gameover';
        state.won = true;
        log(state, 'All vaults cleared. The books close.');
        return state;
      }
      state.tick = 0;
      state.hazardTick = 0;
      state.phase = 'puzzle';
      log(state, `Entering room ${state.roomIndex + 1}: ${state.rooms[state.roomIndex].title}`);
      return state;
    }
  }
}

function auditorNote(statement: IncomeStatement): string {
  if (statement.netIncome > 0) return 'The auditor nods, once. The books balance.';
  if (statement.netIncome < 0) return 'The auditor frowns. The books do not flatter you.';
  return 'The auditor shrugs. The books are perfectly flat.';
}
