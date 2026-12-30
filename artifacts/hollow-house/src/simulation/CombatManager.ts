import { TILE } from '../config/Constants';
import { DARK } from '../data/danger';
import type { Facing, Vector2 } from '../core/types';
import { distance } from '../core/types';
import type { Character } from '../entities/Character';
import type { Ghost } from '../entities/Ghost';
import type { CollisionGrid } from '../world/CollisionGrid';
import type { Door } from '../world/Door';
import { moveWithCollision, toTile } from '../ai/Steering';

export const ATTACK_RANGE = 46;
/** Top of the yard. */
const WILDS_EDGE = 16 * TILE;
export const PLAYER_DAMAGE = 12;
const DIR: Record<Facing, Vector2> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** True only for targets within range and inside the cone in front of the attacker. */
export function isInFront(from: Vector2, facing: Facing, target: Vector2, range = ATTACK_RANGE): boolean {
  const d = distance(from, target);
  if (d > range) return false;
  if (d < 10) return true;
  return ((target.x - from.x) * DIR[facing].x + (target.y - from.y) * DIR[facing].y) / d > 0.45;
}

export const DOOR_HIT = 6;

export interface GhostHooks {
  grid: CollisionGrid;
  door: Door;
  victims: () => Character[];
  /** Seconds between blows on the door. */
  doorCooldown: number;
  onDoorHit: () => void;
  onVictimHit: (victim: Character, damage: number) => void;
}

export class CombatManager {
  damage(target: Character, amount: number, from: Vector2, grid: CollisionGrid, push: number): boolean {
    target.health = Math.max(0, target.health - amount);
    target.hurtTimer = 0.3;
    target.knockback(from, push, grid);
    return target.health === 0;
  }

  /** Roaming ghosts drift near home, hunt you in the dark, and recoil from any flame. */
  updateWisp(wisp: Ghost, home: Vector2, delta: number, grid: CollisionGrid, ctx: {
    prey: Character | null; sight: number; flame: number; safe: (p: Vector2) => boolean; onHit: () => void;
  }): void {
    if (wisp.hurtTimer > 0.1) { wisp.velocity = { x: 0, y: 0 }; return; }
    const before = wisp.position;
    const gap = ctx.prey ? distance(wisp.position, ctx.prey.position) : Infinity;
    if (ctx.prey && gap < ctx.flame) {
      wisp.behaviorState = 'RETREAT';
      const step = (wisp.speed * delta) / (gap || 1);
      const away = { x: (wisp.position.x - ctx.prey.position.x) * step, y: (wisp.position.y - ctx.prey.position.y) * step };
      wisp.setDestination(null);
      wisp.position = moveWithCollision(grid, wisp.position, away.x, away.y, wisp.size.width / 2 - 1);
      wisp.velocity = { x: away.x / delta, y: away.y / delta };
    } else {
      const chasing = !!ctx.prey && !ctx.safe(ctx.prey.position) && gap < ctx.sight;
      if (chasing && gap <= TILE) {
        wisp.velocity = { x: 0, y: 0 };
        wisp.behaviorState = 'ATTACK';
        // A short wind-up, so meeting one is a warning before it is a wound.
        if (wisp.attackCooldown === 0) { wisp.attackCooldown = DARK.attackCooldown; ctx.onHit(); }
        return;
      }
      wisp.behaviorState = chasing ? 'CHASE' : 'APPROACH';
      const turn = Math.floor(wisp.age / 4) % 4;
      const [dx, dy] = [[2, 0], [0, 2], [-2, 0], [0, -2]][turn];
      const goal = chasing ? toTile(ctx.prey!.position) : { x: home.x + dx, y: home.y + dy };
      wisp.setDestination(grid.nearestWalkable(goal, toTile(wisp.position)));
      wisp.followPath(grid, delta);
    }
    // Never into torchlight, never into the house.
    if (ctx.safe(wisp.position) || wisp.position.y < WILDS_EDGE) { wisp.position = before; wisp.velocity = { x: 0, y: 0 }; }
  }

  updateGhost(ghost: Ghost, delta: number, hooks: GhostHooks): void {
    const { door, grid } = hooks;
    if (ghost.behaviorState === 'DEAD') return;
    if (ghost.hurtTimer > 0.1) { ghost.velocity = { x: 0, y: 0 }; return; }
    const porch = { x: door.tile.x, y: door.tile.y + 1 };
    const here = toTile(ghost.position);

    if (ghost.behaviorState === 'RETREAT') {
      ghost.setDestination(grid.nearestWalkable({ x: 29, y: 19 }));
      ghost.followPath(grid, delta);
      return;
    }
    const inside = here.y < door.tile.y;
    if (!inside && ghost.behaviorState !== 'BREACH') {
      ghost.targetEntityId = door.id;
      if (door.isBlocking) {
        ghost.setDestination(porch);
        ghost.followPath(grid, delta);
        if (ghost.arrived) {
          ghost.behaviorState = 'ATTACK_DOOR';
          ghost.facing = 'up';
          if (ghost.attackCooldown === 0) {
            ghost.attackCooldown = hooks.doorCooldown;
            door.damage(DOOR_HIT);
            hooks.onDoorHit();
          }
        } else ghost.behaviorState = 'APPROACH';
        return;
      }
      ghost.behaviorState = 'BREACH';
    }
    if (ghost.behaviorState === 'BREACH') {
      ghost.setDestination({ x: door.tile.x, y: door.tile.y - 1 });
      ghost.followPath(grid, delta);
      if (ghost.arrived) ghost.behaviorState = 'CHASE';
      return;
    }
    const victims = hooks.victims().sort((a, b) => distance(a.position, ghost.position) - distance(b.position, ghost.position));
    const victim = victims[0];
    if (!victim) return;
    ghost.targetEntityId = victim.id;
    if (distance(victim.position, ghost.position) <= TILE) {
      ghost.behaviorState = 'ATTACK';
      ghost.velocity = { x: 0, y: 0 };
      if (ghost.attackCooldown === 0) {
        ghost.attackCooldown = 1.6;
        hooks.onVictimHit(victim, ghost.damage);
      }
      return;
    }
    ghost.behaviorState = 'CHASE';
    ghost.setDestination(grid.nearestWalkable(toTile(victim.position), here));
    ghost.followPath(grid, delta);
  }
}
