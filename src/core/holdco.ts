// CoinDrift core: holdco office (between-run capex shop). No DOM imports.

export interface CapexItem {
  id: string;
  name: string;
  description: string;
  cost: number; // cents
}

export const CAPEX_ITEMS: CapexItem[] = [
  { id: 'ledger-pen', name: 'Ledger Pen', description: 'Solved rooms post 10% more revenue.', cost: 50000 },
  { id: 'interest-shield', name: 'Interest Shield', description: 'Receiver fines are halved.', cost: 80000 },
  { id: 'cash-magnet', name: 'Cash Magnet', description: 'The Receiver arrives one tick later.', cost: 60000 },
  { id: 'audit-insurance', name: 'Audit Insurance', description: 'One insolvency event per run is waived.', cost: 100000 },
];

export interface HoldcoState {
  banked: number; // cents carried between runs
  owned: string[];
}

export function createHoldco(): HoldcoState {
  return { banked: 0, owned: [] };
}

export function capexItem(id: string): CapexItem | undefined {
  return CAPEX_ITEMS.find(i => i.id === id);
}

// Buy a capex item. Returns true on success, false if owned or unaffordable.
export function buyCapex(holdco: HoldcoState, id: string): boolean {
  const item = capexItem(id);
  if (!item) return false;
  if (holdco.owned.includes(id)) return false;
  if (holdco.banked < item.cost) return false;
  holdco.banked -= item.cost;
  holdco.owned.push(id);
  return true;
}

export function hasUpgrade(holdco: HoldcoState | string[], id: string): boolean {
  const owned = Array.isArray(holdco) ? holdco : holdco.owned;
  return owned.includes(id);
}
