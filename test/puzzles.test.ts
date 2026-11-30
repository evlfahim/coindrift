import { describe, it, expect } from 'vitest';
import { generateRoom } from '../src/core/rooms';
import { expectedSolution, validateSolution } from '../src/core/puzzles';

describe('puzzle engine', () => {
  it('reconcile: expected is the absolute imbalance', () => {
    for (let i = 0; i < 50; i++) {
      const room = generateRoom('test-seed', i);
      if (room.type !== 'reconcile') continue;
      expect(expectedSolution(room)).toBeCloseTo(Math.abs(room.params.credit - room.params.debit), 2);
      expect(validateSolution(room, expectedSolution(room)).ok).toBe(true);
      expect(validateSolution(room, expectedSolution(room) + 100).ok).toBe(false);
    }
  });

  it('hedge: expected is assetValue * hedgeRatio', () => {
    for (let i = 0; i < 50; i++) {
      const room = generateRoom('hedge-seed', i);
      if (room.type !== 'hedge') continue;
      const exp = room.params.assetValue * room.params.hedgeRatio;
      expect(expectedSolution(room)).toBeCloseTo(exp, 2);
      expect(validateSolution(room, exp).ok).toBe(true);
      expect(validateSolution(room, exp * 0.5).ok).toBe(false);
    }
  });

  it('pay-debt: paying at least the compounded debt passes', () => {
    for (let i = 0; i < 50; i++) {
      const room = generateRoom('debt-seed', i);
      if (room.type !== 'pay-debt') continue;
      const exp = room.params.principal * Math.pow(1 + room.params.rate / 100, room.params.quarters);
      expect(expectedSolution(room)).toBeCloseTo(exp, 2);
      expect(validateSolution(room, exp).ok).toBe(true);
      expect(validateSolution(room, exp * 1.5).ok).toBe(true);
      expect(validateSolution(room, exp * 0.5).ok).toBe(false);
    }
  });

  it('arbitrage: expected is amount * gap / 100', () => {
    for (let i = 0; i < 50; i++) {
      const room = generateRoom('arb-seed', i);
      if (room.type !== 'arbitrage') continue;
      const exp = room.params.amount * Math.abs(room.params.rateA - room.params.rateB) / 100;
      expect(expectedSolution(room)).toBeCloseTo(exp, 2);
      expect(validateSolution(room, exp).ok).toBe(true);
      expect(validateSolution(room, exp + 50).ok).toBe(false);
    }
  });

  it('rejects non-numeric answers', () => {
    const room = generateRoom('x', 0);
    expect(validateSolution(room, NaN).ok).toBe(false);
    expect(validateSolution(room, Infinity).ok).toBe(false);
  });

  it('every generated room has a finite expected solution', () => {
    for (let i = 0; i < 100; i++) {
      const room = generateRoom('sweep', i);
      expect(isFinite(expectedSolution(room))).toBe(true);
    }
  });
});
