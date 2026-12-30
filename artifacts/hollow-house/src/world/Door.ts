import { InteractiveObject, type ObjectDefinition } from '../entities/InteractiveObject';
import { clamp } from '../core/types';
import type { CollisionGrid } from './CollisionGrid';

export type DoorStage = 'intact' | 'damaged' | 'heavily damaged' | 'broken';

export function doorStage(health: number): DoorStage {
  return health >= 70 ? 'intact' : health >= 40 ? 'damaged' : health > 0 ? 'heavily damaged' : 'broken';
}

export class Door extends InteractiveObject {
  isOpen = false;
  /** Extra hit points from reinforcement, absorbed before the door itself. */
  bracing = 0;

  constructor(def: ObjectDefinition, private grid: CollisionGrid) {
    super({ ...def, blocking: false });
    this.syncGrid();
  }
  get stage(): DoorStage { return doorStage(this.durability); }
  get isBlocking(): boolean { return !this.isOpen && this.durability > 0; }
  syncGrid(): void { this.grid.setBlocked(this.tile.x, this.tile.y, this.isBlocking, this.id); }
  setOpen(open: boolean): void { this.isOpen = open; this.syncGrid(); }
  damage(amount: number): void {
    const absorbed = Math.min(this.bracing, amount);
    this.bracing -= absorbed;
    this.durability = clamp(this.durability - (amount - absorbed));
    this.syncGrid();
  }
  repair(amount: number): void {
    this.durability = clamp(this.durability + amount);
    this.syncGrid();
  }
  reinforce(amount: number, max: number): boolean {
    if (this.durability <= 0 || this.bracing >= max) return false;
    this.bracing = Math.min(max, this.bracing + amount);
    return true;
  }
  override serialize() { return { ...super.serialize(), isOpen: this.isOpen, bracing: this.bracing }; }
}
