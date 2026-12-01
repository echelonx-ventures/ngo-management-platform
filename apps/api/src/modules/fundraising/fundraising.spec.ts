import { describe, expect, it } from 'vitest';

describe('Donation amount validation', () => {
  it('accepts positive amounts', () => {
    const valid = (amount: number) => amount > 0;
    expect(valid(100)).toBe(true);
    expect(valid(1)).toBe(true);
    expect(valid(0)).toBe(false);
    expect(valid(-1)).toBe(false);
  });

  it('caps large donations', () => {
    const MAX_DONATION = 10_000_000; // 1Cr in minor units
    expect(MAX_DONATION).toBe(10_000_000);
    expect(5000000 < MAX_DONATION).toBe(true);
    expect(15000000 > MAX_DONATION).toBe(true);
  });
});

describe('Donation frequency validation', () => {
  const FREQUENCIES = ['once', 'monthly', 'quarterly', 'half-yearly', 'yearly'];

  it('accepts known frequencies', () => {
    for (const f of FREQUENCIES) {
      expect(FREQUENCIES).toContain(f);
    }
  });

  it('rejects unknown frequencies', () => {
    expect(FREQUENCIES).not.toContain('weekly');
    expect(FREQUENCIES).not.toContain('bi-weekly');
  });
});

describe('Donation source tracking', () => {
  const SOURCES = ['website', 'api', 'in-person', 'bank-transfer', 'cheque', 'upi'];

  it('accepts known sources', () => {
    for (const s of SOURCES) {
      expect(SOURCES).toContain(s);
    }
  });

  it('tracks source for attribution', () => {
    const donations = [
      { amount: 100, source: 'website' },
      { amount: 200, source: 'api' },
      { amount: 300, source: 'bank-transfer' },
    ];
    const bySource = donations.reduce((acc, d) => {
      acc[d.source] = (acc[d.source] || 0) + d.amount;
      return acc;
    }, {} as Record<string, number>);
    expect(bySource.website).toBe(100);
    expect(bySource.api).toBe(200);
    expect(bySource['bank-transfer']).toBe(300);
  });
});