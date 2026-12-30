import { clamp, type CharacterState, type SurvivorData } from '../core/types';

export class NeedsManager {
  update(s: SurvivorData, state: CharacterState, minutes: number, comfortable: boolean): void {
    const hours = minutes / 60;
    const asleep = state === 'SLEEPING';
    s.hunger = clamp(s.hunger - hours * (asleep ? 1.5 : 4));
    s.energy = clamp(s.energy + hours * (asleep ? 12 : -3.5));
    let morale = comfortable ? 2 : -0.8;
    if (state === 'SOCIALIZING') morale += 6;
    if (s.hunger < 25) morale -= 3;
    s.morale = clamp(s.morale + hours * morale);
  }
  eat(s: SurvivorData, amount = 45): void { s.hunger = clamp(s.hunger + amount); }
  sleepThroughNight(s: SurvivorData): void {
    s.energy = 100;
    s.health = clamp(s.health + 40);
    s.hunger = clamp(s.hunger - 10);
  }
}
