// CoinDrift core: puzzle engine. No DOM imports.
import type { Room } from './rooms';

export interface PuzzleSolution {
  ok: boolean;
  expected: number;
  message: string;
}

const EPS = 0.51; // allow rounding to nearest cent

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPS;
}

// Expected numeric answer for a room (the "correct" value).
export function expectedSolution(room: Room): number {
  const p = room.params;
  switch (room.type) {
    case 'reconcile':
      return Math.abs(p.credit - p.debit); // missing leg to balance the posting
    case 'hedge':
      return p.assetValue * p.hedgeRatio; // hedge the volatile asset
    case 'pay-debt':
      return p.principal * Math.pow(1 + p.rate / 100, p.quarters); // principal + compounded interest
    case 'arbitrage':
      return p.amount * Math.abs(p.rateA - p.rateB) / 100; // profit from the gap
  }
}

export function validateSolution(room: Room, answer: number): PuzzleSolution {
  if (typeof answer !== 'number' || !isFinite(answer)) {
    return { ok: false, expected: expectedSolution(room), message: 'Enter a number.' };
  }
  const expected = expectedSolution(room);
  switch (room.type) {
    case 'reconcile': {
      const ok = close(answer, expected);
      return {
        ok,
        expected,
        message: ok
          ? 'Ledger reconciled — the posting balances.'
          : `Missing leg should be ${expected.toFixed(2)} (credit ${room.params.credit} vs debit ${room.params.debit}).`,
      };
    }
    case 'hedge': {
      const ok = close(answer, expected);
      return {
        ok,
        expected,
        message: ok
          ? 'Hedge placed — volatility covered.'
          : `Hedge ${expected.toFixed(2)} (${(room.params.hedgeRatio * 100).toFixed(0)}% of ${room.params.assetValue}).`,
      };
    }
    case 'pay-debt': {
      // Paying at least the full compounded debt is a valid solution.
      const ok = answer >= expected - EPS;
      return {
        ok,
        expected,
        message: ok
          ? 'Debt paid — interest contained.'
          : `Debt is ${expected.toFixed(2)} (principal ${room.params.principal} + ${room.params.quarters}q at ${room.params.rate}%).`,
      };
    }
    case 'arbitrage': {
      const ok = close(answer, expected);
      return {
        ok,
        expected,
        message: ok
          ? 'Arbitraged — gap captured.'
          : `Profit should be ${expected.toFixed(2)} (${room.params.amount} units at ${Math.abs(room.params.rateA - room.params.rateB)}¢ gap).`,
      };
    }
  }
}
