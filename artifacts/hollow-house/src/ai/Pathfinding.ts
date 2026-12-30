import type { Vector2 } from '../core/types';
import type { CollisionGrid } from '../world/CollisionGrid';

const manhattan = (a: Vector2, b: Vector2) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** A* on tile coordinates. Returns the tiles after `start`, or [] if unreachable or already there. */
export function findPath(start: Vector2, destination: Vector2, collisionGrid: CollisionGrid): Vector2[] {
  if (!collisionGrid.isWalkable(destination.x, destination.y)) return [];
  const w = collisionGrid.width;
  const key = (p: Vector2) => p.y * w + p.x;
  const open: { p: Vector2; f: number }[] = [{ p: start, f: manhattan(start, destination) }];
  const cost = new Map<number, number>([[key(start), 0]]);
  const parent = new Map<number, Vector2>();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const { p } = open.splice(bi, 1)[0];
    if (p.x === destination.x && p.y === destination.y) {
      const path: Vector2[] = [];
      let cur = p;
      while (key(cur) !== key(start)) {
        path.unshift(cur);
        cur = parent.get(key(cur))!;
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (!collisionGrid.isWalkable(n.x, n.y)) continue;
      const g = cost.get(key(p))! + collisionGrid.get(n.x, n.y)!.movementCost;
      if (g >= (cost.get(key(n)) ?? Infinity)) continue;
      cost.set(key(n), g);
      parent.set(key(n), p);
      open.push({ p: n, f: g + manhattan(n, destination) });
    }
  }
  return [];
}
