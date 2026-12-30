import type { CharacterState } from '../core/types';
import type { RecreationOption } from '../data/entertainment';

export interface Action {
  id: string;
  label: string;
  state: CharacterState;
  targetId: string | null;
  recreation?: RecreationOption;
}
export interface Candidate extends Action {
  basePriority: number;
  scheduleWeight?: number;
  personalityModifier?: number;
  skillModifier?: number;
  needModifier?: number;
  eventModifier?: number;
  valid?: boolean;
}

export function scoreAction(c: Candidate): number {
  const score = c.basePriority * (c.scheduleWeight ?? 1) * (c.personalityModifier ?? 1) *
    (c.skillModifier ?? 1) * (c.needModifier ?? 1) * (c.eventModifier ?? 1);
  return Math.min(100, Math.max(0, score));
}

export function chooseAction(candidates: Candidate[]): Candidate | null {
  let best: Candidate | null = null;
  for (const c of candidates)
    if (c.valid !== false && (!best || scoreAction(c) > scoreAction(best))) best = c;
  return best;
}
