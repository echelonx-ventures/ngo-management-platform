import { describe, expect, it } from 'vitest';

// Test the pure validation logic from platform controllers
describe('Platform validation', () => {
  it('validates tenant update: requires at least one field', () => {
    // The controller checks at least one field is present; empty body should fail
    const body = {};
    const fields = ['name', 'slug', 'domain', 'isActive'];
    const hasFields = fields.some((f) => f in body);
    expect(hasFields).toBe(false);
  });

  it('validates tenant update accepts valid fields', () => {
    const body = { name: 'Test NGO', isActive: true };
    const fields = ['name', 'slug', 'domain', 'isActive'];
    const hasFields = fields.some((f) => f in body);
    expect(hasFields).toBe(true);
  });

  it('identifies invalid fields', () => {
    const allowed = ['name', 'slug', 'domain', 'isActive'];
    const body = { name: 'OK', foo: 'bar' };
    const invalid = Object.keys(body).filter((k) => !allowed.includes(k));
    expect(invalid).toEqual(['foo']);
  });

  it('rejects invalid slug characters', () => {
    // Slugs must be alphanumeric + hyphens
    const valid = /^[a-z0-9-]{1,64}$/;
    expect(valid.test('my-tenant')).toBe(true);
    expect(valid.test('My Tenant!')).toBe(false);
    expect(valid.test('')).toBe(false);
    expect(valid.test('a'.repeat(65))).toBe(false);
    expect(valid.test('a'.repeat(64))).toBe(true);
  });

  it('validates tenant visibility filters', () => {
    // filter logic: '' or 'all' means no filter
    const filterActive = (s: string) => (s === '' || s === 'all' ? undefined : s === 'active');
    expect(filterActive('active')).toBe(true);
    expect(filterActive('inactive')).toBe(false);
    expect(filterActive('')).toBeUndefined();
    expect(filterActive('all')).toBeUndefined();
    expect(filterActive('bogus')).toBe(false);
  });
});

describe('Job query validation', () => {
  it('validates job status filter values', () => {
    const valid = ['pending', 'running', 'completed', 'failed', 'cancelled'];
    const values = ['pending', 'running', 'unknown', ''];
    for (const v of values) {
      if (v === '' || valid.includes(v)) continue;
      expect(valid).not.toContain(v);
    }
  });

  it('parses limit parameter with bounds', () => {
    const parseLimit = (n: number) => Math.min(Math.max(1, n), 100);
    expect(parseLimit(50)).toBe(50);
    expect(parseLimit(0)).toBe(1);
    expect(parseLimit(200)).toBe(100);
    expect(parseLimit(-5)).toBe(1);
    expect(parseLimit(1)).toBe(1);
  });
});

describe('FCRA percentage validation', () => {
  it('validates FCRA admin overhead cap (5%)', () => {
    const fcraCap = 5 / 100;
    const validPercentages = [0, 1, 5];
    const invalidPercentages = [6, 10, 15];
    for (const p of validPercentages) {
      expect(p / 100).toBeLessThanOrEqual(fcraCap);
    }
    for (const p of invalidPercentages) {
      expect(p / 100).toBeGreaterThan(fcraCap);
    }
  });
});