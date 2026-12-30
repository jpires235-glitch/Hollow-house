import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { buildFurnishingForFixture } from './helpers';

describe('household progression and wellbeing', () => {
  it('shows a derived homestead level, room facilities, beds, and wellbeing factors', () => {
    const game = new GameState();
    const snapshot = game.household.snapshot();
    expect(snapshot.homesteadLevel).toBeGreaterThanOrEqual(1);
    expect(snapshot.homesteadTitle).toBeTruthy();
    expect(snapshot.functionalRooms).toBe(6);
    expect(snapshot.totalRooms).toBe(6);
    expect(snapshot.availableBeds).toBe(3);
    expect(snapshot.wellbeing).toBeGreaterThanOrEqual(0);
    expect(snapshot.wellbeing).toBeLessThanOrEqual(100);
    expect(snapshot.factors.map((factor) => factor.id)).toEqual([
      'food', 'rest', 'morale', 'safety', 'social', 'recreation', 'housing',
    ]);
  });

  it('reports urgent needs and improves development when a hobby furnishing is built', () => {
    const game = new GameState();
    const before = game.household.snapshot();
    expect(buildFurnishingForFixture(game, 'guitar', { x: 18, y: 12 })).toBe(true);
    const afterBuild = game.household.snapshot();
    expect(afterBuild.homesteadScore).toBeGreaterThan(before.homesteadScore);

    for (const survivor of game.survivors) {
      survivor.data.hunger = 5;
      survivor.data.energy = 5;
      survivor.data.morale = 5;
      survivor.data.boredom.boredom = 95;
      for (const other of Object.keys(survivor.data.relationships)) survivor.data.relationships[other] = 0;
    }
    game.resources.player.items.food = 0;
    game.door.durability = 0;
    for (const object of game.registry.all())
      if (object.objectType === 'Damaged') object.durability = 0;
    const strained = game.household.snapshot();
    expect(strained.wellbeing).toBeLessThan(before.wellbeing);
    expect(strained.issues.length).toBeGreaterThanOrEqual(5);
    expect(strained.functionalRooms).toBe(5);
  });
});
