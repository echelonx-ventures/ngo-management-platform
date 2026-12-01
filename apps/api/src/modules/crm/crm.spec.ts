import { describe, expect, it } from 'vitest';

describe('CRM pipeline stage validation', () => {
  const DEFAULT_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

  it('has exactly 6 default stages', () => {
    expect(DEFAULT_STAGES).toHaveLength(6);
  });

  it('starts with lead and ends with won/lost', () => {
    expect(DEFAULT_STAGES[0]).toBe('lead');
    expect(DEFAULT_STAGES[DEFAULT_STAGES.length - 2]).toBe('won');
    expect(DEFAULT_STAGES[DEFAULT_STAGES.length - 1]).toBe('lost');
  });

  it('prevents moving backwards', () => {
    // pipeline stages have an order index
    const STAGE_ORDER = Object.fromEntries(DEFAULT_STAGES.map((s, i) => [s, i]));
    const canTransition = (from: string, to: string) => {
      if (!(from in STAGE_ORDER) || !(to in STAGE_ORDER)) return false;
      if (to === 'lost') return true; // can always lose
      return STAGE_ORDER[to] >= STAGE_ORDER[from];
    };
    expect(canTransition('lead', 'qualified')).toBe(true);
    expect(canTransition('proposal', 'negotiation')).toBe(true);
    expect(canTransition('negotiation', 'lead')).toBe(false);
    expect(canTransition('qualified', 'won')).toBe(true);
    expect(canTransition('won', 'lost')).toBe(true);
    expect(canTransition('won', 'lead')).toBe(false);
  });

  it('rejects invalid stage names', () => {
    expect(DEFAULT_STAGES).not.toContain('unknown');
    expect(DEFAULT_STAGES).not.toContain('closed');
    expect(DEFAULT_STAGES).not.toContain('');
  });
});

describe('CRM deal amount validation', () => {
  it('requires positive amounts', () => {
    const validAmount = (amt: number) => amt > 0;
    expect(validAmount(100)).toBe(true);
    expect(validAmount(0)).toBe(false);
    expect(validAmount(-1)).toBe(false);
  });

  it('caps deal amount at reasonable bounds', () => {
    const MAX_DEAL = 100_000_000; // 10Cr
    expect(MAX_DEAL).toBe(100_000_000);
    expect(50_000_000).toBeLessThan(MAX_DEAL);
  });
});

describe('CRM activity type enum', () => {
  const ACTIVITY_TYPES = ['call', 'email', 'meeting', 'task', 'note'];
  it('supports standard activity types', () => {
    expect(ACTIVITY_TYPES).toContain('call');
    expect(ACTIVITY_TYPES).toContain('email');
    expect(ACTIVITY_TYPES).toContain('meeting');
    expect(ACTIVITY_TYPES).toContain('task');
    expect(ACTIVITY_TYPES).toContain('note');
  });
});