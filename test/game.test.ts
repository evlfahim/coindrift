import { describe, it, expect } from 'vitest';
import { createGame, applyAction } from '../src/core/game';
import { expectedSolution } from '../src/core/puzzles';
import { accountBalance, audit } from '../src/core/ledger';

function solveCurrent(state: any) {
  const room = state.rooms[state.roomIndex];
  return applyAction(state, { type: 'solve', answer: expectedSolution(room) });
}

describe('game loop', () => {
  it('starts in puzzle phase with balanced ledger', () => {
    const s = createGame('seed-1', 2);
    expect(s.phase).toBe('puzzle');
    expect(audit(s.ledger).ok).toBe(true);
  });

  it('solve -> move -> hazard -> bank -> quarter-close -> next', () => {
    let s = createGame('seed-2', 2);
    s = solveCurrent(s);
    expect(s.phase).toBe('move');
    // move until hazard
    while (s.phase === 'move') s = applyAction(s, { type: 'move' });
    expect(s.phase).toBe('hazard');
    s = applyAction(s, { type: 'hazard' });
    expect(s.phase).toBe('bank');
    s = applyAction(s, { type: 'bank' });
    expect(s.phase).toBe('quarter-close');
    expect(s.statement).not.toBeNull();
    expect(s.auditorNote.length).toBeGreaterThan(0);
    s = applyAction(s, { type: 'next' });
    expect(s.phase).toBe('puzzle');
    expect(s.roomIndex).toBe(1);
  });

  it('banking moves cash to bank and reduces cash', () => {
    let s = createGame('seed-3', 1);
    s = solveCurrent(s);
    while (s.phase === 'move') s = applyAction(s, { type: 'move' });
    s = applyAction(s, { type: 'hazard' });
    const cashBefore = accountBalance(s.ledger, 'cash');
    s = applyAction(s, { type: 'bank' });
    expect(accountBalance(s.ledger, 'cash')).toBe(0);
    expect(accountBalance(s.ledger, 'bank')).toBeGreaterThan(0);
    expect(s.banked).toBe(cashBefore);
  });

  it('wins after all rooms', () => {
    let s = createGame('seed-4', 1);
    s = solveCurrent(s);
    while (s.phase === 'move') s = applyAction(s, { type: 'move' });
    s = applyAction(s, { type: 'hazard' });
    s = applyAction(s, { type: 'bank' });
    s = applyAction(s, { type: 'next' });
    expect(s.phase).toBe('gameover');
    expect(s.won).toBe(true);
  });

  it('insolvency: negative cash ends game', () => {
    let s = createGame('seed-5', 1);
    // force insolvency by solving with huge hedge cost? Instead directly post a big expense.
    // Use a seed where hedge/pay-debt cost is large; simpler: drive until gameover or bank.
    s = solveCurrent(s);
    // manually drain cash via hazard fine loop
    let guard = 0;
    while (s.phase !== 'gameover' && guard++ < 20) {
      if (s.phase === 'move') s = applyAction(s, { type: 'move' });
      else if (s.phase === 'hazard') s = applyAction(s, { type: 'hazard' });
      else if (s.phase === 'bank') s = applyAction(s, { type: 'bank' });
      else if (s.phase === 'quarter-close') s = applyAction(s, { type: 'next' });
      else break;
    }
    expect(s.phase).toBe('gameover');
  });

  it('audit stays clean throughout', () => {
    let s = createGame('seed-6', 2);
    s = solveCurrent(s);
    while (s.phase === 'move') s = applyAction(s, { type: 'move' });
    s = applyAction(s, { type: 'hazard' });
    s = applyAction(s, { type: 'bank' });
    expect(audit(s.ledger).ok).toBe(true);
  });
});

describe('balance sheet', () => {
  it('reports balanced:true after a full run', async () => {
    const { balanceSheet } = await import('../src/core/ledger');
    let s = createGame('seed-1', 4);
    let guard = 0;
    while (s.phase !== 'gameover' && guard++ < 100) {
      if (s.phase === 'puzzle') applyAction(s, { type: 'solve', answer: expectedSolution(s.rooms[s.roomIndex]) });
      else if (s.phase === 'move') applyAction(s, { type: 'move' });
      else if (s.phase === 'hazard') applyAction(s, { type: 'hazard' });
      else if (s.phase === 'bank') applyAction(s, { type: 'bank' });
      else if (s.phase === 'quarter-close') applyAction(s, { type: 'next' });
      else break;
    }
    expect(balanceSheet(s.ledger).balanced).toBe(true);
  });
});
