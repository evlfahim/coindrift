import { describe, it, expect } from 'vitest';
import { Rng, hashSeed, mulberry32 } from '../src/core/rng';
import { generateRoom, generateRooms } from '../src/core/rooms';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('vault-1');
    const b = new Rng('vault-1');
    for (let i = 0; i < 100; i++) expect(a.float()).toBe(b.float());
  });
  it('differs across seeds', () => {
    const a = new Rng('vault-1');
    const b = new Rng('vault-2');
    const seqA = Array.from({ length: 10 }, () => a.float());
    const seqB = Array.from({ length: 10 }, () => b.float());
    expect(seqA).not.toEqual(seqB);
  });
  it('int stays within bounds', () => {
    const r = new Rng('bounds');
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });
  it('hashSeed is stable', () => {
    expect(hashSeed('coindrift')).toBe(hashSeed('coindrift'));
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });
  it('mulberry32 produces values in [0,1)', () => {
    const f = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const v = f();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('room generator', () => {
  it('reproduces the same room for the same seed and index', () => {
    const a = generateRoom('seed-x', 0);
    const b = generateRoom('seed-x', 0);
    expect(a).toEqual(b);
  });
  it('produces different rooms for different indices', () => {
    const a = generateRoom('seed-x', 0);
    const b = generateRoom('seed-x', 1);
    expect(a.id).not.toBe(b.id);
  });
  it('generates a full run deterministically', () => {
    const r1 = generateRooms('run-7', 10);
    const r2 = generateRooms('run-7', 10);
    expect(r1).toEqual(r2);
    expect(r1).toHaveLength(10);
  });
  it('room params are valid for their type', () => {
    for (let i = 0; i < 50; i++) {
      const room = generateRoom('validity', i);
      expect(room.params).toBeDefined();
      if (room.type === 'reconcile') {
        expect(room.params.debit).toBeGreaterThan(0);
        expect(room.params.credit).toBeGreaterThan(0);
      } else if (room.type === 'hedge') {
        expect(room.params.assetValue).toBeGreaterThan(0);
        expect(room.params.hedgeRatio).toBeGreaterThan(0);
        expect(room.params.hedgeRatio).toBeLessThanOrEqual(1);
      } else if (room.type === 'pay-debt') {
        expect(room.params.principal).toBeGreaterThan(0);
        expect(room.params.quarters).toBeGreaterThanOrEqual(1);
      } else {
        expect(room.params.rateA).not.toBe(room.params.rateB);
        expect(room.params.amount).toBeGreaterThan(0);
      }
    }
  });
});
