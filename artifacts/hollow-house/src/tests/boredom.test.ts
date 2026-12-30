import { describe, expect, it } from 'vitest';
import { calculateEntertainmentUtility } from '../ai/NPCBrain';
import { GameState } from '../core/GameState';
import { loadGame, saveGame, serialize } from '../core/SaveManager';
import { EventBus } from '../core/EventBus';
import { BoredomManager } from '../simulation/BoredomManager';
import type { RecreationOption } from '../data/entertainment';
import { buildFurnishingForFixture, run } from './helpers';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('survivor boredom and recreation', () => {
  it('increases gradually during repetitive work', () => {
    const game = new GameState();
    const mike = game.survivor('mike').data;
    new BoredomManager(new EventBus()).update(mike, {
      state: 'WORKING', actionId: 'task:repair', taskType: 'REPAIR',
      gameMinutes: 60, now: 1980, emergency: false,
    });
    expect(mike.boredom.boredom).toBeCloseTo(12.5);
    expect(mike.boredom.consecutiveWorkMinutes).toBe(60);
  });

  it('does not increase during sleep or an emergency', () => {
    const game = new GameState();
    const mike = game.survivor('mike').data;
    const manager = new BoredomManager(new EventBus());
    manager.update(mike, { state: 'SLEEPING', actionId: 'sleep', taskType: null, gameMinutes: 120, now: 2040, emergency: false });
    manager.update(mike, { state: 'WORKING', actionId: 'work', taskType: null, gameMinutes: 120, now: 2160, emergency: true });
    expect(mike.boredom.boredom).toBe(12);
  });

  it('gives favorite hobbies more relief and disliked hobbies less satisfaction', () => {
    const game = new GameState();
    const manager = new BoredomManager(new EventBus());
    const mike = game.survivor('mike').data;
    const sarah = game.survivor('sarah').data;
    mike.boredom.boredom = 70;
    sarah.boredom.boredom = 70;
    const favoriteRelief = manager.reduceForActivity(mike, 'woodworking', 38, 2000, null);
    const dislikedRelief = manager.reduceForActivity(sarah, 'woodworking', 38, 2000, null);
    expect(favoriteRelief).toBeGreaterThan(dislikedRelief);

    sarah.boredom.entertainment = 0;
    manager.reduceForActivity(sarah, 'reading', 38, 2050, null);
    const favoriteSatisfaction = sarah.boredom.entertainment;
    sarah.boredom.entertainment = 0;
    manager.reduceForActivity(sarah, 'woodworking', 38, 2100, null);
    expect(favoriteSatisfaction).toBeGreaterThan(sarah.boredom.entertainment);
  });

  it('autonomously selects a free activity and respects object slots', () => {
    const game = new GameState();
    const sarah = game.survivor('sarah');
    sarah.data.boredom.boredom = 75;
    expect(game.assignRecreation('sarah', 'bookshelf_1', 'reading')).toBeNull();
    game.decide(sarah);
    expect(sarah.data.boredom.activityObjectId).toBe('bookshelf_1');

    const mike = game.survivor('mike');
    mike.data.boredom.boredom = 75;
    game.decide(mike);
    expect(mike.action.id).toBe('recreation:workbench:woodworking');
    expect(game.availableEntertainment('mike').some((activity) => activity.objectId === 'bookshelf_1')).toBe(false);
    expect(game.availableEntertainment('mike').some((activity) => activity.objectId === 'chess_table')).toBe(false);
  });

  it('prefers different activities for different personalities', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'chess_table')).toBe(true);
    expect(buildFurnishingForFixture(game, 'drawing_desk')).toBe(true);
    const mike = game.survivor('mike').data;
    const sarah = game.survivor('sarah').data;
    mike.boredom.boredom = 80;
    sarah.boredom.boredom = 80;
    const chess: RecreationOption = {
      objectId: 'chess_table', objectName: 'Chess table', hobby: 'games',
      activityLabel: 'Games',
      durationMinutes: 50, entertainmentValue: 42, basePriority: 12, isSocial: true, partnerId: 'sarah', manual: false,
    };
    const drawing: RecreationOption = {
      objectId: 'drawing_desk', objectName: 'Drawing desk', hobby: 'drawing',
      activityLabel: 'Drawing',
      durationMinutes: 50, entertainmentValue: 36, basePriority: 9, isSocial: false, partnerId: null, manual: false,
    };
    expect(calculateEntertainmentUtility(mike, chess)).toBeGreaterThan(calculateEntertainmentUtility(mike, drawing));
    expect(calculateEntertainmentUtility(sarah, drawing)).toBeGreaterThan(calculateEntertainmentUtility(sarah, chess));
  });

  it('interrupts recreation for emergencies and resumes it afterward', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    mike.data.boredom.boredom = 80;
    expect(game.assignRecreation('mike', 'workbench', 'woodworking')).toBeNull();
    game.decide(mike);
    mike.data.boredom.activityProgressMinutes = 17;
    game.startAttack();
    game.decide(mike);
    expect(mike.action.id.startsWith('recreation:')).toBe(false);
    expect(mike.data.boredom.activityProgressMinutes).toBe(17);
    game.endAttack(false);
    game.decide(mike);
    expect(mike.action.id).toBe('recreation:workbench:woodworking');
    expect(mike.data.boredom.activityProgressMinutes).toBe(17);
  });

  it('finishes a session and returns to its normal schedule', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    mike.data.boredom.boredom = 70;
    mike.data.hunger = 100;
    mike.data.energy = 100;
    expect(game.assignRecreation('mike', 'workbench', 'woodworking')).toBeNull();
    run(game, 45);
    expect(mike.data.boredom.lastCompletedHobby).toBe('woodworking');
    expect(mike.data.boredom.currentActivity).toBeNull();
    expect(mike.action.id.startsWith('recreation:')).toBe(false);
  });

  it('persists boredom and an unfinished activity through save/load', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    mike.data.boredom.boredom = 73;
    mike.data.boredom.entertainment = 24;
    mike.data.boredom.manualActivity = 'woodworking';
    mike.data.boredom.manualActivityTargetId = 'workbench';
    game.decide(mike);
    mike.data.boredom.activityProgressMinutes = 13;
    mike.data.boredom.activityStarted = true;
    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const loaded = loadGame(storage)!;
    expect(loaded.survivor('mike').data.boredom).toEqual(mike.data.boredom);
    expect(serialize(loaded)).toEqual(serialize(game));
  });

  it('requests a new favorite-hobby object only when boredom is high and none exists', () => {
    const game = new GameState();
    const sarah = game.survivor('sarah');
    sarah.data.boredom.boredom = 81;
    const requests: { text: string }[] = [];
    game.bus.on('PersonalRequestCreated', ({ text }) => requests.push({ text }));
    run(game, 0.1);
    expect(requests).toHaveLength(1);
    expect(requests[0].text).toMatch(/drawing desk/i);
    expect(sarah.data.boredom.recentComment).toBe(requests[0].text);
  });

  it('lets the survivors improve their relationship through a social activity', () => {
    const game = new GameState();
    expect(buildFurnishingForFixture(game, 'chess_table')).toBe(true);
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    mike.data.boredom.boredom = 70;
    sarah.data.boredom.boredom = 70;
    expect(game.assignRecreation('mike', 'chess_table', 'games')).toBeNull();
    game.decide(mike);
    expect(mike.action.id).toBe('recreation:chess_table:games');
    run(game, 45);
    expect(mike.data.relationships.sarah).toBeGreaterThan(30);
    expect(sarah.data.relationships.mike).toBeGreaterThan(30);
  });

  it('lets survivors play cards together to reduce boredom and lift morale', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    for (const survivor of [mike, sarah]) {
      survivor.data.boredom.boredom = 70;
      survivor.data.morale = 50;
      survivor.data.hunger = 100;
      survivor.data.energy = 100;
    }
    const cards = game.registry.get('playing_cards')!;
    const menu = game.interact(cards);
    const inviteSarah = menu.options.find((option) => option.label === 'Invite Sarah to play cards');
    expect(inviteSarah?.disabled).toBe(false);
    inviteSarah!.run();

    let socialStarts = 0;
    let completions = 0;
    game.bus.on('SocialActivityStarted', () => socialStarts++);
    game.bus.on('EntertainmentCompleted', ({ objectId }) => { if (objectId === 'playing_cards') completions++; });
    run(game, 45);

    expect(socialStarts).toBe(1);
    expect(completions).toBe(2);
    expect(mike.data.boredom.boredom).toBeLessThan(70);
    expect(sarah.data.boredom.boredom).toBeLessThan(70);
    expect(mike.data.morale).toBeGreaterThan(55);
    expect(sarah.data.morale).toBeGreaterThan(55);
  });

  it('lets bored survivors choose the card deck without a player assignment', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    mike.data.boredom.boredom = 75;
    sarah.data.boredom.boredom = 75;
    game.decide(mike);
    expect(mike.action.id).toBe('recreation:playing_cards:games');
    expect(sarah.action.id).toBe('recreation:playing_cards:games');
    expect(mike.data.boredom.activityPartnerId).toBe('sarah');
    expect(sarah.data.boredom.activityPartnerId).toBe('mike');
    expect(mike.movementTarget).not.toEqual(sarah.movementTarget);
  });

  it('builds optional recipe, puzzle, and tea furnishings for their assigned rooms', () => {
    const game = new GameState();
    game.resources.storage.add('wood', 60);
    game.resources.storage.add('cloth', 20);
    game.resources.storage.add('stone', 20);

    for (const objectId of ['recipe_table', 'puzzle_table', 'tea_table']) {
      expect(game.availableEntertainment('mike').some((activity) => activity.objectId === objectId)).toBe(false);
      expect(game.homestead.plans().some((plan) => plan.furnishingId === objectId)).toBe(true);
      expect(buildFurnishingForFixture(game, objectId)).toBe(true);
      expect(game.availableEntertainment('mike').some((activity) => activity.objectId === objectId)).toBe(true);
    }

    expect(game.availableEntertainment('mike')).toEqual(expect.arrayContaining([
      expect.objectContaining({ objectId: 'recipe_table', hobby: 'cooking', activityLabel: 'Recipe practice', durationMinutes: 45 }),
      expect.objectContaining({ objectId: 'puzzle_table', hobby: 'games', activityLabel: 'Jigsaw puzzle', isSocial: true, partnerId: 'sarah' }),
      expect.objectContaining({ objectId: 'tea_table', hobby: 'socializing', activityLabel: 'Tea time', isSocial: true, partnerId: 'sarah' }),
    ]));
  });

  it('weights new autonomous hobby choices toward a survivor’s favorites', () => {
    const game = new GameState();
    game.resources.storage.add('wood', 30);
    game.resources.storage.add('cloth', 10);
    expect(buildFurnishingForFixture(game, 'recipe_table')).toBe(true);
    expect(buildFurnishingForFixture(game, 'puzzle_table')).toBe(true);
    const mike = game.survivor('mike').data;
    const activities = game.availableEntertainment('mike');
    const puzzles = activities.find((activity) => activity.objectId === 'puzzle_table')!;
    const recipes = activities.find((activity) => activity.objectId === 'recipe_table')!;
    expect(calculateEntertainmentUtility(mike, puzzles)).toBeGreaterThan(calculateEntertainmentUtility(mike, recipes));

    mike.boredom.boredom = 75;
    game.decide(game.survivor('mike'));
    expect(game.survivor('mike').action.id).toMatch(/^recreation:(playing_cards|puzzle_table):games$/);
  });

  it('pauses a shared hobby during an emergency and resumes the saved progress', () => {
    const game = new GameState();
    game.resources.storage.add('wood', 20);
    game.resources.storage.add('cloth', 5);
    expect(buildFurnishingForFixture(game, 'puzzle_table')).toBe(true);
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    mike.data.boredom.boredom = 75;
    sarah.data.boredom.boredom = 75;
    expect(game.assignRecreation('mike', 'puzzle_table', 'games')).toBeNull();
    game.decide(mike);
    expect(mike.data.boredom.activityPartnerId).toBe('sarah');
    mike.data.boredom.activityProgressMinutes = 18;
    sarah.data.boredom.activityProgressMinutes = 18;

    game.startAttack();
    game.decide(mike);
    game.decide(sarah);
    expect(mike.action.id.startsWith('recreation:')).toBe(false);
    expect(mike.data.boredom.activityProgressMinutes).toBe(18);
    game.endAttack(false);
    game.decide(mike);
    expect(mike.action.id).toBe('recreation:puzzle_table:games');
    expect(sarah.data.boredom.activityProgressMinutes).toBe(18);

    const storage = memory();
    expect(saveGame(game, storage)).toBe(true);
    const loaded = loadGame(storage)!;
    expect(loaded.survivor('mike').data.boredom).toEqual(mike.data.boredom);
    expect(loaded.survivor('sarah').data.boredom.activityProgressMinutes).toBe(18);
  });
});
