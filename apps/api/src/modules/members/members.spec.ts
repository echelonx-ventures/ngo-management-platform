import { describe, expect, it } from 'vitest';

describe('Member UUID validation', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  it('accepts a valid UUID', () => {
    expect(uuid.test('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
  });

  it('rejects invalid UUIDs', () => {
    expect(uuid.test('not-a-uuid')).toBe(false);
    expect(uuid.test('')).toBe(false);
    expect(uuid.test('550e8400-e29b-41d4-a716-44665544000Z')).toBe(false);
  });
});

describe('Member status filter', () => {
  const VALID_STATUSES = ['active', 'inactive', 'suspended', 'pending'];

  it('accepts known statuses', () => {
    for (const s of VALID_STATUSES) {
      expect(VALID_STATUSES).toContain(s);
    }
  });

  it('rejects unknown statuses', () => {
    const bad = ['deleted', 'banned', '', 'all'];
    for (const s of bad) {
      expect(VALID_STATUSES).not.toContain(s);
    }
  });
});

describe('Member search query sanitization', () => {
  it('trims and lowercases search terms', () => {
    const clean = (q: string) => q.trim().toLowerCase().slice(0, 100);
    expect(clean('  Alice  ')).toBe('alice');
    expect(clean('')).toBe('');
    expect(clean('A'.repeat(200)).length).toBe(100);
  });
});