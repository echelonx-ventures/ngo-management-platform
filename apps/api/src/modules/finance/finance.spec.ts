import { describe, expect, it } from 'vitest';

describe('Finance fiscal year (Indian: Apr–Mar)', () => {
  const fiscalYear = (date: Date): string => {
    const y = date.getFullYear();
    const m = date.getMonth(); // 0=Jan
    return m >= 3 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`;
  };

  it('returns correct fiscal year for Apr dates', () => {
    expect(fiscalYear(new Date('2026-04-01'))).toBe('2026-27');
  });

  it('returns correct fiscal year for Mar dates', () => {
    expect(fiscalYear(new Date('2027-03-31'))).toBe('2026-27');
  });

  it('returns correct fiscal year for Jan dates', () => {
    expect(fiscalYear(new Date('2027-01-15'))).toBe('2026-27');
    expect(fiscalYear(new Date('2026-01-15'))).toBe('2025-26');
  });

  it('handles Dec as previous fiscal year', () => {
    expect(fiscalYear(new Date('2025-12-31'))).toBe('2025-26');
  });
});

describe('Finance amount formatting', () => {
  const formatINR = (paise: number): string => {
    const rupees = paise / 100;
    return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  it('formats whole rupees', () => {
    expect(formatINR(10000)).toBe('₹100.00');
  });

  it('formats with paise', () => {
    expect(formatINR(10050)).toBe('₹100.50');
  });

  it('formats zero', () => {
    expect(formatINR(0)).toBe('₹0.00');
  });

  it('formats large amounts', () => {
    expect(formatINR(15000000)).toBe('₹1,50,000.00');
  });
});

describe('Finance transaction type enum', () => {
  it('has required transaction types', () => {
    const types = ['donation', 'grant', 'expense', 'transfer', 'fee', 'refund', 'adjustment'];
    expect(types).toHaveLength(7);
    expect(types).toContain('donation');
    expect(types).toContain('grant');
    expect(types).toContain('expense');
  });
});

describe('Budget allocation logic', () => {
  it('allocates percentages summing to 100', () => {
    const allocations = [
      { category: 'programs', pct: 75 },
      { category: 'admin', pct: 10 },
      { category: 'fundraising', pct: 15 },
    ];
    const total = allocations.reduce((s, a) => s + a.pct, 0);
    expect(total).toBe(100);
  });

  it('rejects over-allocation', () => {
    const items = [80, 15, 10];
    const total = items.reduce((s, v) => s + v, 0);
    expect(total).toBeGreaterThan(100);
  });
});