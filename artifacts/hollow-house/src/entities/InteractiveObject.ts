import { TILE } from '../config/Constants';
import { Entity } from '../core/Entity';
import type { RenderSurface, Vector2 } from '../core/types';

export type ObjectType =
  | 'Door' | 'Bookshelf' | 'ReadingDesk' | 'Workbench' | 'Bed' | 'Kitchen' | 'StorageChest'
  | 'Fireplace' | 'Furniture' | 'Damaged' | 'ResourcePile' | 'SearchContainer' | 'Torch'
  | 'Guitar' | 'ChessTable' | 'DrawingDesk' | 'Garden' | 'PlayingCards'
  | 'Tree' | 'ConstructionSite' | 'Stockpile';

export interface ObjectDefinition {
  id: string;
  type: ObjectType;
  name: string;
  tile: Vector2;
  w?: number;
  h?: number;
  blocking?: boolean;
  isInteractable?: boolean;
  dynamic?: boolean;
  durability?: number;
  metadata?: Record<string, string | number | boolean>;
}

export class InteractiveObject extends Entity {
  readonly objectType: ObjectType;
  readonly name: string;
  tile: Vector2;
  readonly w: number;
  readonly h: number;
  readonly dynamic: boolean;
  private readonly baseBlocking: boolean;
  private readonly baseInteractable: boolean;
  readonly interactionRadius = TILE * 1.25;
  durability: number;
  metadata: Record<string, string | number | boolean>;

  constructor(def: ObjectDefinition) {
    const w = def.w ?? 1;
    const h = def.h ?? 1;
    super(def.id, 'object', { x: (def.tile.x + w / 2) * TILE, y: (def.tile.y + h / 2) * TILE }, { width: w * TILE, height: h * TILE });
    this.objectType = def.type;
    this.name = def.name;
    this.tile = { ...def.tile };
    this.w = w;
    this.h = h;
    this.dynamic = def.dynamic ?? false;
    this.baseBlocking = def.blocking ?? true;
    this.baseInteractable = def.isInteractable ?? true;
    this.durability = def.durability ?? 100;
    this.metadata = { ...def.metadata };
  }
  get built(): boolean { return this.metadata.built !== false && !(this.objectType === 'Tree' && this.metadata.stumpRemoved === true); }
  get blocking(): boolean {
    return (this.built || this.metadata.constructionStarted === true) && this.baseBlocking &&
      !(this.objectType === 'Tree' && this.metadata.cleared === true) &&
      !(this.objectType === 'ConstructionSite' && this.metadata.completed !== true);
  }
  get isInteractable(): boolean { return (this.built || this.metadata.constructionStarted === true) && this.baseInteractable; }
  moveToTile(tile: Vector2): void {
    this.tile = { x: Math.floor(tile.x), y: Math.floor(tile.y) };
    this.position = {
      x: (this.tile.x + this.w / 2) * TILE,
      y: (this.tile.y + this.h / 2) * TILE,
    };
  }
  /** Distance from a point to the nearest edge of the object. */
  distanceTo(p: Vector2): number {
    const dx = Math.max(Math.abs(p.x - this.position.x) - this.size.width / 2, 0);
    const dy = Math.max(Math.abs(p.y - this.position.y) - this.size.height / 2, 0);
    return Math.hypot(dx, dy);
  }
  update(): void {}
  render(_surface: RenderSurface, _time: number): void {}
  override serialize() {
    return {
      id: this.id,
      tile: { ...this.tile },
      durability: this.durability,
      metadata: { ...this.metadata },
      ...(this.dynamic ? {
        dynamic: true,
        objectType: this.objectType,
        name: this.name,
        w: this.w,
        h: this.h,
        blocking: this.baseBlocking,
        isInteractable: this.baseInteractable,
      } : {}),
    };
  }
}
