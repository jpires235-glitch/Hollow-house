import type { Vector2 } from '../core/types';

export interface NavTile {
  x: number;
  y: number;
  walkable: boolean;
  movementCost: number;
  blockingObjectId?: string;
}

export class CollisionGrid {
  private tiles: NavTile[] = [];
  /** Bumped whenever walkability changes, so cached paths know they are stale. */
  version = 0;

  constructor(readonly width: number, readonly height: number) {
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) this.tiles.push({ x, y, walkable: true, movementCost: 1 });
  }
  inBounds(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  get(x: number, y: number): NavTile | undefined {
    return this.inBounds(x, y) ? this.tiles[y * this.width + x] : undefined;
  }
  isWalkable(x: number, y: number): boolean { return this.get(x, y)?.walkable ?? false; }
  setBlocked(x: number, y: number, blocked: boolean, objectId?: string): void {
    const tile = this.get(x, y);
    if (!tile || tile.walkable === !blocked) return;
    tile.walkable = !blocked;
    tile.blockingObjectId = blocked ? objectId : undefined;
    this.version++;
  }
  /** Closest walkable tile to `target`, preferring ones near `from`. */
  nearestWalkable(target: Vector2, from: Vector2 = target): Vector2 | null {
    for (let r = 0; r <= 4; r++) {
      let best: Vector2 | null = null;
      let bestScore = Infinity;
      for (let y = target.y - r; y <= target.y + r; y++)
        for (let x = target.x - r; x <= target.x + r; x++) {
          if (Math.abs(x - target.x) + Math.abs(y - target.y) !== r || !this.isWalkable(x, y)) continue;
          const score = Math.abs(x - from.x) + Math.abs(y - from.y);
          if (score < bestScore) { best = { x, y }; bestScore = score; }
        }
      if (best) return best;
    }
    return null;
  }
}
