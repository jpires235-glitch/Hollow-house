import { isNightMinute } from '../core/Clock';
import { FIRST_GHOST_SECONDS } from '../config/Constants';

export type EventPhase = 'start' | 'active' | 'resolved';
export interface WorldEvent { id: string; type: 'ghost_attack'; phase: EventPhase; elapsed: number }

/** Seeded generator so simulations are repeatable. */
export class Random {
  constructor(public seed = 1) {}
  next(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
}

export class WorldEventManager {
  current: WorldEvent | null = null;
  attacks = 0;
  playSeconds = 0;
  private sinceAttack = 0;
  private rollTimer = 0;
  constructor(private rng = new Random(7)) {}

  /** Returns true when a new attack should begin. */
  update(seconds: number, gameMinutes: number, minuteOfDay: number, odds = 1): boolean {
    this.playSeconds += seconds;
    if (this.current && this.current.phase !== 'resolved') {
      this.current.elapsed += seconds;
      if (this.current.phase === 'start' && this.current.elapsed > 3) this.current.phase = 'active';
      return false;
    }
    if (this.attacks === 0) return this.playSeconds >= FIRST_GHOST_SECONDS;
    this.sinceAttack += gameMinutes;
    this.rollTimer += gameMinutes;
    if (this.rollTimer < 60) return false;
    this.rollTimer -= 60;
    return this.sinceAttack >= 240 && this.rng.next() < (isNightMinute(minuteOfDay) ? 0.3 : 0.06) * odds;
  }
  start(): WorldEvent {
    this.attacks++;
    this.sinceAttack = 0;
    return (this.current = { id: `attack_${this.attacks}`, type: 'ghost_attack', phase: 'start', elapsed: 0 });
  }
  resolve(): void { if (this.current) this.current.phase = 'resolved'; }
  get isAttackActive(): boolean { return !!this.current && this.current.phase !== 'resolved'; }
  serialize() { return { current: this.current && { ...this.current }, attacks: this.attacks, playSeconds: this.playSeconds, sinceAttack: this.sinceAttack, seed: this.rng.seed }; }
  restore(d: ReturnType<WorldEventManager['serialize']>): void {
    this.current = d.current && { ...d.current };
    this.attacks = d.attacks;
    this.playSeconds = d.playSeconds;
    this.sinceAttack = d.sinceAttack;
    this.rng.seed = d.seed;
  }
}
