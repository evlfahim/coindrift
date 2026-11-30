// CoinDrift core: double-entry ledger. No DOM imports.

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
}

export interface Leg {
  accountId: string;
  debit: number;  // integer cents, >= 0
  credit: number; // integer cents, >= 0
}

export interface Posting {
  id: string;
  description: string;
  legs: Leg[];
  timestamp: number; // logical tick, not wall clock
}

export interface Ledger {
  accounts: Map<string, Account>;
  postings: Posting[];
}

export function createLedger(): Ledger {
  return { accounts: new Map(), postings: [] };
}

export function addAccount(ledger: Ledger, account: Account): void {
  if (ledger.accounts.has(account.id)) throw new Error(`duplicate account: ${account.id}`);
  ledger.accounts.set(account.id, account);
}

export function getAccount(ledger: Ledger, id: string): Account {
  const a = ledger.accounts.get(id);
  if (!a) throw new Error(`unknown account: ${id}`);
  return a;
}

// Account balance in cents, signed: debit-positive for asset/expense, credit-positive for liability/equity/revenue.
export function accountBalance(ledger: Ledger, accountId: string): number {
  let bal = 0;
  for (const p of ledger.postings) {
    for (const leg of p.legs) {
      if (leg.accountId !== accountId) continue;
      bal += leg.debit - leg.credit;
    }
  }
  const type = getAccount(ledger, accountId).type;
  if (type === 'liability' || type === 'equity' || type === 'revenue') return -bal;
  return bal;
}

function legTotals(legs: Leg[]): { debits: number; credits: number } {
  let debits = 0, credits = 0;
  for (const leg of legs) {
    if (leg.debit < 0 || leg.credit < 0) throw new Error('leg amounts must be >= 0');
    if (leg.debit > 0 && leg.credit > 0) throw new Error('leg cannot have both debit and credit');
    debits += leg.debit;
    credits += leg.credit;
  }
  return { debits, credits };
}

// Post a balanced double-entry transaction. Throws if unbalanced or invalid.
export function post(
  ledger: Ledger,
  description: string,
  legs: Leg[],
  timestamp = 0,
  id?: string,
): Posting {
  if (legs.length < 2) throw new Error('a posting needs at least two legs');
  const { debits, credits } = legTotals(legs);
  if (debits !== credits) throw new Error(`unbalanced posting: debits ${debits} != credits ${credits}`);
  if (debits === 0) throw new Error('posting has zero amount');
  for (const leg of legs) getAccount(ledger, leg.accountId); // validates accounts exist
  const posting: Posting = {
    id: id ?? `p${ledger.postings.length + 1}`,
    description,
    legs: legs.map(l => ({ ...l })),
    timestamp,
  };
  ledger.postings.push(posting);
  return posting;
}

// Audit: every posting balanced, and total debits == total credits across the ledger.
export function audit(ledger: Ledger): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  let totalDebits = 0, totalCredits = 0;
  for (const p of ledger.postings) {
    const { debits, credits } = legTotals(p.legs);
    if (debits !== credits) errors.push(`posting ${p.id} unbalanced: ${debits} vs ${credits}`);
    totalDebits += debits;
    totalCredits += credits;
  }
  if (totalDebits !== totalCredits) errors.push(`ledger unbalanced: ${totalDebits} vs ${totalCredits}`);
  return { ok: errors.length === 0, errors };
}

export interface StatementLine { accountId: string; name: string; amount: number }
export interface IncomeStatement {
  revenue: StatementLine[];
  expenses: StatementLine[];
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
}

// Quarter-close income statement: revenue and expense accounts over the ledger.
export function incomeStatement(ledger: Ledger): IncomeStatement {
  const revenue: StatementLine[] = [];
  const expenses: StatementLine[] = [];
  for (const account of ledger.accounts.values()) {
    if (account.type !== 'revenue' && account.type !== 'expense') continue;
    const amount = accountBalance(ledger, account.id);
    if (amount === 0) continue;
    const line = { accountId: account.id, name: account.name, amount };
    (account.type === 'revenue' ? revenue : expenses).push(line);
  }
  const totalRevenue = revenue.reduce((s, l) => s + l.amount, 0);
  const totalExpenses = expenses.reduce((s, l) => s + l.amount, 0);
  return { revenue, expenses, totalRevenue, totalExpenses, netIncome: totalRevenue - totalExpenses };
}

// Balance sheet summary: assets vs liabilities+equity.
export function balanceSheet(ledger: Ledger): { assets: number; liabilities: number; equity: number; balanced: boolean } {
  let assets = 0, liabilities = 0, equity = 0, revenue = 0, expenses = 0;
  for (const account of ledger.accounts.values()) {
    const bal = accountBalance(ledger, account.id);
    if (account.type === 'asset') assets += bal;
    else if (account.type === 'liability') liabilities += bal;
    else if (account.type === 'equity') equity += bal;
    else if (account.type === 'revenue') revenue += bal;
    else if (account.type === 'expense') expenses += bal;
  }
  // Retained earnings: net income (revenue - expenses) is part of equity.
  equity += revenue - expenses;
  return { assets, liabilities, equity, balanced: assets === liabilities + equity };
}
