// CoinDrift core: procedural vault room generator. No DOM imports.
import { Rng } from './rng';

export type RoomType = 'reconcile' | 'hedge' | 'pay-debt' | 'arbitrage';

export interface Room {
  id: string;
  index: number;
  type: RoomType;
  title: string;
  description: string;
  // puzzle parameters (type-specific)
  params: Record<string, number>;
}

const TITLES: Record<RoomType, string[]> = {
  reconcile: ['The Mismatched Ledger', 'Auditor\'s Trap', 'The Off-Balance Book'],
  hedge: ['The Volatile Asset', 'Market Jitters', 'The Swinging Ledger'],
  'pay-debt': ['The Compounding Debt', 'Interest Balloon', 'The Overdue Note'],
  arbitrage: ['Two Currencies, One Vault', 'The Exchange Gap', 'The Currency Swing'],
};

const DESCRIPTIONS: Record<RoomType, string> = {
  reconcile: 'A ledger entry does not balance. Find the missing leg.',
  hedge: 'An asset is swinging. Hedge it before it swings further.',
  'pay-debt': 'A debt is compounding. Pay it down before interest eats the vault.',
  arbitrage: 'Two currencies trade at different rates. Arbitrage the gap.',
};

export function generateRoom(seed: string, index: number): Room {
  const rng = new Rng(`${seed}:room:${index}`);
  const types: RoomType[] = ['reconcile', 'hedge', 'pay-debt', 'arbitrage'];
  const type = types[rng.int(0, types.length - 1)];
  const params: Record<string, number> = {};
  switch (type) {
    case 'reconcile':
      params.debit = rng.int(100, 5000);
      params.credit = params.debit + rng.int(1, 200) * (rng.chance(0.5) ? 1 : -1);
      break;
    case 'hedge':
      params.assetValue = rng.int(1000, 10000);
      params.volatility = rng.int(5, 30); // percent
      params.hedgeRatio = rng.int(1, 4) / 4; // 0.25..1.0
      break;
    case 'pay-debt':
      params.principal = rng.int(500, 8000);
      params.rate = rng.int(2, 12); // percent per quarter
      params.quarters = rng.int(1, 4);
      break;
    case 'arbitrage':
      params.rateA = rng.int(90, 110); // cents per unit
      params.rateB = rng.int(90, 110);
      if (params.rateA === params.rateB) params.rateB = params.rateA + 1;
      params.amount = rng.int(100, 2000);
      break;
  }
  return {
    id: `room-${index}-${type}`,
    index,
    type,
    title: rng.pick(TITLES[type]),
    description: DESCRIPTIONS[type],
    params,
  };
}

export function generateRooms(seed: string, count: number): Room[] {
  const rooms: Room[] = [];
  for (let i = 0; i < count; i++) rooms.push(generateRoom(seed, i));
  return rooms;
}
