/** Keyboard state with remappable bindings. */
export type Action = 'up' | 'down' | 'left' | 'right' | 'drift' | 'item' | 'pause' | 'lookBack' | 'reset' | 'horn';

export const DEFAULT_KEYS: Record<Action, string[]> = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  drift: ['Space', 'ShiftRight', 'KeyK'],
  item: ['KeyX', 'KeyJ', 'ShiftLeft', 'ControlLeft'],
  pause: ['Escape', 'KeyP'],
  lookBack: ['KeyC'],
  reset: ['KeyR'],
  horn: ['KeyH'],
};

export class Keyboard {
  private down = new Set<string>();
  bindings: Record<Action, string[]> = structuredClone(DEFAULT_KEYS);
  onPress: ((a: Action) => void) | null = null;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.down.add(e.code);
      const a = this.actionFor(e.code);
      if (a) {
        if (a !== 'pause') e.preventDefault();
        this.onPress?.(a);
      }
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  actionFor(code: string): Action | null {
    for (const [a, keys] of Object.entries(this.bindings)) if (keys.includes(code)) return a as Action;
    return null;
  }

  held(a: Action): boolean {
    return this.bindings[a].some((k) => this.down.has(k));
  }
}
