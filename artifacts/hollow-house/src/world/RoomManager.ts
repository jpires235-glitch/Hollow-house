import type { Vector2 } from '../core/types';

export interface Room { id: string; name: string; x: number; y: number; w: number; h: number; floor: string }
export const ROOMS: Room[] = [
  { id: 'kitchen', name: 'Kitchen', x: 1, y: 1, w: 9, h: 6, floor: '#c9b088' },
  { id: 'library', name: 'Library', x: 11, y: 1, w: 9, h: 6, floor: '#8a5a3b' },
  { id: 'bedroom', name: 'Bedroom', x: 21, y: 1, w: 8, h: 6, floor: '#a8714a' },
  { id: 'workshop', name: 'Workshop', x: 1, y: 8, w: 9, h: 7, floor: '#8f7b62' },
  { id: 'living', name: 'Living room', x: 11, y: 8, w: 9, h: 7, floor: '#b07d4f' },
  { id: 'entrance', name: 'Entrance', x: 21, y: 8, w: 8, h: 7, floor: '#9c6f49' },
  { id: 'yard', name: 'Yard', x: 0, y: 16, w: 30, h: 4, floor: '#3f5a3c' },
  { id: 'hardware_store', name: 'Hardware store', x: 34, y: 29, w: 9, h: 11, floor: '#77736b' },
  { id: 'abandoned_library', name: 'Abandoned library', x: 56, y: 41, w: 12, h: 14, floor: '#77736b' },
  { id: 'chapel', name: 'Old chapel', x: 23, y: 58, w: 12, h: 11, floor: '#6b6480' },
  { id: 'forest', name: 'Forest', x: 0, y: 20, w: 72, h: 52, floor: '#35503a' },
];
export const roomAt = (t: Vector2): Room | null =>
  ROOMS.find((r) => t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h) ?? null;
