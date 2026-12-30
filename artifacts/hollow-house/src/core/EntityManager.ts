import type { Entity } from './Entity';
import type { RenderSurface } from './types';

export class EntityManager {
  private entities = new Map<string, Entity>();

  add<T extends Entity>(entity: T): T {
    if (this.entities.has(entity.id)) throw new Error(`Duplicate entity id: ${entity.id}`);
    this.entities.set(entity.id, entity);
    return entity;
  }
  remove(id: string): void { this.entities.delete(id); }
  get(id: string): Entity | undefined { return this.entities.get(id); }
  all(): Entity[] { return [...this.entities.values()]; }
  update(delta: number): void {
    for (const e of this.entities.values()) if (e.active) e.update(delta);
  }
  render(surface: RenderSurface, time: number): void {
    for (const e of this.entities.values()) if (e.active) e.render(surface, time);
  }
}
