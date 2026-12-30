import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { loadGame, saveGame, serialize } from '../core/SaveManager';
import { RECIPES } from '../data/items';
import { tileCenter } from '../ai/Steering';
import { WILDS_ROW } from '../config/Constants';
import { run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('homestead progression', () => {
  it('preserves the remaining part of a resource-pile stack without changing future stacks', () => {
    const game = new GameState();
    const pile = game.registry.get('hardware_metal_scrap')!;
    game.resources.player.capacity = game.resources.player.total + 1;
    game.interact(pile).options[0].run();
    expect(pile.metadata.remainingAmount).toBe(1);
    expect(pile.metadata.amount).toBe(2);

    game.resources.player.capacity = 120;
    game.interact(pile).options[0].run();
    expect(pile.metadata.stock).toBe(2);
    expect(pile.metadata.remainingAmount).toBeUndefined();
    expect(pile.metadata.amount).toBe(2);
  });

  it('fells a tree into collectable drops and restores the cleared land and drops', () => {
    const game = new GameState();
    const tree = game.registry.all().find((object) =>
      object.objectType === 'Tree' && object.metadata.kind === 'young' && object.tile.y >= WILDS_ROW)!;
    expect(game.grid.isWalkable(tree.tile.x, tree.tile.y)).toBe(false);

    expect(game.chopTree(tree.id)).toBe(true);
    expect(game.chopTree(tree.id)).toBe(true);
    expect(tree.metadata.cleared).toBe(true);
    expect(game.grid.isWalkable(tree.tile.x, tree.tile.y)).toBe(true);
    expect(game.registry.get(`drop_${tree.id}_logs`)?.metadata.item).toBe('log');
    expect(game.registry.get(`drop_${tree.id}_branches`)?.metadata.item).toBe('branch');

    game.homestead.setStockpileTarget('log', 6);
    const survivor = game.survivor('mike');
    survivor.data.respect = 50;
    const logPile = game.registry.get(`drop_${tree.id}_logs`)!;
    survivor.position = tileCenter({ x: logPile.tile.x, y: logPile.tile.y + 1 });
    expect(game.assign('mike', 'GATHER', logPile.id)).toBeNull();
    run(game, 45);
    expect(game.resources.storage.count('log')).toBe(2);
    expect(Number(logPile.metadata.stock)).toBe(0);

    const workTree = game.registry.all().find((object) =>
      object.objectType === 'Tree' && object.metadata.cleared !== true && object.tile.y >= WILDS_ROW &&
      game.grid.isWalkable(object.tile.x, object.tile.y + 1))!;
    survivor.position = tileCenter({ x: workTree.tile.x, y: workTree.tile.y + 1 });
    expect(game.assign('mike', 'CHOP', workTree.id)).toBeNull();
    run(game, 45);
    expect(workTree.metadata.cleared).toBe(true);
    expect(game.registry.get(`drop_${workTree.id}_logs`)).toBeDefined();

    const store = memory();
    expect(saveGame(game, store)).toBe(true);
    const restored = loadGame(store)!;
    expect(restored.grid.isWalkable(tree.tile.x, tree.tile.y)).toBe(true);
    expect(restored.registry.get(tree.id)?.metadata.cleared).toBe(true);
    expect(restored.registry.get(logPile.id)).toBeDefined();
    expect(restored.homestead.stockpileTargets.log).toBe(6);
    expect(serialize(restored)).toEqual(serialize(game));
  });

  it('discovers carpentry research, lets a survivor build a sawmill, then processes logs', () => {
    const game = new GameState();
    const bookCrate = game.registry.get('hardware_carpentry_book')!;
    game.interact(bookCrate).options[0].run();
    expect(game.research.isDiscovered('practical_carpentry')).toBe(true);

    expect(game.assign('sarah', 'RESEARCH', 'reading_desk', 'practical_carpentry')).toBeNull();
    run(game, 70);
    expect(game.research.isComplete('practical_carpentry')).toBe(true);

    game.resources.storage.add('log', 6);
    game.resources.storage.add('stone', 4);
    const plan = game.homestead.plan('sawmill')!;
    const tile = game.homestead.findBuildTile(plan)!;
    const site = game.homestead.startConstruction(plan.id, tile)!;
    expect(game.resources.storage.count('log')).toBe(0);
    expect(game.resources.storage.count('stone')).toBe(0);
    const mike = game.survivor('mike');
    mike.position = tileCenter({ x: site.tile.x, y: site.tile.y + site.h });
    expect(game.assign('mike', 'CONSTRUCT', site.id)).toBeNull();
    run(game, 20);
    expect(site.metadata.completed).toBe(false);
    expect(Number(site.metadata.progress)).toBeLessThan(plan.requiredWork);
    run(game, 110, () => { if (game.ghost) game.endAttack(false); });
    expect(site.metadata.completed).toBe(true);
    expect(game.grid.isWalkable(site.tile.x, site.tile.y)).toBe(false);

    game.resources.storage.add('log', 2);
    expect(game.processLogs(site.id)).toBe(true);
    expect(game.resources.storage.count('log')).toBe(0);
    expect(game.resources.storage.count('plank')).toBe(3);
  });

  it('builds a smokehouse and runs the researched preserve-to-porridge cooking chain', () => {
    const game = new GameState();
    const pantryRecipe = RECIPES.find((recipe) => recipe.id === 'preserve_food')!;
    const preserveSitePlan = game.homestead.plan('smokehouse')!;
    const emptyBuildTile = game.homestead.findBuildTile(preserveSitePlan)!;
    expect(game.craft(pantryRecipe)).toBe(false);
    expect(game.homestead.startConstruction(preserveSitePlan.id, emptyBuildTile)).toBeNull();

    game.interact(game.registry.get('hardware_carpentry_book')!).options[0].run();
    game.research.assign('practical_carpentry', 'sarah');
    game.research.advance('sarah', 5, 240);
    game.interact(game.registry.get('library_recipe_book')!).options[0].run();
    game.research.assign('pantry_recipe_book', 'sarah');
    game.research.advance('sarah', 5, 240);
    expect(game.research.isUnlocked('recipe_preserving')).toBe(true);
    expect(game.research.isUnlocked('recipe_pantry_meals')).toBe(true);

    game.resources.storage.add('plank', 4);
    game.resources.storage.add('stone', 3);
    game.resources.storage.add('branch', 4);
    const site = game.homestead.startConstruction(preserveSitePlan.id, emptyBuildTile)!;
    expect(game.homestead.addConstructionWork(site.id, preserveSitePlan.requiredWork)).toBe(true);
    expect(site.metadata.completed).toBe(true);

    game.resources.storage.add('food', 2);
    game.resources.storage.add('branch', 1);
    game.door.setOpen(true);
    const workMike = game.survivor('mike');
    const workTile = { x: site.tile.x, y: site.tile.y + site.h };
    workMike.position = tileCenter(workTile);
    workMike.data.position = workTile;
    const produceOption = game.interact(site).options.find((option) => /preserve provisions/i.test(option.label));
    expect(produceOption?.disabled).toBe(false);
    produceOption!.run();
    const productionTask = game.tasks.activeFor('mike')!;
    expect(productionTask).toMatchObject({ type: 'PRODUCE', recipeId: 'preserve_food', requiredProgress: 120 });
    expect(game.resources.shared('preserved_food')).toBe(0);

    const saved = memory();
    expect(saveGame(game, saved)).toBe(true);
    const restored = loadGame(saved)!;
    expect(restored.tasks.activeFor('mike')?.recipeId).toBe('preserve_food');
    expect(restored.registry.get(site.id)?.metadata.completed).toBe(true);
    run(restored, 55);
    expect(restored.tasks.activeFor('mike')).toBeNull();
    expect(restored.resources.shared('preserved_food')).toBe(2);

    restored.resources.storage.add('food', 1);
    restored.survivor('sarah').data.respect = 50;
    restored.survivor('sarah').position = tileCenter({ x: 3, y: 3 });
    const cookOption = restored.interact(restored.registry.get('stove')!).options
      .find((option) => /Ask Sarah.*pantry porridge/i.test(option.label));
    expect(cookOption?.disabled).toBe(false);
    cookOption!.run();
    const cookingTask = restored.tasks.activeFor('sarah')!;
    expect(cookingTask).toMatchObject({ type: 'COOK', recipeId: 'pantry_porridge', requiredProgress: 100 });
    run(restored, 55);
    expect(restored.tasks.activeFor('sarah')).toBeNull();
    expect(restored.resources.shared('porridge')).toBe(1);
    expect(restored.resources.shared('preserved_food')).toBe(1);

    const mike = restored.survivor('mike').data;
    mike.hunger = 30;
    mike.morale = 50;
    expect(restored.useItem('porridge')).toBe(true);
    expect(mike.hunger).toBe(75);
    expect(mike.morale).toBe(58);

    restored.resources.storage.add('food', 3);
    const stewOption = restored.interact(restored.registry.get('stove')!).options
      .find((option) => /Ask Sarah.*hearty stew/i.test(option.label));
    expect(stewOption?.disabled).toBe(false);
    stewOption!.run();
    expect(restored.tasks.activeFor('sarah')?.recipeId).toBe('stew');
    run(restored, 110);
    expect(restored.resources.shared('stew')).toBe(1);
    mike.morale = 50;
    expect(restored.useItem('stew')).toBe(true);
    expect(mike.hunger).toBe(100);
    expect(mike.morale).toBe(70);
  });
});
