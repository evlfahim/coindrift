import { describe, it, expect } from 'vitest';
import { createLedger, addAccount, post, audit, accountBalance, incomeStatement, balanceSheet } from '../src/core/ledger';

function sampleLedger() {
  const l = createLedger();
  addAccount(l, { id: 'cash', name: 'Cash', type: 'asset' });
  addAccount(l, { id: 'revenue', name: 'Sales', type: 'revenue' });
  addAccount(l, { id: 'expense', name: 'Rent', type: 'expense' });
  addAccount(l, { id: 'equity', name: 'Owner Equity', type: 'equity' });
  addAccount(l, { id: 'debt', name: 'Loan', type: 'liability' });
  return l;
}

describe('ledger', () => {
  it('posts a balanced transaction', () => {
    const l = sampleLedger();
    post(l, 'sale', [{ accountId: 'cash', debit: 1000, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 1000 }], 1);
    expect(audit(l).ok).toBe(true);
    expect(accountBalance(l, 'cash')).toBe(1000);
    expect(accountBalance(l, 'revenue')).toBe(1000);
  });

  it('rejects an unbalanced posting', () => {
    const l = sampleLedger();
    expect(() => post(l, 'bad', [{ accountId: 'cash', debit: 1000, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 999 }], 1)).toThrow(/unbalanced/);
    expect(l.postings).toHaveLength(0);
  });

  it('rejects a zero-amount posting', () => {
    const l = sampleLedger();
    expect(() => post(l, 'zero', [{ accountId: 'cash', debit: 0, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 0 }], 1)).toThrow(/zero/);
  });

  it('rejects legs with both debit and credit', () => {
    const l = sampleLedger();
    expect(() => post(l, 'bad', [{ accountId: 'cash', debit: 5, credit: 5 }, { accountId: 'revenue', debit: 0, credit: 5 }], 1)).toThrow();
  });

  it('rejects unknown accounts', () => {
    const l = sampleLedger();
    expect(() => post(l, 'bad', [{ accountId: 'nope', debit: 5, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 5 }], 1)).toThrow(/unknown account/);
  });

  it('produces an income statement', () => {
    const l = sampleLedger();
    post(l, 'sale', [{ accountId: 'cash', debit: 1000, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 1000 }], 1);
    post(l, 'rent', [{ accountId: 'expense', debit: 300, credit: 0 }, { accountId: 'cash', debit: 0, credit: 300 }], 2);
    const st = incomeStatement(l);
    expect(st.totalRevenue).toBe(1000);
    expect(st.totalExpenses).toBe(300);
    expect(st.netIncome).toBe(700);
  });

  it('balance sheet balances after a sale and expense', () => {
    const l = sampleLedger();
    post(l, 'sale', [{ accountId: 'cash', debit: 1000, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 1000 }], 1);
    post(l, 'rent', [{ accountId: 'expense', debit: 300, credit: 0 }, { accountId: 'cash', debit: 0, credit: 300 }], 2);
    // close net income to equity
    post(l, 'close', [{ accountId: 'revenue', debit: 1000, credit: 0 }, { accountId: 'expense', debit: 0, credit: 300 }, { accountId: 'equity', debit: 0, credit: 700 }], 3);
    const bs = balanceSheet(l);
    expect(bs.assets).toBe(700);
    expect(bs.equity).toBe(700);
    expect(bs.balanced).toBe(true);
  });

  it('audit catches a manually corrupted ledger', () => {
    const l = sampleLedger();
    post(l, 'sale', [{ accountId: 'cash', debit: 1000, credit: 0 }, { accountId: 'revenue', debit: 0, credit: 1000 }], 1);
    l.postings[0].legs[0].debit = 500; // corrupt
    const a = audit(l);
    expect(a.ok).toBe(false);
    expect(a.errors.length).toBeGreaterThan(0);
  });
});
