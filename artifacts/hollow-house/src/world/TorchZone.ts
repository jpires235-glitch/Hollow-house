import { distance, type Vector2 } from '../core/types';

/** A protected radius around a lit torch. Restoration arrives in Stage 9. */
export interface TorchZone { id: string; position: Vector2; radius: number; restored: boolean }
export const isProtected = (p: Vector2, zones: TorchZone[]): boolean =>
  zones.some((z) => z.restored && distance(p, z.position) <= z.radius);
