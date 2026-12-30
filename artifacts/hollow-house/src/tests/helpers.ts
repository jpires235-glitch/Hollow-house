import { STEP_SECONDS } from '../config/Constants';
import type { GameState } from '../core/GameState';

export function run(game: GameState, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    game.step(STEP_SECONDS);
    each?.();
  }
}

/** Finish a furnishing immediately when another test only needs it as a ready fixture. */
export function buildFurnishingForFixture(game: GameState, objectId: string, tile?: { x: number; y: number }): boolean {
  const plan = game.homestead.plans().find((entry) => entry.furnishingId === objectId);
  if (!plan) return false;
  const target = tile ?? game.homestead.findBuildTile(plan);
  if (!target) return false;
  const site = game.homestead.startConstruction(plan.id, target);
  return !!site && game.homestead.addConstructionWork(site.id, plan.requiredWork);
}
