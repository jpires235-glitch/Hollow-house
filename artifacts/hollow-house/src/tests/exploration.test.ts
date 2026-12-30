import { describe, expect, it } from 'vitest';
import { findPath } from '../ai/Pathfinding';
import { tileCenter } from '../ai/Steering';
import { TILE } from '../config/Constants';
import { HAUNTS } from '../data/danger';
import { TORCH_COST } from '../data/items';
import { GameState } from '../core/GameState';
import { loadGame, saveGame } from '../core/SaveManager';
import { recentMemoryLines } from '../ui/SurvivorManagementPanel';
import { RUIN_DRESSING } from '../world/RuinDressing';
import { HOUSE_LAYOUT } from '../world/TileMap';
import { run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('exploration', () => {
  it('can walk from the porch to every resource, once the front door is open', () => {
    const g = new GameState();
    g.door.setOpen(true);
    for (const o of g.registry.all().filter((x) => x.objectType === 'ResourcePile' && x.tile.y >= 20)) {
      const beside = g.grid.nearestWalkable({ x: o.tile.x, y: o.tile.y + 1 })!;
      expect(findPath({ x: 24, y: 14 }, beside, g.grid).length, o.id).toBeGreaterThan(0);
    }
  });
  it('yields enough in one day to relight the torch', () => {
    const g = new GameState();
    for (const [item, need] of Object.entries(TORCH_COST)) {
      if (item === 'essence') continue;
      const total = g.registry.all().filter((o) => o.objectType === 'ResourcePile' && o.metadata.item === item)
        .reduce((n, o) => n + Number(o.metadata.amount) * Number(o.metadata.stock), 0);
      expect(total, item).toBeGreaterThanOrEqual(need);
    }
    expect(g.wisps.length).toBeGreaterThanOrEqual(TORCH_COST.essence);
  });
  it('lets the player banish a roaming ghost for essence, until the next day', () => {
    const g = new GameState();
    const { ghost } = g.wisps[0];
    const before = g.wisps.length;
    for (let i = 0; i < 5 && g.wisps.length === before; i++) {
      g.player.position = { x: ghost.position.x, y: ghost.position.y + 30 };
      g.player.facing = 'up';
      g.player.attackCooldown = 0;
      g.player.stamina = 100;
      g.playerAttack();
    }
    expect([g.wisps.length, g.resources.player.count('essence')]).toEqual([before - 1, 1]);
    const store = memory();
    saveGame(g, store);
    expect(loadGame(store)!.wisps.length).toBe(before - 1);
    g.sleep();
    expect(g.wisps.length).toBe(before);
  });
  it('has roaming ghosts that hurt nearby explorers', () => {
    const g = new GameState();
    g.player.position = tileCenter({ x: 24, y: 23 });
    run(g, 6);
    expect(g.player.health).toBeLessThan(100);
  });
  it('needs research and materials, then stays lit after loading', () => {
    const g = new GameState();
    Object.assign(g.resources.player.items, TORCH_COST);
    expect(g.restoreTorch()).toBe(false);
    g.research.state.completed.push('ancient_torch_guide');
    expect(g.restoreTorch()).toBe(true);
    expect(g.resources.player.count('crystal')).toBe(0);
    const store = memory();
    saveGame(g, store);
    const loaded = loadGame(store)!;
    expect(loaded.torchLit).toBe(true);
    loaded.startAttack();
    expect(loaded.ghost!.maxHealth).toBe(30);
  });
  it('connects the abandoned library to the porch by a walkable route', () => {
    const g = new GameState();
    g.door.setOpen(true);
    expect(findPath({ x: 24, y: 14 }, { x: 59, y: 43 }, g.grid).length).toBeGreaterThan(0);
    g.player.position = tileCenter({ x: 59, y: 43 });
    expect(g.currentRegion.id).toBe('abandoned_library');
    expect(g.registry.all().filter((o) => o.objectType === 'SearchContainer' && o.id.startsWith('library_'))).toHaveLength(8);
  });
  it('places ruined landmarks far apart along walkable trails', () => {
    const g = new GameState();
    g.door.setOpen(true);
    const porch = { x: 24, y: 14 };
    const store = findPath(porch, { x: 34, y: 34 }, g.grid);
    const library = findPath(porch, { x: 56, y: 48 }, g.grid);
    const chapel = findPath(porch, { x: 34, y: 63 }, g.grid);
    expect(store.length).toBeGreaterThan(20);
    expect(library.length).toBeGreaterThan(store.length);
    expect(chapel.length).toBeGreaterThan(store.length);
    g.player.position = tileCenter({ x: 36, y: 35 });
    expect(g.currentRegion.id).toBe('hardware_store');
    g.player.position = tileCenter({ x: 57, y: 48 });
    expect(g.currentRegion.id).toBe('abandoned_library');
    g.player.position = tileCenter({ x: 33, y: 63 });
    expect(g.currentRegion.id).toBe('old_chapel');
  });
  it('keeps ruin set dressing distinct, walkable, and clear of existing objects', () => {
    const g = new GameState();
    const sites = new Set(RUIN_DRESSING.map((prop) => prop.site));
    expect(sites).toEqual(new Set(['abandoned_library', 'hardware_store', 'old_chapel']));
    expect(RUIN_DRESSING.length).toBeGreaterThanOrEqual(35);
    for (const site of sites)
      expect(RUIN_DRESSING.filter((prop) => prop.site === site).length, site).toBeGreaterThanOrEqual(10);

    for (const prop of RUIN_DRESSING) {
      for (let y = prop.y; y < prop.y + prop.h; y++)
        for (let x = prop.x; x < prop.x + prop.w; x++) {
          expect(g.grid.isWalkable(x, y), `${prop.site} ${prop.style} at ${x},${y}`).toBe(true);
          expect(HAUNTS.some((haunt) => haunt.x === x && haunt.y === y),
            `${prop.site} ${prop.style} obscures haunt at ${x},${y}`).toBe(false);
        }

      const overlapsObject = g.registry.all().some((object) =>
        object.objectType !== 'Tree' &&
        prop.x < object.tile.x + object.w && prop.x + prop.w > object.tile.x &&
        prop.y < object.tile.y + object.h && prop.y + prop.h > object.tile.y);
      expect(overlapsObject, `${prop.site} ${prop.style}`).toBe(false);
    }
  });
  it('adds varied outdoor ground details without changing walkability', () => {
    const g = new GameState();
    const details = HOUSE_LAYOUT.flatMap((row, y) =>
      [...row].flatMap((tile, x) => ['f', 'g', 's', 'c', 'b'].includes(tile) ? [{ tile, x, y }] : []));
    expect(details.length).toBeGreaterThan(40);
    expect(new Set(details.map(({ tile }) => tile))).toEqual(new Set(['f', 'g', 's', 'c', 'b']));
    expect(details.some(({ tile, x, y }) => tile === 'c' && x < 22 && y >= 22 && y <= 44)).toBe(true);
    expect(details.some(({ tile, x, y }) => tile === 'b' && x >= 48 && x < 56 && y >= 38 && y <= 57)).toBe(true);
    for (const { x, y } of details)
      expect(g.grid.isWalkable(x, y), `ground detail at ${x},${y}`).toBe(true);
  });
  it('keeps forest supplies and roaming ghosts off blocked tree tiles', () => {
    const g = new GameState();
    const trees = g.registry.all().filter((object) => object.objectType === 'Tree');
    expect(trees.length).toBeGreaterThanOrEqual(500);
    expect(new Set(trees.map((tree) => tree.metadata.kind))).toEqual(new Set(['young', 'mature', 'dead', 'large']));
    const supplies = g.registry.all().filter((object) =>
      ['ResourcePile', 'SearchContainer'].includes(object.objectType) && object.tile.y >= 20);
    for (const supply of supplies) {
      const overlapsTree = trees.some((tree) =>
        supply.tile.x < tree.tile.x + tree.w && supply.tile.x + supply.w > tree.tile.x &&
        supply.tile.y < tree.tile.y + tree.h && supply.tile.y + supply.h > tree.tile.y);
      expect(overlapsTree, supply.id).toBe(false);
    }
    expect(g.wisps.every((wisp) =>
      g.grid.isWalkable(Math.floor(wisp.ghost.position.x / TILE), Math.floor(wisp.ghost.position.y / TILE)))).toBe(true);
  });
  it('keeps widened trails open through the dense groves to every ruin', () => {
    const g = new GameState();
    g.door.setOpen(true);
    const trailCenters = [
      { x: 24, y: 20 }, { x: 24, y: 26 }, { x: 28, y: 26 }, { x: 28, y: 63 },
      { x: 20, y: 29 }, { x: 7, y: 41 }, { x: 13, y: 42 },
    ];
    for (const center of trailCenters) {
      for (let y = center.y - 1; y <= center.y + 1; y++)
        for (let x = center.x - 1; x <= center.x + 1; x++)
          expect(g.grid.isWalkable(x, y), `open trail at ${x},${y}`).toBe(true);
    }
    const porch = { x: 24, y: 14 };
    for (const destination of [{ x: 34, y: 34 }, { x: 56, y: 48 }, { x: 34, y: 63 }])
      expect(findPath(porch, destination, g.grid).length).toBeGreaterThan(0);
  });
  it('keeps searched library containers empty after saving and revisiting', () => {
    const g = new GameState();
    const crate = g.registry.get('library_supply_crate')!;
    expect(g.interact(crate).options[0].run()).toBeTruthy();
    expect(g.resources.player.count('wood')).toBe(19);
    expect(crate.metadata).toMatchObject({ amount: 0, searched: true });

    const store = memory();
    expect(saveGame(g, store)).toBe(true);
    const loaded = loadGame(store)!;
    const revisited = loaded.registry.get('library_supply_crate')!;
    expect(revisited.metadata).toMatchObject({ amount: 0, searched: true });
    expect(loaded.resources.player.count('wood')).toBe(19);
    expect(loaded.interact(revisited).options[0].disabled).toBe(true);
  });
  it('stocks each ruin with distinct loot on reachable, non-blocking tiles', () => {
    const g = new GameState();
    g.door.setOpen(true);
    const porch = { x: 24, y: 14 };
    const sites = [
      { id: 'abandoned_library', bounds: { x: 56, y: 41, width: 12, height: 14 }, minLoot: 5 },
      { id: 'hardware_store', bounds: { x: 34, y: 29, width: 9, height: 11 }, minLoot: 5 },
      { id: 'old_chapel', bounds: { x: 23, y: 58, width: 12, height: 11 }, minLoot: 5 },
    ];
    for (const site of sites) {
      const loot = g.registry.all().filter((object) =>
        ['ResourcePile', 'SearchContainer'].includes(object.objectType) &&
        object.tile.x >= site.bounds.x && object.tile.x < site.bounds.x + site.bounds.width &&
        object.tile.y >= site.bounds.y && object.tile.y < site.bounds.y + site.bounds.height);
      expect(loot.length, site.id).toBeGreaterThanOrEqual(site.minLoot);
      for (const object of loot) {
        expect(object.blocking, object.id).toBe(false);
        const accessible = g.grid.nearestWalkable(object.tile, porch)!;
        expect(findPath(porch, accessible, g.grid).length, object.id).toBeGreaterThan(0);
      }
    }
    expect(g.registry.get('library_librarian_journal')!.metadata.bookId).toBe('library_archivist_notes');
    expect(g.registry.get('hardware_lumber_rack')!.metadata.item).toBe('plank');
    expect(g.registry.get('chapel_offering_bowl')!.metadata.item).toBe('crystal');
  });
  it('collects building-specific finds and keeps them depleted after save and load', () => {
    const g = new GameState();
    const finds = [
      { id: 'library_readers_lunch', item: 'food', amount: 2 },
      { id: 'hardware_tool_roll', item: 'iron_scrap', amount: 3 },
      { id: 'chapel_offering_bowl', item: 'crystal', amount: 2 },
    ];
    for (const find of finds) {
      const object = g.registry.get(find.id)!;
      g.interact(object).options[0].run();
      expect(object.metadata).toMatchObject({ amount: 0, searched: true });
      expect(g.resources.player.count(find.item)).toBeGreaterThanOrEqual(find.amount);
    }

    const journal = g.registry.get('library_librarian_journal')!;
    g.interact(journal).options[0].run();
    expect(g.research.isDiscovered('library_archivist_notes')).toBe(true);

    const store = memory();
    expect(saveGame(g, store)).toBe(true);
    const loaded = loadGame(store)!;
    for (const find of finds) {
      const restored = loaded.registry.get(find.id)!;
      expect(restored.metadata).toMatchObject({ amount: 0, searched: true });
      expect(loaded.resources.player.count(find.item)).toBeGreaterThanOrEqual(find.amount);
      expect(loaded.interact(restored).options[0].disabled).toBe(true);
    }
    expect(loaded.research.isDiscovered('library_archivist_notes')).toBe(true);
    expect(loaded.registry.get('library_librarian_journal')!.metadata).toMatchObject({ amount: 0, searched: true });
  });
  it('preserves partial ruin pickups when capacity is limited and after loading', () => {
    const g = new GameState();
    const pile = g.registry.get('hardware_metal_scrap')!;
    g.resources.player.capacity = g.resources.player.total + 1;
    g.interact(pile).options[0].run();
    expect(g.resources.player.count('iron_scrap')).toBe(1);
    expect(pile.metadata).toMatchObject({ remainingAmount: 1, stock: 3 });

    const store = memory();
    expect(saveGame(g, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(loaded.registry.get('hardware_metal_scrap')!.metadata).toMatchObject({ remainingAmount: 1, stock: 3 });
  });
  it('shows successful expedition memories in the household history and restores them from saves', () => {
    const g = new GameState();
    g.clock.currentDay = 4;
    g.bus.emit('RuinExpeditionResolvedEvent', {
      ruinId: 'abandoned_library',
      survivorIds: ['mike', 'sarah'],
      outcome: 'success',
    });

    const expected = 'Day 4 · Returned from Abandoned library with a discovery.';
    expect(recentMemoryLines(g.survivor('mike').data.memories)).toContain(expected);
    expect(recentMemoryLines(g.survivor('sarah').data.memories)).toContain(expected);

    const store = memory();
    expect(saveGame(g, store)).toBe(true);
    const loaded = loadGame(store)!;
    expect(loaded.survivor('mike').data.memories).toEqual(g.survivor('mike').data.memories);
    expect(loaded.survivor('sarah').data.memories).toEqual(g.survivor('sarah').data.memories);
    expect(recentMemoryLines(loaded.survivor('mike').data.memories)).toContain(expected);
  });
  it('leaves uncollected container loot when the pack has limited space', () => {
    const g = new GameState();
    const crate = g.registry.get('library_supply_crate')!;
    g.resources.player.items = { wood: 118 };
    g.interact(crate).options[0].run();
    expect(g.resources.player.count('wood')).toBe(120);
    expect(crate.metadata).toMatchObject({ amount: 2, searched: false });
  });
});
