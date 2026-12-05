/**
 * Haptic feedback for phones (navigator.vibrate) and gamepads (GamepadHapticActuator).
 * Safely no-ops when unsupported or in headless environments.
 */
import { clamp } from '../core/mathx';

export function triggerHaptics(durationMs: number, strong = 0.5, weak = 0.3): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(Math.round(durationMs));
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      for (const pad of navigator.getGamepads()) {
        const act = pad?.connected
          ? (pad as Gamepad & {
              vibrationActuator?: {
                playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
              };
            }).vibrationActuator
          : undefined;
        if (act?.playEffect) {
          void act
            .playEffect('dual-rumble', {
              startDelay: 0,
              duration: Math.round(durationMs),
              weakMagnitude: clamp(weak, 0, 1),
              strongMagnitude: clamp(strong, 0, 1),
            })
            .catch(() => {});
        }
      }
    }
  } catch {
    /* ignore */
  }
}

export const haptics = {
  boost: () => triggerHaptics(55, 0.35, 0.55),
  wall: (strength: number) => triggerHaptics(clamp(40 + strength * 6, 40, 140), clamp(strength / 18, 0.25, 0.9), 0.2),
  bump: (strength: number) => triggerHaptics(clamp(45 + strength * 5, 45, 110), clamp(strength / 15, 0.2, 0.7), 0.3),
  land: () => triggerHaptics(45, 0.3, 0.2),
  spin: () => triggerHaptics(180, 0.85, 0.65),
  rescue: () => triggerHaptics(90, 0.25, 0.45),
};
