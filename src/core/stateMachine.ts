/** Minimal finite state machine with enter/exit hooks. */
export interface StateDef<C> {
  enter?(ctx: C, from: string | null): void;
  exit?(ctx: C, to: string): void;
}

export class StateMachine<S extends string, C> {
  current: S | null = null;
  constructor(
    private ctx: C,
    private states: Record<S, StateDef<C>>,
  ) {}

  go(next: S): void {
    const prev = this.current;
    if (prev) this.states[prev].exit?.(this.ctx, next);
    this.current = next;
    this.states[next].enter?.(this.ctx, prev);
  }

  is(s: S): boolean {
    return this.current === s;
  }
}
