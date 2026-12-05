/**
 * Touch controls: steering buttons or an analog joystick on the left, gas / brake / drift / item on the
 * right. Pointer events; preventDefault on the control layer only (so menus still get clicks).
 */
export type TouchSteer = 'buttons' | 'joystick';

export interface TouchState {
  active: boolean;
  steer: number;
  analog: boolean;
  throttle: number;
  brake: number;
  drift: boolean;
  item: boolean;
  aim: number;
}

export class TouchControls {
  readonly el: HTMLDivElement;
  state: TouchState = {
    active: false,
    steer: 0,
    analog: false,
    throttle: 0,
    brake: 0,
    drift: false,
    item: false,
    aim: 0,
  };
  private held = new Map<number, string>();
  private stickId = -1;
  private stickOrigin = { x: 0, y: 0 };
  private knob: HTMLDivElement;
  private base: HTMLDivElement;
  autoAccelerate = false;
  onItem: (() => void) | null = null;

  constructor(
    parent: HTMLElement,
    private mode: TouchSteer = 'buttons',
  ) {
    this.el = document.createElement('div');
    this.el.className = 'touch-controls';
    this.el.innerHTML = `
      <div class="tc-left">
        <button class="tc-btn tc-steer" data-k="left" aria-label="Steer left">◀</button>
        <button class="tc-btn tc-steer" data-k="right" aria-label="Steer right">▶</button>
        <div class="tc-stick"><div class="tc-knob"></div></div>
      </div>
      <div class="tc-right">
        <button class="tc-btn tc-item" data-k="item" aria-label="Use item">ITEM</button>
        <button class="tc-btn tc-drift" data-k="drift" aria-label="Hop and drift">DRIFT</button>
        <button class="tc-btn tc-brake" data-k="brake" aria-label="Brake or reverse">BRAKE / REV</button>
        <button class="tc-btn tc-gas" data-k="gas" aria-label="Accelerate">GO</button>
      </div>`;
    parent.appendChild(this.el);
    this.base = this.el.querySelector('.tc-stick') as HTMLDivElement;
    this.knob = this.el.querySelector('.tc-knob') as HTMLDivElement;
    this.setMode(mode);
    const opts = { passive: false } as AddEventListenerOptions;
    this.el.addEventListener('pointerdown', (e) => this.down(e), opts);
    this.el.addEventListener('pointermove', (e) => this.move(e), opts);
    this.el.addEventListener('pointerup', (e) => this.up(e), opts);
    this.el.addEventListener('pointercancel', (e) => this.up(e), opts);
    for (const t of ['touchstart', 'touchend', 'touchmove'] as const)
      this.el.addEventListener(t, (e) => e.preventDefault(), opts);
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setMode(m: TouchSteer): void {
    this.mode = m;
    this.el.classList.toggle('joystick', m === 'joystick');
  }

  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }

  private keyAt(e: PointerEvent): string | null {
    const t = (e.target as HTMLElement).closest('[data-k]') as HTMLElement | null;
    return t?.dataset.k ?? null;
  }

  private down(e: PointerEvent): void {
    e.preventDefault();
    this.state.active = true;
    if (this.mode === 'joystick' && (e.target as HTMLElement).closest('.tc-left')) {
      this.stickId = e.pointerId;
      const r = this.base.getBoundingClientRect();
      this.stickOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.move(e);
    } else {
      const k = this.keyAt(e);
      if (k) {
        this.held.set(e.pointerId, k);
        if (k === 'item') this.onItem?.();
      }
    }
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    this.refresh();
  }

  private move(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      const dx = e.clientX - this.stickOrigin.x;
      const dy = e.clientY - this.stickOrigin.y;
      const r = 50;
      const cx = Math.max(-r, Math.min(r, dx));
      const cy = Math.max(-r, Math.min(r, dy));
      this.knob.style.transform = `translate(${cx}px, ${cy}px)`;
      this.state.steer = -cx / r;
      this.state.aim = cy < -r * 0.6 ? 1 : cy > r * 0.6 ? -1 : 0;
    } else if (this.held.has(e.pointerId)) {
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const k = (el?.closest('[data-k]') as HTMLElement | null)?.dataset.k;
      if (k && k !== 'item') this.held.set(e.pointerId, k);
    }
    this.refresh();
  }

  private up(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      this.stickId = -1;
      this.state.steer = 0;
      this.state.aim = 0;
      this.knob.style.transform = '';
    }
    this.held.delete(e.pointerId);
    this.refresh();
  }

  private refresh(): void {
    const keys = new Set(this.held.values());
    if (this.mode === 'buttons') {
      this.state.steer = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0);
      this.state.analog = false;
    } else this.state.analog = true;
    this.state.throttle = keys.has('gas') || (this.autoAccelerate && !keys.has('brake')) ? 1 : 0;
    this.state.brake = keys.has('brake') ? 1 : 0;
    this.state.drift = keys.has('drift');
    this.state.item = keys.has('item');
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-k]'))
      b.classList.toggle('on', keys.has(b.dataset.k!));
  }
}
