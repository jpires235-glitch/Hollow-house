export interface State<S extends string, C> {
  enter(context: C): void;
  update(context: C, delta: number): void;
  exit(context: C): void;
  /** Return the next state, or null to stay. */
  transition(context: C): S | null;
}

export class StateMachine<S extends string, C> {
  elapsed = 0;
  constructor(private states: Record<S, State<S, C>>, public current: S, private context: C) {}
  change(next: S): void {
    if (next === this.current) return;
    this.states[this.current].exit(this.context);
    this.current = next;
    this.elapsed = 0;
    this.states[next].enter(this.context);
  }
  update(delta: number): void {
    this.elapsed += delta;
    this.states[this.current].update(this.context, delta);
    const next = this.states[this.current].transition(this.context);
    if (next) this.change(next);
  }
}
