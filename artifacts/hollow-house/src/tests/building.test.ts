import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { loadGame, saveGame, serialize } from '../core/SaveManager';
import { objectState } from '../render/ObjectArt';
import { buildFurnishingForFixture, run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

function startProjectFromWorkbench(game: GameState, objectId: string): boolean {
  const object = game.registry.get(objectId)!;
  const option = game.interact(game.registry.get('workbench')!).options
    .find((entry) => entry.label.startsWith(`${object.name} (`));
  if (!option || option.disabled) return false;
  option.run();
  return true;
}

describe('workbench furnishing construction', () => {
  it('starts a furnishing plan at the workbench and requires survivor construction work', () => {
    const game = new GameState();
    const woodBefore = game.resources.shared('wood');
    const clothBefore = game.resources.shared('cloth');
    const messages: string[] = [];
    game.bus.on('MessageEvent', ({ text }) => messages.push(text));
    const workbench = game.interact(game.registry.get('workbench')!);
    expect(workbench.options.some((option) => option.label.includes('Old guitar (5 wood, 1 cloth)'))).toBe(true);
    for (const plan of game.homestead.plans().filter((entry) => entry.furnishingId))
      expect(workbench.options.some((option) => option.label.startsWith(`${plan.name} (`) || option.label.startsWith(`${plan.name} ·`))).toBe(true);
    expect(startProjectFromWorkbench(game, 'guitar')).toBe(true);
    expect(messages.at(-1)).toContain('assign a survivor a Construct task');

    const guitar = game.registry.get('guitar')!;
    expect(guitar.built).toBe(false);
    expect(guitar.metadata.constructionStarted).toBe(true);
    expect(guitar.isInteractable).toBe(true);
    expect(objectState(guitar, game.clock.currentDay, undefined)).toMatch(/^worksite-/);
    expect(game.grid.isWalkable(guitar.tile.x, guitar.tile.y)).toBe(false);
    expect(game.resources.shared('wood')).toBe(woodBefore - 5);
    expect(game.resources.shared('cloth')).toBe(clothBefore - 1);
    expect(game.availableEntertainment('mike').some((activity) => activity.objectId === 'guitar')).toBe(false);
    expect(game.taskTargets('mike')).toContainEqual({ type: 'CONSTRUCT', targetObjectId: 'guitar' });
    expect(game.taskTargets('mike')).not.toContainEqual({ type: 'BUILD', targetObjectId: 'guitar' });
    const assignMike = game.interact(guitar).options.find((option) => option.label === 'Ask Mike to build');
    expect(assignMike?.disabled).not.toBe(true);
    assignMike!.run();
    expect(game.buildableEntertainment().find((item) => item.id === 'guitar')).toMatchObject({
      planned: true,
      built: false,
    });
    const task = game.tasks.activeFor('mike')!;
    run(game, 2);
    expect(guitar.built).toBe(false);
    expect(task.progress).toBeLessThan(task.requiredProgress);
    run(game, 90);
    expect(task.status).toBe('COMPLETED');
    expect(guitar.built).toBe(true);
    expect(guitar.metadata.constructionStarted).toBe(false);
    expect(game.availableEntertainment('mike').some((activity) => activity.objectId === 'guitar')).toBe(true);
    expect(game.furniturePlacement).toBeNull();
  });

  it('keeps workbench plans in their assigned room and saves ongoing construction', () => {
    const game = new GameState();
    const plan = game.homestead.plans().find((entry) => entry.furnishingId === 'drawing_desk')!;
    const tile = game.homestead.findBuildTile(plan)!;
    expect(game.homestead.canPlaceAt(plan, { x: 18, y: 12 })).toBe(false);
    expect(startProjectFromWorkbench(game, 'drawing_desk')).toBe(true);
    const desk = game.registry.get('drawing_desk')!;
    expect(desk.tile).toEqual(tile);
    expect(game.assign('mike', 'CONSTRUCT', 'drawing_desk')).toBeNull();
    run(game, 12);

    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const restored = loadGame(storage)!;
    expect(serialize(restored)).toEqual(serialize(game));
    expect(restored.registry.get('drawing_desk')!.tile).toEqual(desk.tile);
    expect(restored.registry.get('drawing_desk')!.metadata.constructionStarted).toBe(true);
    expect(restored.tasks.activeFor('mike')?.type).toBe('CONSTRUCT');
    expect(Number(restored.registry.get('drawing_desk')!.metadata.progress)).toBeGreaterThan(0);
    expect(restored.grid.isWalkable(desk.tile.x, desk.tile.y)).toBe(false);
  });

  it('moves a finished furnishing without charging again and saves its new position', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'guitar', { x: 18, y: 12 })).toBe(true);
    const guitar = game.registry.get('guitar')!;
    const woodAfterBuild = game.resources.shared('wood');
    const clothAfterBuild = game.resources.shared('cloth');

    expect(game.beginFurnitureMove('guitar')).toBe(true);
    expect(game.furniturePlacement).toMatchObject({ objectId: 'guitar', mode: 'move', valid: true });
    expect(game.updateFurniturePlacement({ x: 13, y: 11 })).toMatchObject({
      mode: 'move',
      valid: false,
    });
    expect(game.updateFurniturePlacement({ x: 18, y: 14 })).toMatchObject({
      mode: 'move',
      valid: true,
    });
    expect(game.placeFurniture({ x: 18, y: 14 })).toBeNull();

    expect(guitar.tile).toEqual({ x: 18, y: 14 });
    expect(guitar.built).toBe(true);
    expect(guitar.metadata.constructionStarted).toBe(false);
    expect(game.grid.isWalkable(18, 12)).toBe(true);
    expect(game.grid.get(18, 14)?.blockingObjectId).toBe('guitar');
    expect(game.resources.shared('wood')).toBe(woodAfterBuild);
    expect(game.resources.shared('cloth')).toBe(clothAfterBuild);

    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const restored = loadGame(storage)!;
    expect(restored.registry.get('guitar')!.tile).toEqual({ x: 18, y: 14 });
    expect(restored.registry.get('guitar')!.built).toBe(true);
    expect(restored.grid.get(18, 14)?.blockingObjectId).toBe('guitar');
  });

  it('does not let players move furnishings before construction is complete', () => {
    const game = new GameState();
    expect(game.beginFurnitureMove('guitar')).toBe(false);
    expect(startProjectFromWorkbench(game, 'guitar')).toBe(true);
    expect(game.beginFurnitureMove('guitar')).toBe(false);
    expect(game.registry.get('guitar')!.metadata.constructionStarted).toBe(true);
  });
});
