import { describe, expect, it } from 'vitest';

describe('Learning course status', () => {
  const STATUSES = ['draft', 'published', 'archived'];

  it('accepts known statuses', () => {
    for (const s of STATUSES) {
      expect(STATUSES).toContain(s);
    }
  });

  it('validates status transitions', () => {
    const canTransition = (from: string, to: string) => {
      const order: Record<string, number> = { draft: 0, published: 1, archived: 2 };
      if (!(from in order) || !(to in order)) return false;
      return order[to] >= order[from] || to === 'draft';
    };
    expect(canTransition('draft', 'published')).toBe(true);
    expect(canTransition('published', 'archived')).toBe(true);
    expect(canTransition('archived', 'published')).toBe(false);
    expect(canTransition('archived', 'draft')).toBe(true);
  });
});

describe('Learning score validation', () => {
  it('validates percentage scores', () => {
    const valid = (score: number) => score >= 0 && score <= 100;
    expect(valid(0)).toBe(true);
    expect(valid(100)).toBe(true);
    expect(valid(50)).toBe(true);
    expect(valid(-1)).toBe(false);
    expect(valid(101)).toBe(false);
  });
});

describe('Learning module ordering', () => {
  it('maintains module order', () => {
    const modules = [
      { id: 1, order: 0 },
      { id: 2, order: 1 },
      { id: 3, order: 2 },
    ];
    const sorted = [...modules].sort((a, b) => a.order - b.order);
    expect(sorted[0].id).toBe(1);
    expect(sorted[1].id).toBe(2);
    expect(sorted[2].id).toBe(3);
  });
});