import { describe, expect, it } from 'vitest';
import { GameState, type Menu } from '../core/GameState';
import { RECIPES } from '../data/items';
import { run } from './helpers';

const pick = (menu: Menu, label: RegExp) => {
  const option = menu.options.find((o) => label.test(o.label));
  expect(option, String(label)).toBeDefined();
  expect(option!.disabled, String(label)).toBeFalsy();
  return option!.run();
};

describe('house activities', () => {
  it('sleeps to the next morning and restores energy', () => {
    const g = new GameState();
    g.survivor('mike').data.energy = 10;
    g.player.health = 30;
    pick(g.interact(g.registry.get('bed_player')!), /Sleep/);
    expect([g.clock.currentDay, g.clock.currentMinute, g.player.health, g.survivor('mike').data.energy]).toEqual([2, 420, 100, 100]);
    run(g, 5);
  });
  it('crafts, unlocking recipes through research', () => {
    const g = new GameState();
    const barricade = RECIPES.find((r) => r.id === 'barricade')!;
    expect(g.interact(g.registry.get('workbench')!).options.find((o) => /barricade/i.test(o.label))!.disabled).toBe(true);
    pick(g.interact(g.registry.get('workbench')!), /Bandage/);
    expect(g.resources.player.count('bandage')).toBe(1);
    g.research.state.completed.push('home_repair_manual');
    expect(g.craft(barricade)).toBe(true);
    expect(g.door.bracing).toBe(40);
  });
  it('collects, stores and takes resources', () => {
    const g = new GameState();
    pick(g.interact(g.registry.get('woodpile')!), /Collect/);
    expect(g.resources.player.count('wood')).toBe(20);
    pick(g.interact(g.registry.get('chest')!), /Store 5 wood/);
    expect([g.resources.player.count('wood'), g.resources.storage.count('wood')]).toEqual([15, 5]);
    pick(g.interact(g.registry.get('chest')!), /Take 5 wood/);
    expect(g.resources.storage.count('wood')).toBe(0);
  });
  it('rewards a personal request once a day', () => {
    const g = new GameState();
    const mike = g.survivor('mike');
    const ask = pick(g.talk(mike), /Anything you need/)!;
    pick(ask, /Give 3 wood/);
    expect([mike.data.affection, mike.data.respect]).toEqual([18, 15]);
    expect(g.talk(mike).options.find((o) => /Request done/.test(o.label))!.disabled).toBe(true);
  });
  it('only costs respect when hunger is ignored repeatedly', () => {
    const g = new GameState();
    g.resources.player.items.food = 0;
    const mike = g.survivor('mike').data;
    mike.hunger = 5;
    run(g, 1);
    expect(mike.respect).toBe(15);
    run(g, 200);
    expect(mike.respect).toBe(12);
  });
});
