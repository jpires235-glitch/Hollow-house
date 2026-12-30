import type { SkillType, SurvivorData } from '../core/types';

export const MAX_SKILL_LEVEL = 5;
export const SKILL_POINTS_PER_LEVEL = 100;
export const SKILL_POINTS_PER_ACTIVITY = 25;

/** Awards activity progress and returns the resulting skill level. */
export function awardSkillProgress(survivor: SurvivorData, skill: SkillType, points: number): number {
  const level = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(survivor.skills[skill])));
  survivor.skills[skill] = level;
  survivor.skillProgress ??= { construction: 0, combat: 0, farming: 0, research: 0 };
  if (level >= MAX_SKILL_LEVEL || !Number.isFinite(points) || points <= 0) {
    if (level >= MAX_SKILL_LEVEL) survivor.skillProgress[skill] = 0;
    return level;
  }
  const total = Math.max(0, survivor.skillProgress[skill] ?? 0) + points;
  const levelsGained = Math.floor(total / SKILL_POINTS_PER_LEVEL);
  const nextLevel = Math.min(MAX_SKILL_LEVEL, level + levelsGained);
  survivor.skills[skill] = nextLevel;
  survivor.skillProgress[skill] = nextLevel >= MAX_SKILL_LEVEL ? 0 : total - (nextLevel - level) * SKILL_POINTS_PER_LEVEL;
  return nextLevel;
}
