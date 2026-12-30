import { TILE } from '../config/Constants';
import { StateMachine, type State } from '../ai/StateMachine';
import type { Action } from '../ai/DecisionEngine';
import type { Animation, CharacterState, SurvivorData, Vector2 } from '../core/types';
import { Character } from './Character';

/** What survivor states need from the world. Implemented by GameState. */
export interface SurvivorWorld {
  performActivity(s: Survivor, delta: number): void;
  threatActive(): boolean;
}
interface Ctx { s: Survivor; world: SurvivorWorld }

const ANIMATION: Record<CharacterState, Animation> = {
  IDLE: 'idle', WALKING: 'idle', WORKING: 'work', READING: 'read', SOCIALIZING: 'idle', REPAIRING: 'repair',
  DEFENDING: 'combat', FLEEING: 'idle', SLEEPING: 'sleep', FOLLOWING: 'idle', INTERRUPTED: 'idle',
};
/** Seconds a survivor is startled before responding to an emergency. */
export const INTERRUPT_SECONDS = 0.8;

function makeState(name: CharacterState): State<CharacterState, Ctx> {
  return {
    enter: ({ s }) => {
      s.animation = name === 'READING' && s.action.id === 'research' ? 'research' : ANIMATION[name];
      s.behaviorState = name;
      s.data.currentState = name;
    },
    update: ({ s, world }, delta) => {
      if (name === 'INTERRUPTED') { s.velocity = { x: 0, y: 0 }; return; }
      world.performActivity(s, delta);
    },
    exit: ({ s }) => { s.velocity = { x: 0, y: 0 }; },
    transition: ({ s, world }) => {
      const goal = s.action.state;
      if (name === 'WALKING') return s.arrived ? goal : null;
      if (name === 'INTERRUPTED') return s.machine.elapsed >= INTERRUPT_SECONDS && !s.needsDecision ? 'WALKING' : null;
      if (name === 'DEFENDING' && !world.threatActive()) return 'WALKING';
      // The destination changed under us, so walk there first.
      if (!s.arrived && goal !== 'DEFENDING' && goal !== 'FOLLOWING' && goal !== 'FLEEING') return 'WALKING';
      return goal !== name ? goal : null;
    },
  };
}

export class Survivor extends Character {
  action: Action = { id: 'idle', label: 'Settling in', state: 'IDLE', targetId: null };
  decisionTimer = 0;
  needsDecision = true;
  following = false;
  attackCooldown = 0;
  machine: StateMachine<CharacterState, Ctx>;

  constructor(public data: SurvivorData, world: SurvivorWorld) {
    super(data.id, 'survivor', data.id, { x: data.position.x * TILE + TILE / 2, y: data.position.y * TILE + TILE / 2 }, 72);
    this.health = data.health;
    const names = Object.keys(ANIMATION) as CharacterState[];
    const states = Object.fromEntries(names.map((n) => [n, makeState(n)])) as Record<CharacterState, State<CharacterState, Ctx>>;
    this.machine = new StateMachine(states, 'IDLE', { s: this, world });
  }
  get state(): CharacterState { return this.machine.current; }
  get activity(): string {
    return this.state === 'WALKING' ? `On the way: ${this.action.label.toLowerCase()}` : this.state === 'INTERRUPTED' ? 'Startled!' : this.action.label;
  }
  apply(action: Action, destination: Vector2 | null): void {
    this.action = action;
    this.setDestination(destination);
  }
  update(delta: number): void {
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.machine.update(delta);
    this.tickCharacter(delta);
    this.data.health = this.health;
    this.data.position = { x: this.position.x / TILE - 0.5, y: this.position.y / TILE - 0.5 };
  }
  override serialize(): Record<string, unknown> {
    return { ...this.data, schedule: this.data.schedule.map((e) => ({ ...e })), following: this.following };
  }
}
