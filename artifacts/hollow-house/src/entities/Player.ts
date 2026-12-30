import { facingFrom, moveWithCollision } from '../ai/Steering';
import type { Vector2 } from '../core/types';
import type { CollisionGrid } from '../world/CollisionGrid';
import { Character } from './Character';

export class Player extends Character {
  stamina = 100;
  equippedWeapon = 'bat';
  attackCooldown = 0;
  attackTimer = 0;
  interactionTimer = 0;
  input: Vector2 = { x: 0, y: 0 };
  /** Seconds of flame left in the hand torch. */
  torchTime = 0;

  constructor(position: Vector2, private grid: CollisionGrid) {
    super('player', 'player', 'player', position, 135);
  }
  update(delta: number): void {
    const { x, y } = this.input;
    const length = Math.hypot(x, y);
    this.velocity = length ? { x: (x / length) * this.speed, y: (y / length) * this.speed } : { x: 0, y: 0 };
    if (length) {
      this.facing = facingFrom(x, y);
      this.position = moveWithCollision(this.grid, this.position, this.velocity.x * delta, this.velocity.y * delta, this.size.width / 2 - 1);
    }
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.attackTimer = Math.max(0, this.attackTimer - delta);
    this.interactionTimer = Math.max(0, this.interactionTimer - delta);
    this.torchTime = Math.max(0, this.torchTime - delta);
    this.stamina = Math.min(100, this.stamina + 14 * delta);
    this.animation = this.attackTimer > 0 ? 'attack' : this.interactionTimer > 0 ? 'interact' : 'idle';
    this.tickCharacter(delta);
  }
  showInteraction(duration = 0.6): void { this.interactionTimer = duration; }
}
