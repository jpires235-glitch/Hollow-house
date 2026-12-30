import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import type { SurvivorMemory } from '../core/types';
import { recentMemoryLines, visibleMemoryLines } from '../ui/SurvivorManagementPanel';
import { loadGame, saveGame } from '../core/SaveManager';
import { run, buildFurnishingForFixture } from './helpers';

describe('survivor memories', () => {
  it('records shared card games for both survivors and gives them a personal comment', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    for (const survivor of [mike, sarah]) {
      survivor.data.boredom.boredom = 70;
      survivor.data.morale = 50;
      survivor.data.hunger = 100;
      survivor.data.energy = 100;
    }

    game.interact(game.registry.get('playing_cards')!)
      .options.find((option) => option.label === 'Invite Sarah to play cards')!.run();
    run(game, 45);

    expect(mike.data.memories[0]).toMatchObject({
      kind: 'shared_recreation',
      text: 'Played cards with Sarah.',
      relatedSurvivorId: 'sarah',
    });
    expect(sarah.data.memories[0]).toMatchObject({
      kind: 'shared_recreation',
      text: 'Played cards with Mike.',
      relatedSurvivorId: 'mike',
    });
    expect(mike.data.boredom.recentComment).toContain('Sarah');
    expect(recentMemoryLines(mike.data.memories)).toContain(
      `Day ${mike.data.memories[0].day} · Played cards with Sarah.`,
    );
  });

  it('records a completed shared puzzle for both survivors and saves the memory', () => {
    const game = new GameState();
    game.resources.storage.add('wood', 20);
    game.resources.storage.add('cloth', 5);
    expect(buildFurnishingForFixture(game, 'puzzle_table')).toBe(true);
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    for (const survivor of [mike, sarah]) {
      survivor.data.boredom.boredom = 70;
      survivor.data.morale = 50;
      survivor.data.hunger = 100;
      survivor.data.energy = 100;
    }
    expect(game.assignRecreation('mike', 'puzzle_table', 'games')).toBeNull();
    run(game, 60);

    expect(mike.data.memories[0]).toMatchObject({
      kind: 'shared_recreation',
      text: 'Worked on a jigsaw with Sarah.',
      relatedSurvivorId: 'sarah',
    });
    expect(sarah.data.memories[0]).toMatchObject({
      kind: 'shared_recreation',
      text: 'Worked on a jigsaw with Mike.',
      relatedSurvivorId: 'mike',
    });
    expect(mike.data.relationships.sarah).toBeGreaterThan(30);
    expect(sarah.data.relationships.mike).toBeGreaterThan(30);
    expect(mike.data.boredom.boredom).toBeLessThan(70);
    expect(mike.data.morale).toBeGreaterThan(50);

    const storage = new Map<string, string>();
    const persistence = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
    };
    expect(saveGame(game, persistence)).toBe(true);
    const loaded = loadGame(persistence)!;
    expect(loaded.survivor('mike').data.memories).toEqual(mike.data.memories);
    expect(loaded.survivor('sarah').data.memories).toEqual(sarah.data.memories);
  });

  it('preserves older milestones while retaining only eight recent shared recreation memories', () => {
    const game = new GameState();
    const olderMilestone: SurvivorMemory = {
      kind: 'ruin_expedition',
      day: 1,
      minute: 30,
      text: 'Returned from the old library with a discovery.',
      relatedSurvivorId: null,
    };
    game.survivor('mike').data.memories.push(olderMilestone);

    for (let minute = 0; minute < 10; minute++) {
      game.clock.currentMinute = minute;
      game.bus.emit('EntertainmentCompleted', {
        survivorId: 'mike',
        objectId: 'playing_cards',
        hobby: 'games',
        partnerId: 'sarah',
      });
    }

    expect(game.survivor('mike').data.memories).toHaveLength(9);
    expect(game.survivor('sarah').data.memories).toHaveLength(8);
    expect(game.survivor('mike').data.memories[0].minute).toBe(9);
    expect(game.survivor('mike').data.memories.slice(0, 8).every((memory) =>
      memory.kind === 'shared_recreation')).toBe(true);
    expect(game.survivor('mike').data.memories.at(-1)).toEqual(olderMilestone);
  });

  it('records a personal memory for a survivor involved in a ghost emergency', () => {
    const game = new GameState();
    game.startAttack();
    game.bus.emit('SurvivorInjuredEvent', { survivorId: 'sarah', health: 72 });
    game.endAttack(false);

    expect(game.survivor('sarah').data.memories[0]).toMatchObject({
      kind: 'ghost_emergency',
      text: 'Survived a ghost attack.',
    });
    expect(game.survivor('mike').data.memories).toHaveLength(0);
  });

  it('records a successful ruin discovery only for the named participants', () => {
    const game = new GameState();
    game.bus.emit('RuinExpeditionResolvedEvent', {
      ruinId: 'hardware_store',
      survivorIds: ['mike', 'mike'],
      outcome: 'success',
    });

    expect(game.survivor('mike').data.memories).toMatchObject([{
      kind: 'ruin_expedition',
      text: 'Returned from Hardware store with a discovery.',
      relatedSurvivorId: null,
    }]);
    expect(game.survivor('sarah').data.memories).toHaveLength(0);
    expect(recentMemoryLines(game.survivor('mike').data.memories)).toContain(
      `Day ${game.clock.currentDay} · Returned from Hardware store with a discovery.`,
    );
  });

  it('does not remember failed or interrupted ruin expeditions as successes', () => {
    const game = new GameState();
    game.bus.emit('RuinExpeditionResolvedEvent', {
      ruinId: 'abandoned_library',
      survivorIds: ['mike'],
      outcome: 'failure',
    });
    game.bus.emit('RuinExpeditionResolvedEvent', {
      ruinId: 'old_chapel',
      survivorIds: ['sarah'],
      outcome: 'interrupted',
    });

    expect(game.survivor('mike').data.memories).toHaveLength(0);
    expect(game.survivor('sarah').data.memories).toHaveLength(0);
  });

  it('remembers a completed household construction project', () => {
    const game = new GameState();
    const plan = game.homestead.plans()[0];
    const unlockBook = game.research.books.find((book) => book.unlockIds.includes(plan.researchUnlock!))!;
    game.research.state.completed.push(unlockBook.id);
    for (const [item, amount] of Object.entries(plan.cost)) game.resources.storage.add(item, amount);
    const tile = game.homestead.findBuildTile(plan)!;
    const site = game.homestead.startConstruction(plan.id, tile)!;
    const task = game.tasks.assignTask(game.survivor('mike').data, 'CONSTRUCT', site.id);
    expect(task.ok).toBe(true);
    if (!task.ok) return;

    game.tasks.completeTask(task.task.id);

    expect(game.survivor('mike').data.memories[0]).toMatchObject({
      kind: 'homestead_project',
      text: `Helped finish the ${site.name}.`,
    });
  });

  it('shows the newest three collapsed and all saved memories expanded in chronological order', () => {
    const memories: SurvivorMemory[] = Array.from({ length: 5 }, (_, index) => ({
      kind: 'homestead_project',
      day: index < 2 ? 6 : 7,
      minute: index * 30,
      text: `Finished project ${index + 1}.`,
      relatedSurvivorId: null,
    }));

    expect(visibleMemoryLines(memories, false)).toEqual([
      'Day 7 · Finished project 3.',
      'Day 7 · Finished project 4.',
      'Day 7 · Finished project 5.',
    ]);
    expect(visibleMemoryLines(memories, true)).toEqual([
      'Day 6 · Finished project 1.',
      'Day 6 · Finished project 2.',
      'Day 7 · Finished project 3.',
      'Day 7 · Finished project 4.',
      'Day 7 · Finished project 5.',
    ]);
  });

  it('keeps empty memory history empty in either display state', () => {
    expect(visibleMemoryLines([], false)).toEqual([]);
    expect(visibleMemoryLines([], true)).toEqual([]);
  });

  it('keeps the input untouched while sorting memories by day and minute', () => {
    const memories: SurvivorMemory[] = [
      { kind: 'shared_recreation', day: 4, minute: 90, text: 'Later that day.', relatedSurvivorId: null },
      { kind: 'shared_recreation', day: 3, minute: 180, text: 'The day before.', relatedSurvivorId: null },
      { kind: 'shared_recreation', day: 4, minute: 30, text: 'Earlier that day.', relatedSurvivorId: null },
    ];

    expect(recentMemoryLines(memories, 3)).toEqual([
      'Day 3 · The day before.',
      'Day 4 · Earlier that day.',
      'Day 4 · Later that day.',
    ]);
    expect(memories[0].text).toBe('Later that day.');
  });
});
