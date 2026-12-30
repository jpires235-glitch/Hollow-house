import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { loadGame, saveGame } from '../core/SaveManager';
import { buildFurnishingForFixture, run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('window garden crops', () => {
  it('plants, waters across days, harvests food, and saves crop state', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'house_garden', { x: 7, y: 4 })).toBe(true);
    const garden = game.registry.get('house_garden')!;
    expect(game.farming.plant(garden, 'carrot', game.resources)).toBe(true);
    expect(game.farming.water(garden, 1)).toBe(true);
    expect(game.farming.water(garden, 1)).toBe(false);
    expect(game.sleep()).toBe(true);
    expect(game.farming.stage(garden)).toBe('growing');

    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const restored = loadGame(storage)!;
    const restoredGarden = restored.registry.get('house_garden')!;
    expect(restored.farming.stage(restoredGarden)).toBe('growing');
    expect(restored.farming.water(restoredGarden, restored.clock.currentDay)).toBe(true);
    expect(restored.sleep()).toBe(true);
    expect(restored.farming.stage(restoredGarden)).toBe('ready');
    expect(restored.farming.harvest(restoredGarden, restored.resources)).toBe(4);
    expect(restored.resources.shared('food')).toBe(9);
    expect(restored.farming.stage(restoredGarden)).toBe('empty');
  });
});

describe('outdoor farming', () => {
  it('builds a yard plot and saves its crop through planting, watering, and harvest', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'outdoor_plot_1', { x: 2, y: 17 })).toBe(true);
    const plot = game.registry.get('outdoor_plot_1')!;
    expect(game.farming.isOutdoorPlot(plot)).toBe(true);
    expect(game.farming.plant(plot, 'beans', game.resources)).toBe(true);
    expect(game.farming.water(plot, game.clock.currentDay)).toBe(true);
    expect(game.farming.water(plot, game.clock.currentDay)).toBe(false);
    expect(game.sleep()).toBe(true);
    expect(game.farming.stage(plot)).toBe('growing');

    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const restored = loadGame(storage)!;
    const restoredPlot = restored.registry.get('outdoor_plot_1')!;
    expect(restoredPlot.tile).toEqual({ x: 2, y: 17 });
    expect(restored.farming.stage(restoredPlot)).toBe('growing');
    expect(restored.farming.water(restoredPlot, restored.clock.currentDay)).toBe(true);
    expect(restored.sleep()).toBe(true);
    expect(restored.farming.stage(restoredPlot)).toBe('growing');
    expect(restored.farming.water(restoredPlot, restored.clock.currentDay)).toBe(true);
    expect(restored.sleep()).toBe(true);
    expect(restored.farming.stage(restoredPlot)).toBe('ready');
    expect(restored.farming.harvest(restoredPlot, restored.resources)).toBe(5);
    expect(restored.farming.stage(restoredPlot)).toBe('empty');
  });

  it('lets survivors tend plots, pauses work during an attack, then completes and returns to routines', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'outdoor_plot_1', { x: 2, y: 17 })).toBe(true);
    const survivor = game.survivor('mike');
    survivor.data.respect = 100;
    expect(game.assign(survivor.id, 'FARM', 'outdoor_plot_1')).toMatch(/nothing to do/i);
    game.door.setOpen(true);
    expect(game.assign(survivor.id, 'FARM', 'outdoor_plot_1')).toBeNull();
    const task = game.tasks.activeFor(survivor.id)!;

    game.startAttack();
    expect(task.status).toBe('PAUSED');
    game.endAttack(false);
    run(game, 75);

    expect(task.status).toBe('COMPLETED');
    expect(game.farming.stage(game.registry.get('outdoor_plot_1')!)).toBe('planted');
    expect(survivor.data.currentTaskId).toBeNull();
    expect(survivor.action.id).not.toBe(`task:${task.id}`);
    expect(game.assign(survivor.id, 'FARM', 'outdoor_plot_1')).toMatch(/nothing to do/i);
  });
});
