import { Character } from './Character';
import type { PetDefinition } from '../data/pets';
import type { Vector2 } from '../core/types';

export class Pet extends Character {
  hunger = 100;
  energy = 100;
  affection: Record<string, number> = {};
  constructor(id: string, readonly definition: PetDefinition, position: Vector2, readonly favoriteSurvivorId: string) {
    super(id, 'pet', definition.species, position, 60);
  }
  update(delta: number): void { this.tickCharacter(delta); }
  override serialize() {
    return {
      id: this.id,
      species: this.definition.species,
      position: { ...this.position },
      hunger: this.hunger,
      energy: this.energy,
      affection: { ...this.affection },
      favoriteSurvivorId: this.favoriteSurvivorId,
    };
  }
}
