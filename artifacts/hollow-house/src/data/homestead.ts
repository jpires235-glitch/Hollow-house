import type { Vector2 } from '../core/types';
import { ENTERTAINMENT_OBJECTS } from './entertainment';
import { OBJECTS } from './objects';

export interface ConstructionPlan {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  cost: Record<string, number>;
  researchUnlock?: string;
  requiredWork: number;
  furnishingId?: string;
  requiredRoom?: string;
}

const HOMESTEAD_PLANS: ConstructionPlan[] = [
  {
    id: 'sawmill', name: 'Sawmill', description: 'Turns two logs into three lumber planks.',
    width: 2, height: 2, cost: { log: 6, stone: 4 }, researchUnlock: 'build_sawmill', requiredWork: 420,
  },
  {
    id: 'woodshed', name: 'Woodshed', description: 'Adds 150 places to shared storage capacity.',
    width: 3, height: 2, cost: { plank: 6, stone: 4, log: 2 }, researchUnlock: 'build_woodshed', requiredWork: 600,
  },
  {
    id: 'smokehouse', name: 'Smokehouse', description: 'Preserves gathered food and branches into provisions for household meals.',
    width: 3, height: 2, cost: { plank: 4, stone: 3, branch: 4 }, researchUnlock: 'build_sawmill', requiredWork: 500,
  },
];

const FURNISHING_PLANS: ConstructionPlan[] = ENTERTAINMENT_OBJECTS.flatMap((definition) => {
  if (!definition.buildCost || !definition.buildWork) return [];
  const object = OBJECTS.find((entry) => entry.id === definition.id);
  if (!object) return [];
  return [{
    id: `furnishing_${definition.id}`,
    name: object.name,
    description: `Build the ${object.name.toLowerCase()} for the ${definition.requiredRoom.replace('_', ' ')}.`,
    width: object.w ?? 1,
    height: object.h ?? 1,
    cost: { ...definition.buildCost },
    requiredWork: definition.buildWork,
    furnishingId: definition.id,
    requiredRoom: definition.requiredRoom,
  }];
});

export const CONSTRUCTION_PLANS: ConstructionPlan[] = [...HOMESTEAD_PLANS, ...FURNISHING_PLANS];

export const BUILD_YARD = { x: 9, y: 16, width: 9, height: 4 };
export const TREE_HIT_COST = 7;
export const TREE_DAMAGE = { basic: 24, iron: 42 };
export const EMPTY_STOCKPILE_TARGETS: Record<string, number> = {
  log: 8,
  branch: 10,
  plank: 12,
  iron_scrap: 6,
};

export function planTileCandidates(plan: ConstructionPlan): Vector2[] {
  const result: Vector2[] = [];
  for (let y = BUILD_YARD.y; y <= BUILD_YARD.y + BUILD_YARD.height - plan.height; y++)
    for (let x = BUILD_YARD.x; x <= BUILD_YARD.x + BUILD_YARD.width - plan.width; x++)
      result.push({ x, y });
  return result;
}
