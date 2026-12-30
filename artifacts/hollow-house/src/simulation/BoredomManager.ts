import type { EventBus } from '../core/EventBus';
import type { CharacterState, Hobby, SurvivorData } from '../core/types';
import { clamp } from '../core/types';

export const BOREDOM_RATES = {
  repetitiveWorkPerHour: 0.5,
  inactivityPerHour: 1,
  inactivityGraceMinutes: 120,
  entertainmentSatisfactionFadePerMinute: 0.08,
  recreationCooldownMinutes: 60,
} as const;

export interface BoredomUpdate {
  state: CharacterState;
  actionId: string;
  taskType: string | null;
  gameMinutes: number;
  now: number;
  emergency: boolean;
}

const band = (value: number): number => value <= 20 ? 0 : value <= 40 ? 1 : value <= 60 ? 2 : value <= 80 ? 3 : 4;
const commentForBand = (level: number): string => [
  'It’s nice to have a quiet afternoon.',
  'I could use something different to do.',
  'I’m getting a little restless. Maybe I’ll find a hobby.',
  'We’ve been doing the same thing every day.',
  'I’d love something new to do around here.',
][level];

export class BoredomManager {
  private pendingIncreases = new Map<string, number>();
  constructor(private readonly bus: EventBus) {}

  update(s: SurvivorData, context: BoredomUpdate): void {
    const b = s.boredom;
    const minutes = Math.max(0, context.gameMinutes);
    if (minutes === 0 || context.emergency || context.state === 'SLEEPING') return;

    b.entertainment = Math.max(0, b.entertainment - minutes * BOREDOM_RATES.entertainmentSatisfactionFadePerMinute);
    const isRecreation = context.actionId.startsWith('recreation:');
    const isWork = !isRecreation && (
      context.state === 'WORKING' || context.state === 'REPAIRING' ||
      (context.state === 'READING' && context.taskType === 'RESEARCH')
    );
    let gain = 0;

    if (isWork) {
      b.inactiveMinutes = 0;
      b.consecutiveWorkMinutes += minutes;
      b.lastActivityTime = context.now;
      gain = (minutes / 60) * BOREDOM_RATES.repetitiveWorkPerHour;
    } else if (context.state === 'IDLE' && context.actionId === 'idle') {
      const before = b.inactiveMinutes;
      b.inactiveMinutes += minutes;
      b.consecutiveWorkMinutes = 0;
      const eligibleMinutes = Math.max(0, b.inactiveMinutes - BOREDOM_RATES.inactivityGraceMinutes) -
        Math.max(0, before - BOREDOM_RATES.inactivityGraceMinutes);
      gain = (eligibleMinutes / 60) * BOREDOM_RATES.inactivityPerHour;
    } else {
      b.inactiveMinutes = 0;
      b.consecutiveWorkMinutes = 0;
      b.lastActivityTime = context.now;
    }

    if (gain > 0) this.change(s, gain, context.now, true);
  }

  reduceForActivity(s: SurvivorData, hobby: Hobby, value: number, now: number, partnerId: string | null): number {
    const b = s.boredom;
    const favorite = b.favoriteHobbies.includes(hobby);
    const disliked = b.dislikedHobbies.includes(hobby);
    const preferredPartner = partnerId !== null && b.preferredSocialPartners.includes(partnerId);
    const varied = b.lastCompletedHobby !== null && b.lastCompletedHobby !== hobby;
    const amount = clamp(4 + value * 0.1 + (favorite ? 3 : 0) - (disliked ? 3 : 0) +
      (preferredPartner ? 1 : 0) + (varied ? 1 : 0), 5, 12);
    b.lastCompletedHobby = hobby;
    b.recreationCooldownUntil = now + BOREDOM_RATES.recreationCooldownMinutes;
    b.entertainment = clamp(b.entertainment + value + (favorite ? 10 : 0) - (disliked ? 12 : 0));
    this.change(s, -amount, now, false, hobby);
    return amount;
  }

  private change(s: SurvivorData, delta: number, now: number, increase: boolean, hobby?: Hobby): void {
    const b = s.boredom;
    const old = b.boredom;
    b.boredom = clamp(old + delta);
    if (increase) {
      const accumulated = (this.pendingIncreases.get(s.id) ?? 0) + b.boredom - old;
      if (band(old) !== band(b.boredom) && band(b.boredom) > band(old))
        b.recentComment = commentForBand(band(b.boredom));
      if (accumulated >= 0.25 || band(old) !== band(b.boredom)) {
        this.bus.emit('BoredomIncreased', { survivorId: s.id, amount: accumulated, boredom: b.boredom });
        this.pendingIncreases.delete(s.id);
      } else this.pendingIncreases.set(s.id, accumulated);
    } else if (hobby) {
      this.pendingIncreases.delete(s.id);
      b.lastActivityTime = now;
      if (band(old) > 0 && band(b.boredom) < band(old))
        b.recentComment = b.boredom <= 20 ? 'That was lovely. I feel like myself again.' : 'It’s nice having something different to do.';
      this.bus.emit('BoredomReduced', { survivorId: s.id, amount: old - b.boredom, boredom: b.boredom, hobby });
    }
  }
}
