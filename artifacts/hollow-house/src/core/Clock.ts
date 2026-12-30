import { GAME_MINUTES_PER_SECOND, START_MINUTE, STEP_SECONDS } from '../config/Constants';

export const isNightMinute = (m: number): boolean => m >= 20 * 60 || m < 6 * 60;

export class Clock {
  currentDay = 1;
  currentMinute = START_MINUTE;
  timeScale = 1;
  isPaused = false;

  /** Advances the clock and returns the game minutes that passed. */
  advance(seconds: number): number {
    if (this.isPaused) return 0;
    const minutes = seconds * GAME_MINUTES_PER_SECOND * this.timeScale;
    this.currentMinute += minutes;
    while (this.currentMinute >= 1440) {
      this.currentMinute -= 1440;
      this.currentDay++;
    }
    return minutes;
  }
  get isNight(): boolean { return isNightMinute(this.currentMinute); }
  format(): string {
    const total = Math.floor(this.currentMinute);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}

/** Accumulator that turns variable frame times into fixed simulation steps. */
export class FixedStepper {
  private accumulator = 0;
  constructor(private readonly step = STEP_SECONDS, private readonly maxSteps = 10) {}
  run(elapsedSeconds: number, tick: (dt: number) => void): number {
    this.accumulator = Math.min(this.accumulator + elapsedSeconds, this.step * this.maxSteps);
    let steps = 0;
    while (this.accumulator >= this.step - 1e-9) {
      tick(this.step);
      this.accumulator -= this.step;
      steps++;
    }
    return steps;
  }
}
