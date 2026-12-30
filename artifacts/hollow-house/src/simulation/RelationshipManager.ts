import { clamp, type SurvivorData } from '../core/types';

export type RelationshipEvent = 'protected' | 'request_fulfilled' | 'hunger_ignored' | 'shared_project' | 'chat' | 'gift_meal' | 'personal_question';

export const RELATIONSHIP_EFFECTS: Record<RelationshipEvent, { respect: number; affection: number; text: string }> = {
  protected: { respect: 5, affection: 0, text: 'You protected them' },
  request_fulfilled: { respect: 0, affection: 8, text: 'You fulfilled a personal request' },
  hunger_ignored: { respect: -3, affection: 0, text: 'They went hungry' },
  shared_project: { respect: 3, affection: 2, text: 'Finished a shared project' },
  chat: { respect: 1, affection: 2, text: 'Had a friendly chat' },
  gift_meal: { respect: 2, affection: 3, text: 'You shared a meal' },
  personal_question: { respect: 1, affection: 1, text: 'Listened to something personal' },
};

export interface RelationshipLogEntry { survivorId: string; text: string; respect: number; affection: number; day: number; minute: number }

export class RelationshipManager {
  log: RelationshipLogEntry[] = [];

  apply(s: SurvivorData, event: RelationshipEvent, day = 1, minute = 0): void {
    const effect = RELATIONSHIP_EFFECTS[event];
    s.respect = clamp(s.respect + effect.respect);
    s.affection = clamp(s.affection + effect.affection);
    this.log.unshift({ survivorId: s.id, text: effect.text, respect: effect.respect, affection: effect.affection, day, minute: Math.floor(minute) });
    this.log.length = Math.min(this.log.length, 40);
  }
  bond(a: SurvivorData, b: SurvivorData, amount: number): void {
    a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + amount);
    b.relationships[a.id] = clamp((b.relationships[a.id] ?? 0) + amount);
  }
}

export function respectTier(respect: number): string {
  if (respect >= 100) return 'Trusted leader';
  if (respect >= 80) return 'Advanced assignments';
  if (respect >= 60) return 'Dangerous assignments';
  if (respect >= 40) return 'Regular work';
  if (respect >= 20) return 'Simple cooperation';
  return 'Basic requests only';
}
