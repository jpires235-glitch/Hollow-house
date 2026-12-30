import { describe, expect, it } from 'vitest';
import { GameState, type Menu } from '../core/GameState';
import { loadGame, saveGame } from '../core/SaveManager';

const option = (menu: Menu, label: RegExp) => {
  const found = menu.options.find((item) => label.test(item.label));
  expect(found, String(label)).toBeDefined();
  return found!;
};

const choose = (menu: Menu, label: RegExp) => {
  const found = option(menu, label);
  expect(found.disabled, String(label)).toBeFalsy();
  return found.run();
};

describe('personal survivor conversations', () => {
  it('offers distinct authored topics and replies for each survivor', () => {
    const game = new GameState();
    const mikeQuestions = choose(game.talk(game.survivor('mike')), /Ask a personal question/)!;
    const sarahQuestions = choose(game.talk(game.survivor('sarah')), /Ask a personal question/)!;

    expect(mikeQuestions.options.map((item) => item.label)).toContain('What did you do before the Hollow?');
    expect(sarahQuestions.options.map((item) => item.label)).toContain('What have you found in the library?');
    const mikeAnswer = choose(mikeQuestions, /What did you do before the Hollow/)!;
    const sarahAnswer = choose(sarahQuestions, /What have you found in the library/)!;
    expect(mikeAnswer.text).toContain('fixed things for people');
    expect(sarahAnswer.text).toContain('field journal');
    expect(mikeAnswer.text).not.toBe(sarahAnswer.text);
  });

  it('supports another question, returning to conversation, or ending it', () => {
    const game = new GameState();
    const questions = choose(game.talk(game.survivor('mike')), /Ask a personal question/)!;
    const answer = choose(questions, /What did you do before the Hollow/)!;
    expect(choose(answer, /Ask another question/)!.title).toBe('A question for Mike');
    expect(choose(answer, /Back to conversation/)!.text).toContain('What would you like to do?');
    expect(choose(answer, /End conversation/)).toBeNull();
    expect(choose(questions, /Back to conversation/)!.title).toBe('Mike');
    expect(choose(questions, /End conversation/)).toBeNull();
  });

  it('changes Mike’s building answer after the front door is fully repaired', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const initial = { respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale };
    const ask = () => choose(choose(game.talk(mike), /Ask a personal question/)!, /What would you like us to build here/)!;

    expect(ask().text).toContain('A proper workshop first. Then a front door that does not rattle');
    expect({ respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale }).toEqual(initial);

    game.clock.currentDay++;
    game.door.repair(20);
    expect(ask().text).toContain('That front door finally shuts without a rattle');
    expect({ respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale }).toEqual(initial);

    game.clock.currentDay++;
    expect(ask().text).toContain('That front door finally shuts without a rattle');
    expect({ respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale }).toEqual(initial);
  });

  it('changes Sarah’s home answer after the drawing desk is built', () => {
    const game = new GameState();
    const sarah = game.survivor('sarah');
    sarah.data.respect = 45;
    const initial = { respect: sarah.data.respect, affection: sarah.data.affection, morale: sarah.data.morale };
    const ask = () => choose(choose(game.talk(sarah), /Ask a personal question/)!, /What would make this place feel like home/)!;

    expect(ask().text).toContain('A little shelf for the books we keep finding');
    expect({ respect: sarah.data.respect, affection: sarah.data.affection, morale: sarah.data.morale }).toEqual(initial);
    game.registry.get('drawing_desk')!.metadata.built = true;
    game.clock.currentDay++;
    expect(ask().text).toContain('That new drawing desk gives us a place');
    expect({ respect: sarah.data.respect, affection: sarah.data.affection, morale: sarah.data.morale }).toEqual(initial);
  });

  it('locks each survivor’s deeper topic until that survivor earns enough respect', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const sarah = game.survivor('sarah');
    const lockedMikeQuestions = choose(game.talk(mike), /Ask a personal question/)!;
    const lockedSarahQuestions = choose(game.talk(sarah), /Ask a personal question/)!;
    const mikeTopic = option(lockedMikeQuestions, /What made you trust someone with your work/);
    const sarahTopic = option(lockedSarahQuestions, /What would make this place feel like home/);

    expect(mikeTopic.label).toContain('requires 25 respect; current: 15');
    expect(mikeTopic.disabled).toBe(true);
    expect(sarahTopic.label).toContain('requires 45 respect; current: 35');
    expect(sarahTopic.disabled).toBe(true);

    mike.data.respect = 25;
    const mikeUnlockedQuestions = choose(game.talk(mike), /Ask a personal question/)!;
    expect(option(mikeUnlockedQuestions, /What made you trust someone with your work/).disabled).toBe(false);
    expect(option(choose(game.talk(sarah), /Ask a personal question/)!, /What would make this place feel like home/).disabled).toBe(true);
  });

  it('preserves unlocked topics through save and load using each survivor’s saved respect', () => {
    const game = new GameState();
    game.survivor('mike').data.respect = 25;
    game.survivor('sarah').data.respect = 45;
    const store = {
      value: null as string | null,
      getItem() { return this.value; },
      setItem(_key: string, value: string) { this.value = value; },
    };

    expect(saveGame(game, store)).toBe(true);
    const restored = loadGame(store)!;
    const mikeQuestions = choose(restored.talk(restored.survivor('mike')), /Ask a personal question/)!;
    const sarahQuestions = choose(restored.talk(restored.survivor('sarah')), /Ask a personal question/)!;
    expect(option(mikeQuestions, /What made you trust someone with your work/).disabled).toBe(false);
    expect(option(sarahQuestions, /What would make this place feel like home/).disabled).toBe(false);
    expect(restored.survivor('mike').data.respect).toBe(25);
    expect(restored.survivor('sarah').data.respect).toBe(45);
  });

  it('limits questions and supportive rewards per day, and resets on a new day', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const starting = { respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale };
    const questions = choose(game.talk(mike), /Ask a personal question/)!;
    const answer = choose(questions, /What did you do before the Hollow/)!;
    const returned = choose(answer, /You have a way of making a place feel safer/)!;

    expect({ respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale }).toEqual({
      respect: starting.respect + 1,
      affection: starting.affection + 1,
      morale: starting.morale + 2,
    });
    expect(option(returned, /What did you do before the Hollow/).disabled).toBe(true);

    const anotherAnswer = choose(returned, /What would you like us to build here/)!;
    choose(anotherAnswer, /That sounds like a solid plan/);
    expect({ respect: mike.data.respect, affection: mike.data.affection, morale: mike.data.morale }).toEqual({
      respect: starting.respect + 1,
      affection: starting.affection + 1,
      morale: starting.morale + 2,
    });

    game.clock.currentDay++;
    const nextDayQuestions = choose(game.talk(mike), /Ask a personal question/)!;
    expect(option(nextDayQuestions, /What did you do before the Hollow/).disabled).toBe(false);
    choose(choose(nextDayQuestions, /What did you do before the Hollow/)!, /You have a way of making a place feel safer/);
    expect(mike.data.respect).toBe(starting.respect + 2);
  });

  it('preserves daily question and reward limits through save and load', () => {
    const game = new GameState();
    const mike = game.survivor('mike');
    const questions = choose(game.talk(mike), /Ask a personal question/)!;
    choose(choose(questions, /What did you do before the Hollow/)!, /You have a way of making a place feel safer/);
    const store = {
      value: null as string | null,
      getItem() { return this.value; },
      setItem(_key: string, value: string) { this.value = value; },
    };

    expect(saveGame(game, store)).toBe(true);
    const restored = loadGame(store)!;
    const restoredQuestions = choose(restored.talk(restored.survivor('mike')), /Ask a personal question/)!;
    expect(option(restoredQuestions, /What did you do before the Hollow/).disabled).toBe(true);
    const secondAnswer = choose(restoredQuestions, /What would you like us to build here/)!;
    choose(secondAnswer, /That sounds like a solid plan/);
    expect(restored.survivor('mike').data.respect).toBe(mike.data.respect);
  });
});
