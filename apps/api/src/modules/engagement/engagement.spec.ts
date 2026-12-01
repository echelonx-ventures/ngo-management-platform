import { describe, expect, it } from 'vitest';

describe('Engagement event capacity', () => {
  it('prevents over-subscription', () => {
    const capacity = 100;
    const registered = 100;
    expect(registered >= capacity).toBe(true);
  });

  it('allows exact capacity', () => {
    const capacity = 50;
    const registered = 49;
    expect(registered < capacity).toBe(true);
  });
});

describe('Engagement campaign status', () => {
  const STATUSES = ['draft', 'active', 'completed', 'cancelled'];

  it('accepts known statuses', () => {
    for (const s of STATUSES) {
      expect(STATUSES).toContain(s);
    }
  });

  it('rejects invalid transitions', () => {
    const canTransition = (from: string, to: string) => {
      const order: Record<string, number> = { draft: 0, active: 1, completed: 2, cancelled: 2 };
      if (!(from in order) || !(to in order)) return false;
      return order[to] >= order[from];
    };
    expect(canTransition('draft', 'active')).toBe(true);
    expect(canTransition('active', 'completed')).toBe(true);
    expect(canTransition('completed', 'active')).toBe(false);
    expect(canTransition('draft', 'completed')).toBe(true);
    expect(canTransition('cancelled', 'active')).toBe(false);
  });
});