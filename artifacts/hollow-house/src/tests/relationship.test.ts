import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { RelationshipManager, respectTier } from '../simulation/RelationshipManager';

describe('relationships', () => {
  const sarah = () => new GameState().survivor('sarah').data;
  it('has respect thresholds', () => {
    expect([0, 19, 20, 40, 60, 80, 100].map(respectTier)).toEqual(['Basic requests only', 'Basic requests only', 'Simple cooperation', 'Regular work', 'Dangerous assignments', 'Advanced assignments', 'Trusted leader']);
  });
  it('keeps respect and affection independent and clamped', () => {
    const m = new RelationshipManager();
    const s = sarah();
    m.apply(s, 'protected');
    expect([s.respect, s.affection]).toEqual([40, 20]);
    m.apply(s, 'request_fulfilled');
    expect([s.respect, s.affection]).toEqual([40, 28]);
    for (let i = 0; i < 40; i++) m.apply(s, 'protected');
    expect(s.respect).toBe(100);
    for (let i = 0; i < 40; i++) m.apply(s, 'hunger_ignored');
    expect(s.respect).toBe(0);
    expect(s.affection).toBe(28);
  });
});
