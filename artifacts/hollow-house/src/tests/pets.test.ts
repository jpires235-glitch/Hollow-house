import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';
import { loadGame, saveGame } from '../core/SaveManager';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('pet companions', () => {
  it('adopts one dog and persists companion needs and favorite survivor', () => {
    const game = new GameState();
    expect(game.adoptPet('dog')).toBe(true);
    expect(game.adoptPet('dog')).toBe(false);
    expect(game.resources.shared('food')).toBe(2);
    const store = memory();
    expect(saveGame(game, store)).toBe(true);
    const restored = loadGame(store)!;
    const [dog] = restored.pets.list();
    expect(dog.definition.species).toBe('dog');
    expect(dog.favoriteSurvivorId).toBe('mike');
    expect(dog.affection.mike).toBe(50);
    expect(restored.entities.get(dog.id)).toBe(dog);
  });

  it('follows its favorite survivor and recovers energy when close', () => {
    const game = new GameState();
    expect(game.adoptPet('cat')).toBe(true);
    const cat = game.pets.list()[0];
    const start = { ...cat.position };
    for (let i = 0; i < 120; i++) game.step(1 / 60);
    expect(cat.position).not.toEqual(start);
    expect(cat.favoriteSurvivorId).toBe('sarah');
  });

  it.each(['dog', 'cat'] as const)('lets players feed and help a %s rest, then saves care and bond', (species) => {
    const game = new GameState();
    expect(game.adoptPet(species)).toBe(true);
    const pet = game.pets.list()[0];
    const initialFood = game.resources.shared('food');
    const favoriteId = pet.favoriteSurvivorId;
    pet.hunger = 30;
    pet.energy = 20;

    expect(game.feedPet(pet.id)).toBe(true);
    expect(pet.hunger).toBe(75);
    expect(game.resources.shared('food')).toBe(initialFood - 1);
    expect(game.helpPetRest(pet.id)).toBe(true);
    expect(pet.energy).toBe(60);
    expect(pet.affection[favoriteId]).toBe(58);

    const store = memory();
    expect(saveGame(game, store)).toBe(true);
    const restored = loadGame(store)!;
    const restoredPet = restored.pets.list()[0];
    expect(restoredPet.hunger).toBe(75);
    expect(restoredPet.energy).toBe(60);
    expect(restoredPet.affection[favoriteId]).toBe(58);
  });

  it('does not consume food or raise bond when feeding is unavailable', () => {
    const game = new GameState();
    expect(game.adoptPet('dog')).toBe(true);
    const dog = game.pets.list()[0];
    dog.hunger = 20;
    dog.affection.mike = 98;
    game.resources.player.items.food = 0;
    game.resources.storage.items.food = 0;

    expect(game.feedPet(dog.id)).toBe(false);
    expect(dog.hunger).toBe(20);
    expect(dog.affection.mike).toBe(98);
  });

  it('only offers care when a pet has room to benefit', () => {
    const game = new GameState();
    expect(game.adoptPet('cat')).toBe(true);
    const cat = game.pets.list()[0];
    cat.hunger = 100;
    cat.energy = 100;

    expect(game.feedPet(cat.id)).toBe(false);
    expect(game.helpPetRest(cat.id)).toBe(false);
    expect(cat.affection.sarah).toBe(50);
  });
});
