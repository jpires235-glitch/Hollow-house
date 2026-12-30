import { DECISION_INTERVAL } from '../config/Constants';
import { Entity, type EntityType } from '../core/Entity';
import { distance, type Animation, type CharacterState, type Facing, type RenderSurface, type Vector2 } from '../core/types';
import { findPath } from '../ai/Pathfinding';
import { canStand, facingFrom, tileCenter, toTile } from '../ai/Steering';
import type { CollisionGrid } from '../world/CollisionGrid';

export abstract class Character extends Entity {
  health = 100;
  facing: Facing = 'down';
  animation: Animation = 'idle';
  location = '';
  behaviorState: CharacterState | string = 'IDLE';
  movementTarget: Vector2 | null = null;
  path: Vector2[] = [];
  hurtTimer = 0;
  private pathVersion = -1;
  private repathCooldown = 0;
  private stuckTime = 0;

  constructor(id: string, type: EntityType, readonly sprite: string, position: Vector2, public speed: number) {
    super(id, type, position, { width: 20, height: 20 });
  }

  setDestination(tile: Vector2 | null): void {
    if (tile && this.movementTarget && tile.x === this.movementTarget.x && tile.y === this.movementTarget.y) return;
    this.movementTarget = tile;
    this.path = [];
    this.pathVersion = -1;
    this.repathCooldown = 0;
  }
  get arrived(): boolean {
    return !this.movementTarget || distance(this.position, tileCenter(this.movementTarget)) < 2;
  }

  /** Walks tile centre to tile centre. Paths are rebuilt only when stale or stuck. */
  followPath(grid: CollisionGrid, delta: number): void {
    this.velocity = { x: 0, y: 0 };
    this.repathCooldown -= delta;
    if (!this.movementTarget || this.arrived) return;
    const stale = this.pathVersion !== grid.version;
    const stuck = this.stuckTime > 1;
    if (stale || stuck || (!this.path.length && this.repathCooldown <= 0)) {
      this.path = findPath(toTile(this.position), this.movementTarget, grid);
      // Already inside the destination tile: finish by walking to its centre.
      const here = toTile(this.position);
      if (!this.path.length && here.x === this.movementTarget.x && here.y === this.movementTarget.y) this.path = [here];
      this.pathVersion = grid.version;
      this.repathCooldown = DECISION_INTERVAL;
      this.stuckTime = 0;
    }
    if (!this.path.length) return;
    const goal = tileCenter(this.path[0]);
    const dx = goal.x - this.position.x;
    const dy = goal.y - this.position.y;
    const dist = Math.hypot(dx, dy);
    const travel = this.speed * delta;
    if (dist <= travel) {
      this.position = goal;
      this.path.shift();
    } else {
      this.velocity = { x: (dx / dist) * this.speed, y: (dy / dist) * this.speed };
      this.position = { x: this.position.x + this.velocity.x * delta, y: this.position.y + this.velocity.y * delta };
    }
    if (dist > 0.01) this.facing = facingFrom(dx, dy);
  }

  knockback(from: Vector2, amount: number, grid: CollisionGrid): void {
    const d = distance(from, this.position) || 1;
    for (let moved = 0; moved < amount; moved += 4) {
      const next = {
        x: this.position.x + ((this.position.x - from.x) / d) * 4,
        y: this.position.y + ((this.position.y - from.y) / d) * 4,
      };
      if (!canStand(grid, next, this.size.width / 2 - 1)) break;
      this.position = next;
    }
    this.path = [];
    this.pathVersion = -1;
  }

  protected tickCharacter(delta: number): void {
    this.hurtTimer = Math.max(0, this.hurtTimer - delta);
    const moving = Math.hypot(this.velocity.x, this.velocity.y) > 1;
    this.stuckTime = !this.arrived && !moving ? this.stuckTime + delta : 0;
  }
  render(surface: RenderSurface, time: number): void {
    const moving = Math.hypot(this.velocity.x, this.velocity.y) > 1;
    const animation: Animation = this.hurtTimer > 0 ? 'hurt' : moving ? 'walk' : this.animation;
    surface.drawActor(this.id, this.sprite, this.position, animation, this.facing, time);
  }
  override serialize(): Record<string, unknown> {
    return { ...super.serialize(), health: this.health, facing: this.facing };
  }
}
