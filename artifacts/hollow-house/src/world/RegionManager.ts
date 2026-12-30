import type { Vector2 } from '../core/types';

/** Named, walkable areas in the connected world, expressed in map tiles. */
export interface Region {
  id: string;
  name: string;
  explorable: boolean;
  bounds: { x: number; y: number; width: number; height: number };
}

export const REGIONS: Region[] = [
  { id: 'old_country_house', name: 'The old country house', explorable: true, bounds: { x: 0, y: 0, width: 30, height: 20 } },
  { id: 'hardware_store', name: 'Hardware store', explorable: true, bounds: { x: 34, y: 29, width: 9, height: 11 } },
  { id: 'old_chapel', name: 'Old chapel', explorable: true, bounds: { x: 23, y: 58, width: 12, height: 11 } },
  { id: 'abandoned_library', name: 'Abandoned library', explorable: true, bounds: { x: 56, y: 41, width: 12, height: 14 } },
  { id: 'forest', name: 'Forest', explorable: true, bounds: { x: 0, y: 20, width: 72, height: 52 } },
  ...['Overgrown farm', 'Old school', 'Ruined settlement', 'Campground'].map((name) => ({
    id: name.toLowerCase().replace(/ /g, '_'),
    name,
    explorable: false,
    bounds: { x: 0, y: 0, width: 0, height: 0 },
  })),
];

export function regionAt(tile: Vector2): Region | undefined {
  return REGIONS.find(({ bounds }) =>
    bounds.width > 0 && tile.x >= bounds.x && tile.x < bounds.x + bounds.width &&
    tile.y >= bounds.y && tile.y < bounds.y + bounds.height);
}
