import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { EventBus } from '../core/EventBus';
import { ResearchManager } from '../simulation/ResearchManager';
import { awardSkillProgress } from '../simulation/SkillProgression';
import { run } from './helpers';

describe('research', () => {
  it('rewards research skill', () => {
    const progress = (skill: number) => {
      const r = new ResearchManager(new EventBus());
      r.assign('caretaker_journal', 'x');
      r.advance('x', skill, 30);
      return r.state.progress.caretaker_journal;
    };
    expect(progress(1)).toBe(37.5);
    expect(progress(5)).toBe(67.5);
  });
  it('completes through simulation time and unlocks recipes', () => {
    const g = new GameState();
    expect(g.research.isUnlocked('recipe_barricade')).toBe(false);
    g.assign('sarah', 'RESEARCH', 'reading_desk', 'home_repair_manual');
    run(g, 70);
    expect(g.research.isComplete('home_repair_manual')).toBe(true);
    expect(g.research.isUnlocked('recipe_barricade')).toBe(true);
    expect(g.tasks.activeFor('sarah')).toBeNull();
  });
  it('tracks skill and recipe books, including duplicate-copy study progress', () => {
    const r = new ResearchManager(new EventBus());
    expect(r.availableBooks().some((book) => book.id === 'field_farming_guide')).toBe(false);
    expect(r.discover('pantry_recipe_book')).toBe(true);
    expect(r.copyCount('pantry_recipe_book')).toBe(1);
    expect(r.discover('pantry_recipe_book')).toBe(true);
    expect(r.copyCount('pantry_recipe_book')).toBe(2);
    expect(r.percent('pantry_recipe_book')).toBe(20);
    expect(r.assign('pantry_recipe_book', 'reader')).toBe(true);
    expect(r.advance('reader', 1, 300)).toBe(true);
    expect(r.isUnlocked('recipe_field_rations')).toBe(true);
    expect(r.isUnlocked('recipe_stout_bandage')).toBe(true);
    expect(r.skillEfficiencyBonus('farming')).toBe(0);

    expect(r.discover('field_farming_guide')).toBe(true);
    expect(r.assign('field_farming_guide', 'reader')).toBe(true);
    expect(r.advance('reader', 1, 300)).toBe(true);
    expect(r.skillEfficiencyBonus('farming')).toBe(0.1);
  });
  it('adds physical book discoveries and duplicates to the shared research collection', () => {
    const game = new GameState();
    const firstCopy = game.interact(game.registry.get('library_recipe_book')!);
    firstCopy.options[0]!.run();
    expect(game.research.copyCount('pantry_recipe_book')).toBe(1);

    const secondCopy = game.interact(game.registry.get('library_recipe_duplicate')!);
    secondCopy.options[0]!.run();
    expect(game.research.copyCount('pantry_recipe_book')).toBe(2);
    expect(game.research.percent('pantry_recipe_book')).toBe(20);
  });
  it('raises individual skill levels from relevant completed work progress', () => {
    const game = new GameState();
    const mike = game.survivor('mike').data;
    expect(mike.skills.construction).toBe(4);
    awardSkillProgress(mike, 'construction', 100);
    expect(mike.skills.construction).toBe(5);
    expect(mike.skillProgress.construction).toBe(0);
    awardSkillProgress(mike, 'construction', 25);
    expect(mike.skills.construction).toBe(5);
    expect(mike.skillProgress.construction).toBe(0);
  });
});
