import { Character } from './Character';
import type { Vector2 } from '../core/types';
import { ghostSpriteForId } from '../data/ghosts';

export type GhostState = 'APPROACH' | 'ATTACK_DOOR' | 'BREACH' | 'CHASE' | 'ATTACK' | 'RETREAT' | 'DEAD';

export class Ghost extends Character {
  damage = 7;
  attackCooldown = 0;
  targetEntityId: string | null = 'front_door';
  override behaviorState: GhostState = 'APPROACH';
  age = 0;
  maxHealth = 48;

  constructor(id: string, position: Vector2) {
    super(id, 'ghost', ghostSpriteForId(id), position, 34);
    this.health = 48;
  }
  /** Movement and targeting are driven by CombatManager. */
  update(delta: number): void {
    this.age += delta;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.tickCharacter(delta);
  }
  override serialize() {
    return { ...super.serialize(), behaviorState: this.behaviorState, targetEntityId: this.targetEntityId, age: this.age };
  }
}
