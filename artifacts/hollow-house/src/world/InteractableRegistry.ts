import type { InteractiveObject } from '../entities/InteractiveObject';
import type { Vector2 } from '../core/types';

export class InteractableRegistry {
  private objects = new Map<string, InteractiveObject>();
  register(o: InteractiveObject): void { this.objects.set(o.id, o); }
  get(id: string): InteractiveObject | undefined { return this.objects.get(id); }
  all(): InteractiveObject[] { return [...this.objects.values()]; }
  nearest(p: Vector2): { object: InteractiveObject; distance: number } | null {
    let best: { object: InteractiveObject; distance: number } | null = null;
    for (const object of this.objects.values()) {
      if (!object.isInteractable) continue;
      const d = object.distanceTo(p);
      if (d <= object.interactionRadius && (!best || d < best.distance)) best = { object, distance: d };
    }
    return best;
  }
}
