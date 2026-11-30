// CoinDrift core: deterministic replay. No DOM imports.
import { createGame, applyAction, type GameState, type GameAction } from './game';
import type { Ledger } from './ledger';

// Canonical, order-stable string of every posting in the ledger.
export function postingLog(ledger: Ledger): string {
  return ledger.postings
    .map(p => `${p.id}|${p.description}|${p.timestamp}|${p.legs.map(l => `${l.accountId}:${l.debit}/${l.credit}`).join(';')}`)
    .join('\n');
}

// Canonical hash-ish fingerprint of the final ledger (deterministic, no crypto).
export function ledgerFingerprint(ledger: Ledger): string {
  const log = postingLog(ledger);
  let h = 0x811c9dc5;
  for (let i = 0; i < log.length; i++) {
    h ^= log.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${ledger.postings.length}:${h.toString(16).padStart(8, '0')}`;
}

// Replay a run from a seed and a list of actions. Pure: no wall clock, no randomness.
export function replayGame(seed: string, actions: GameAction[], holdco: string[] = [], roomCount = 4): GameState {
  const state = createGame(seed, roomCount, holdco);
  for (const action of actions) {
    if (state.phase === 'gameover') break;
    applyAction(state, action);
  }
  return state;
}

export interface ReplayResult {
  finalState: GameState;
  fingerprint: string;
  log: string;
}

// Replay twice and verify the two runs are identical (determinism check).
export function verifyReplay(seed: string, actions: GameAction[], holdco: string[] = [], roomCount = 4): { ok: boolean; reason?: string; result: ReplayResult } {
  const a = replayGame(seed, actions, holdco, roomCount);
  const b = replayGame(seed, actions, holdco, roomCount);
  const fa = ledgerFingerprint(a.ledger);
  const fb = ledgerFingerprint(b.ledger);
  const ok =
    fa === fb &&
    a.banked === b.banked &&
    a.won === b.won &&
    a.insolvent === b.insolvent &&
    a.roomIndex === b.roomIndex &&
    postingLog(a.ledger) === postingLog(b.ledger);
  return {
    ok,
    reason: ok ? undefined : `fingerprints differ: ${fa} vs ${fb}`,
    result: { finalState: a, fingerprint: fa, log: postingLog(a.ledger) },
  };
}
