import type { RenderSurface, Vector2 } from './types';

export type EntityType = 'player' | 'survivor' | 'ghost' | 'pet' | 'object';

export abstract class Entity {
  velocity: Vector2 = { x: 0, y: 0 };
  active = true;

  constructor(
    readonly id: string,
    readonly entityType: EntityType,
    public position: Vector2,
    readonly size: { width: number; height: number },
  ) {}

  abstract update(delta: number): void;
  abstract render(surface: RenderSurface, time: number): void;

  serialize(): Record<string, unknown> {
    return { id: this.id, type: this.entityType, position: { ...this.position }, active: this.active };
  }
}
