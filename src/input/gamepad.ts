/** Standard-mapping gamepad: left stick / d-pad steer, A/RT accelerate, B/LT brake, RB/X drift, LB/Y item. */
export interface PadState {
  connected: boolean;
  steer: number;
  throttle: number;
  brake: number;
  drift: boolean;
  item: boolean;
  aim: number;
  pause: boolean;
}

const DEAD = 0.15;

export function readGamepad(): PadState {
  const s: PadState = {
    connected: false,
    steer: 0,
    throttle: 0,
    brake: 0,
    drift: false,
    item: false,
    aim: 0,
    pause: false,
  };
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) continue;
    s.connected = true;
    const ax = p.axes[0] ?? 0;
    const ay = p.axes[1] ?? 0;
    const stick = Math.abs(ax) > DEAD ? (ax - Math.sign(ax) * DEAD) / (1 - DEAD) : 0;
    const b = (i: number) => p.buttons[i]?.pressed ?? false;
    const v = (i: number) => p.buttons[i]?.value ?? 0;
    s.steer = -stick + (b(14) ? 1 : 0) - (b(15) ? 1 : 0);
    s.throttle = Math.max(b(0) ? 1 : 0, v(7));
    s.brake = Math.max(b(1) ? 1 : 0, v(6));
    s.drift = b(5) || b(2);
    s.item = b(4) || b(3);
    s.aim = ay < -0.5 ? 1 : ay > 0.5 ? -1 : 0;
    s.pause = b(9);
    break;
  }
  return s;
}
