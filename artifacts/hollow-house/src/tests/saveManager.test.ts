import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { loadGame, saveGame, serialize, validateSave } from '../core/SaveManager';
import { run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('saving', () => {
  it('round-trips a game in the middle of an attack', () => {
    const g = new GameState();
    g.assign('mike', 'REPAIR', 'broken_chair');
    g.assign('sarah', 'RESEARCH', 'reading_desk');
    run(g, 20);
    g.startAttack();
    run(g, 8);
    const store = memory();
    expect(saveGame(g, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(serialize(loaded)).toEqual(serialize(g));
    expect(loaded.ghost).not.toBeNull();
    run(loaded, 5);
  });
  it('preserves survivor memories and accepts older saves without them', () => {
    const game = new GameState();
    game.bus.emit('EntertainmentCompleted', {
      survivorId: 'mike',
      objectId: 'playing_cards',
      hobby: 'games',
      partnerId: 'sarah',
    });
    const store = memory();
    expect(saveGame(game, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(loaded.survivor('mike').data.memories).toEqual(game.survivor('mike').data.memories);
    expect(loaded.survivor('sarah').data.memories).toEqual(game.survivor('sarah').data.memories);

    const legacy = serialize(new GameState());
    for (const survivor of legacy.survivors) delete (survivor as Partial<typeof survivor>).memories;
    store.setItem('hollow-house-save', JSON.stringify(legacy));
    const oldSave = loadGame(store);
    expect(oldSave).not.toBeNull();
    expect(oldSave!.survivor('mike').data.memories).toEqual([]);
  });
  it('loads saves without skill progress and book copy counts', () => {
    const legacy = serialize(new GameState());
    for (const survivor of legacy.survivors) delete (survivor as Partial<typeof survivor>).skillProgress;
    delete legacy.research.copies;
    const store = memory();
    store.setItem('hollow-house-save', JSON.stringify(legacy));

    const loaded = loadGame(store);
    expect(loaded).not.toBeNull();
    expect(loaded!.survivor('mike').data.skillProgress).toEqual({
      construction: 0, combat: 0, farming: 0, research: 0,
    });
    expect(loaded!.research.copyCount('home_repair_manual')).toBe(1);
  });
  it('persists earned skill progress and collected book copies', () => {
    const game = new GameState();
    game.survivor('mike').data.skillProgress.construction = 75;
    game.research.discover('pantry_recipe_book');
    game.research.discover('pantry_recipe_book');
    const store = memory();

    expect(saveGame(game, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(loaded.survivor('mike').data.skillProgress.construction).toBe(75);
    expect(loaded.research.copyCount('pantry_recipe_book')).toBe(2);
    expect(loaded.research.percent('pantry_recipe_book')).toBe(20);
  });
  it('loads expanded survivor histories without truncating older milestones', () => {
    const game = new GameState();
    game.survivor('mike').data.memories = Array.from({ length: 12 }, (_, index) => ({
      kind: 'homestead_project' as const,
      day: index + 1,
      minute: 0,
      text: `Finished project ${index + 1}.`,
      relatedSurvivorId: null,
    }));
    const store = memory();

    expect(validateSave(serialize(game))).toBe(true);
    expect(saveGame(game, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(loaded.survivor('mike').data.memories).toEqual(game.survivor('mike').data.memories);
  });
  it('rejects bad data', () => {
    expect(validateSave(null)).toBe(false);
    expect(validateSave({ version: 99 })).toBe(false);
    const store = memory();
    store.setItem('hollow-house-save', '{nope');
    expect(loadGame(store)).toBeNull();
  });
  it('loads version-one saves that predate movable furniture tiles', () => {
    const legacy = serialize(new GameState());
    for (const object of legacy.objects) delete object.tile;
    delete legacy.pets;
    const store = memory();
    store.setItem('hollow-house-save', JSON.stringify(legacy));
    const loaded = loadGame(store);
    expect(loaded).not.toBeNull();
    expect(loaded!.registry.get('guitar')!.tile).toEqual({ x: 17, y: 12 });
  });
  it('moves old expedition loot to the new distant sites and frees blocked actors', () => {
    const legacy = serialize(new GameState());
    legacy.objects.find((object) => object.id === 'library_supply_crate')!.tile = { x: 39, y: 25 };
    legacy.player.position = { x: (34 + 0.5) * 32, y: (29 + 0.5) * 32 };
    const store = memory();
    store.setItem('hollow-house-save', JSON.stringify(legacy));

    const loaded = loadGame(store)!;
    expect(loaded.registry.get('library_supply_crate')!.tile).toEqual({ x: 59, y: 43 });
    const tile = { x: Math.floor(loaded.player.position.x / 32), y: Math.floor(loaded.player.position.y / 32) };
    expect(loaded.grid.isWalkable(tile.x, tile.y)).toBe(true);
  });
});
