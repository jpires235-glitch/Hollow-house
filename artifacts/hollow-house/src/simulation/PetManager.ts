import type { Pet } from '../entities/Pet';
import { clamp, distance } from '../core/types';
import { TILE } from '../config/Constants';
import { toTile } from '../ai/Steering';
import type { Survivor } from '../entities/Survivor';
import type { ResourceManager } from './ResourceManager';
import type { CollisionGrid } from '../world/CollisionGrid';

export class PetManager {
  private pets: Pet[] = [];
  adopt(pet: Pet, survivorId: string): void {
    pet.affection[survivorId] ??= 50;
    this.pets.push(pet);
  }
  list(): readonly Pet[] { return this.pets; }
  hasSpecies(species: string): boolean { return this.pets.some((pet) => pet.definition.species === species); }
  feed(petId: string, resources: ResourceManager): boolean {
    const pet = this.pets.find((candidate) => candidate.id === petId);
    if (!pet || pet.hunger >= 95 || !resources.takeShared('food')) return false;
    pet.hunger = clamp(pet.hunger + 45);
    this.bond(pet);
    return true;
  }
  helpRest(petId: string): boolean {
    const pet = this.pets.find((candidate) => candidate.id === petId);
    if (!pet || pet.energy >= 95) return false;
    pet.energy = clamp(pet.energy + 40);
    this.bond(pet);
    return true;
  }
  private bond(pet: Pet): void {
    const favoriteId = pet.favoriteSurvivorId;
    pet.affection[favoriteId] = clamp((pet.affection[favoriteId] ?? 0) + 4);
  }
  update(delta: number, gameMinutes: number, survivors: Survivor[], resources: ResourceManager, grid: CollisionGrid): void {
    for (const pet of this.pets) {
      pet.hunger = clamp(pet.hunger - gameMinutes * 0.004);
      if (pet.hunger < 35 && resources.takeShared('food')) pet.hunger = clamp(pet.hunger + 50);
      const favorite = survivors.find((survivor) => survivor.id === pet.favoriteSurvivorId) ?? survivors[0];
      if (!favorite) continue;
      if (distance(pet.position, favorite.position) > TILE * 1.8) {
        pet.behaviorState = 'FOLLOWING';
        pet.energy = clamp(pet.energy - delta * 1.5);
        pet.setDestination(grid.nearestWalkable(toTile(favorite.position), toTile(pet.position)));
        pet.followPath(grid, delta);
      } else {
        pet.behaviorState = pet.energy < 25 ? 'SLEEPING' : 'IDLE';
        pet.setDestination(null);
        pet.velocity = { x: 0, y: 0 };
        pet.energy = clamp(pet.energy + delta * 2);
        pet.affection[favorite.id] = clamp((pet.affection[favorite.id] ?? 0) + gameMinutes * 0.01);
      }
    }
  }
}
