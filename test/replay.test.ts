import { describe, it, expect } from 'vitest';
import { createGame, applyAction, type GameAction, type GameState } from '../src/core/game';
import { expectedSolution } from '../src/core/puzzles';
import { replayGame, verifyReplay, ledgerFingerprint, postingLog } from '../src/core/replay';

// Build a deterministic action script for a seed: solve each room, move to hazard,
// hazard, bank, next — until gameover.
function buildScript(seed: string, roomCount = 3, holdco: string[] = []): GameAction[] {
  const s = createGame(seed, roomCount, holdco);
  const actions: GameAction[] = [];
  let guard = 0;
  while (s.phase !== 'gameover' && guard++ < 200) {
    if (s.phase === 'puzzle') {
      const room = s.rooms[s.roomIndex];
      const answer = expectedSolution(room);
      actions.push({ type: 'solve', answer });
      applyAction(s, actions[actions.length - 1]);
    } else if (s.phase === 'move') {
      actions.push({ type: 'move' });
      applyAction(s, { type: 'move' });
    } else if (s.phase === 'hazard') {
      actions.push({ type: 'hazard' });
      applyAction(s, { type: 'hazard' });
    } else if (s.phase === 'bank') {
      actions.push({ type: 'bank' });
      applyAction(s, { type: 'bank' });
    } else if (s.phase === 'quarter-close') {
      actions.push({ type: 'next' });
      applyAction(s, { type: 'next' });
    } else break;
  }
  return actions;
}

describe('deterministic replay', () => {
  it('replaying a seed reproduces the identical final ledger', () => {
    const seed = 'replay-seed-1';
    const actions = buildScript(seed);
    const a = replayGame(seed, actions);
    const b = replayGame(seed, actions);
    expect(ledgerFingerprint(a.ledger)).toBe(ledgerFingerprint(b.ledger));
    expect(postingLog(a.ledger)).toBe(postingLog(b.ledger));
    expect(a.banked).toBe(b.banked);
    expect(a.won).toBe(b.won);
    expect(a.insolvent).toBe(b.insolvent);
  });

  it('verifyReplay reports ok for a full run', () => {
    const seed = 'replay-seed-2';
    const actions = buildScript(seed);
    const res = verifyReplay(seed, actions);
    expect(res.ok).toBe(true);
    expect(res.reason).toBeUndefined();
    expect(res.result.fingerprint.length).toBeGreaterThan(0);
  });

  it('replay is stable across holdco capex', () => {
    const seed = 'replay-seed-3';
    const actions = buildScript(seed, 3, ['ledger-pen']);
    const res = verifyReplay(seed, actions, ['ledger-pen']);
    expect(res.ok).toBe(true);
  });

  it('different seeds produce different ledgers', () => {
    const a = replayGame('seed-a', buildScript('seed-a'));
    const b = replayGame('seed-b', buildScript('seed-b'));
    expect(ledgerFingerprint(a.ledger)).not.toBe(ledgerFingerprint(b.ledger));
  });

  it('replay stops at gameover and does not mutate beyond it', () => {
    const seed = 'replay-seed-4';
    const actions = buildScript(seed);
    const extra: GameAction[] = [...actions, { type: 'move' }, { type: 'move' }];
    const s = replayGame(seed, extra);
    expect(s.phase).toBe('gameover');
  });
});
