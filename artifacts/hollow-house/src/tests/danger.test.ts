import { describe, expect, it } from 'vitest';
import { TILE } from '../config/Constants';
import { tileCenter } from '../ai/Steering';
import { HAND_TORCH, HAUNTS } from '../data/danger';
import { GameState } from '../core/GameState';
import { distance } from '../core/types';
import { loadGame, saveGame } from '../core/SaveManager';
import { run } from './helpers';

const out = (x = 24, y = 23) => {
  const g = new GameState();
  g.player.position = tileCenter({ x, y });
  return g;
};

describe('the dark', () => {
  it('has more, faster ghosts at night', () => {
    const g = new GameState();
    const day = g.wisps.length;
    expect(day).toBeGreaterThanOrEqual(10);
    g.clock.currentMinute = 20 * 60;
    run(g, 0.1);
    expect(g.wisps.length).toBeGreaterThan(day + 5);
    expect(g.wisps[0].ghost.speed).toBeGreaterThan(90);
  });
  it('concentrates daytime ghosts around the library search rooms', () => {
    const g = new GameState();
    const aroundLibrary = g.wisps.filter(({ home }) =>
      home.x >= 56 && home.x < 68 && home.y >= 41 && home.y < 55);
    expect(aroundLibrary.length).toBeGreaterThanOrEqual(6);
    expect(HAUNTS.filter(({ x, y }) => !g.grid.isWalkable(x, y))).toEqual([]);
  });
  it('warns before prolonged ruin visits add ghosts and saves the new pressure stage', () => {
    const g = out(59, 43);
    g.player.health = 1000;
    const warnings: string[] = [];
    g.bus.on('MessageEvent', ({ text }) => warnings.push(text));
    const before = g.wisps.length;

    run(g, 45, () => { g.player.position = tileCenter({ x: 59, y: 43 }); });
    expect(g.daily.ruin_pressure_abandoned_library).toBeUndefined();
    expect(warnings.some((text) => text.includes('Something stirs in abandoned library'))).toBe(true);

    run(g, 15, () => { g.player.position = tileCenter({ x: 59, y: 43 }); });
    expect(g.daily.ruin_pressure_abandoned_library).toBe(1);
    expect(g.wisps.length).toBe(before + 2);
    expect(warnings.some((text) => text.includes('Ghosts are converging on abandoned library'))).toBe(true);

    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    expect(saveGame(g, storage)).toBe(true);
    const loaded = loadGame(storage)!;
    expect(loaded.daily.ruin_pressure_abandoned_library).toBe(1);
    expect(loaded.wisps.length).toBe(before + 2);

    run(g, 60, () => { g.player.position = tileCenter({ x: 59, y: 43 }); });
    expect(g.daily.ruin_pressure_abandoned_library).toBe(2);
    expect(g.wisps.length).toBe(before + 4);
    expect(warnings.some((text) => text.includes('Ghosts are converging on abandoned library'))).toBe(true);

    const pressureWisp = g.wisps.find(({ index }) => HAUNTS[index].pressure?.region === 'abandoned_library')!;
    g.player.position = pressureWisp.ghost.position;
    g.player.torchTime = HAND_TORCH.seconds;
    run(g, 0.1);
    expect(pressureWisp.ghost.behaviorState).toBe('RETREAT');
  });
  it('knocks out someone who lingers, taking the haul but not what they brought', () => {
    const g = out(5, 26);
    const pile = g.registry.get('forest_logs')!;
    const menu = g.interact(pile);
    menu.options[0].run();
    expect(g.haul).toEqual({ wood: 5 });
    run(g, 25);
    expect(g.clock.currentDay).toBe(2);
    expect(g.resources.player.count('wood')).toBe(15);
    expect(g.haul).toEqual({});
  });
  it('banks the haul once you are indoors', () => {
    const g = out(5, 26);
    g.interact(g.registry.get('forest_logs')!).options[0].run();
    g.player.position = tileCenter({ x: 24, y: 12 });
    run(g, 0.1);
    expect([g.haul, g.resources.player.count('wood')]).toEqual([{}, 20]);
  });
  it('lets a hand torch hold ghosts back until it burns out', () => {
    const g = out();
    expect(g.useItem('handtorch')).toBe(true);
    run(g, HAND_TORCH.seconds - 2);
    expect(g.player.health).toBe(100);
    run(g, 0.1);
    // A cornered ghost may be close, but it cowers instead of attacking.
    for (const { ghost } of g.wisps)
      if (distance(ghost.position, g.player.position) < TILE * 3) expect(ghost.behaviorState).toBe('RETREAT');
    run(g, 30);
    expect(g.player.health).toBeLessThan(100);
  });
  it('keeps ghosts out of the house and away from a lit torch', () => {
    const g = new GameState();
    g.door.setOpen(true);
    g.research.state.completed.push('ancient_torch_guide');
    Object.assign(g.resources.player.items, { crystal: 3, essence: 2 });
    expect(g.restoreTorch()).toBe(true);
    g.player.position = tileCenter({ x: 23, y: 17 });
    run(g, 20);
    expect(g.player.health).toBe(100);
    expect(g.wisps.every((w) => w.ghost.position.y >= 16 * TILE)).toBe(true);
  });
});
