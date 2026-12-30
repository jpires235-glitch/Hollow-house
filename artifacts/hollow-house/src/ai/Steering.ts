import { TILE } from '../config/Constants';
import type { Facing, Vector2 } from '../core/types';
import type { CollisionGrid } from '../world/CollisionGrid';

export const toTile = (p: Vector2): Vector2 => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) });
export const tileCenter = (t: Vector2): Vector2 => ({ x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 });

export function facingFrom(dx: number, dy: number): Facing {
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

export function canStand(grid: CollisionGrid, p: Vector2, half: number): boolean {
  for (const x of [p.x - half, p.x + half])
    for (const y of [p.y - half, p.y + half])
      if (!grid.isWalkable(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  return true;
}

/** Axis-separated movement so bodies slide along walls instead of sticking. */
export function moveWithCollision(grid: CollisionGrid, pos: Vector2, dx: number, dy: number, half: number): Vector2 {
  const next = { ...pos };
  if (canStand(grid, { x: next.x + dx, y: next.y }, half)) next.x += dx;
  if (canStand(grid, { x: next.x, y: next.y + dy }, half)) next.y += dy;
  return next;
}
