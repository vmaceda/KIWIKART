/** Merge keyboard, gamepad and touch into one KartInput. */
import { emptyInput, type KartInput } from '../physics/kartController';
import { readGamepad } from './gamepad';
import { Keyboard } from './keyboard';
import type { TouchControls } from './touch';

export class InputHub {
  readonly keyboard = new Keyboard();
  touch: TouchControls | null = null;
  private out: KartInput = emptyInput();
  itemPressed = false;
  private prevItem = false;
  lookBack = false;
  lastDevice: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';

  read(): KartInput {
    const k = this.keyboard;
    const pad = readGamepad();
    const t = this.touch?.state;
    const o = this.out;
    const kbSteer = (k.held('left') ? 1 : 0) - (k.held('right') ? 1 : 0);
    o.steer = kbSteer;
    o.analog = false;
    o.throttle = k.held('up') ? 1 : 0;
    o.brake = k.held('down') ? 1 : 0;
    o.drift = k.held('drift');
    let item = k.held('item');
    o.aim = 0;
    if (pad.connected) {
      if (Math.abs(pad.steer) > 0.01 || pad.throttle || pad.brake) this.lastDevice = 'gamepad';
      if (Math.abs(pad.steer) > Math.abs(o.steer)) {
        o.steer = pad.steer;
        o.analog = true;
      }
      o.throttle = Math.max(o.throttle, pad.throttle);
      o.brake = Math.max(o.brake, pad.brake);
      o.drift = o.drift || pad.drift;
      item = item || pad.item;
      if (pad.aim) o.aim = pad.aim;
    }
    if (t && t.active) {
      if (Math.abs(t.steer) > Math.abs(o.steer)) {
        o.steer = t.steer;
        o.analog = t.analog;
      }
      o.throttle = Math.max(o.throttle, t.throttle);
      o.brake = Math.max(o.brake, t.brake);
      o.drift = o.drift || t.drift;
      item = item || t.item;
      if (t.aim) o.aim = t.aim;
    }
    // Keyboard aim: hold down (brake) while releasing an item to throw it backward.
    if (!o.aim && item) o.aim = k.held('down') ? -1 : 0;
    this.itemPressed = item && !this.prevItem;
    this.prevItem = item;
    // Held state: the items module turns press / release into hold-behind and throw.
    o.item = item;
    this.lookBack = k.held('lookBack');
    return o;
  }
}
