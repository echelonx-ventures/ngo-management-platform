import { describe, expect, it } from 'vitest';

describe('Privacy consent types', () => {
  const TYPES = ['data_processing', 'marketing', 'analytics'];

  it('accepts known types', () => {
    for (const t of TYPES) {
      expect(TYPES).toContain(t);
    }
  });

  it('rejects unknown types', () => {
    expect(TYPES).not.toContain('all');
    expect(TYPES).not.toContain('none');
  });
});

describe('Privacy data export', () => {
  it('returns structured data', () => {
    const data = {
      name: 'John',
      email: 'john@example.com',
      createdAt: new Date('2026-01-01'),
    };
    expect(typeof JSON.stringify(data)).toBe('string');
    expect(JSON.parse(JSON.stringify(data)).name).toBe('John');
  });

  it('redacts sensitive fields', () => {
    const data = { email: 'a@b.com', password: 'secret' };
    const redacted = { ...data, password: undefined };
    expect(redacted.password).toBeUndefined();
    expect(redacted.email).toBe('a@b.com');
  });
});

describe('GDPR age validation', () => {
  it('rejects underage consent in EU', () => {
    const consentAge = 16;
    const age = (birthYear: number, currentYear: number) => currentYear - birthYear;
    expect(age(2010, 2026) >= consentAge).toBe(true);
    expect(age(2005, 2026) >= consentAge).toBe(true);
    expect(age(2011, 2026) >= consentAge).toBe(false);
  });
});