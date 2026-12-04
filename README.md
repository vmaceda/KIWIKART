# Kiwi Kart

A bright, original 3D kart racer set in Aotearoa New Zealand, with a new track for every seed code.
Runs in the browser, installs to a phone home screen and plays offline.

## How to play

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Accelerate | W / Up | A / RT | Go pedal (or auto-accelerate) |
| Brake / reverse | S / Down | B / LT | Brake pedal |
| Steer | A D / Left Right | Left stick / D-pad | Steering buttons or tilt |
| Drift (hop) | Space / Right Shift / K | RB / X | Drift button |
| Use item | X / J / Left Shift / Left Ctrl | LB / Y | Item button |
| Aim item back or forward | Up / Down while using | Stick up / down | |
| Look back | C | | |
| Pause | Esc / P | Start | II button |

Keys can be remapped in Settings. Hold a drift through a corner: blue, orange, then purple sparks give
bigger mini-turbos. Press accelerate as the lollipop flips to GO for a rocket start.

## Develop

See CLAUDE.md for commands, architecture and the file map.

## Test results

Build 1.4 (end of Phase 5):

- `npm test`: 50 tests pass (unit, items, hazards, 120-seed generator property tests, 8 headless races).
- Generator sweep, 2,000 Farm Country seeds: 99.7% valid without fallback, 100% with; p50 81 ms, p95 175 ms.
- Headless 8-kart, 3-lap races, 50 seeds at Restricted (before items): every kart finished, 0 rescues,
  0 stuck, worst finish spread 9.9 s. With items and hazards, 12 seeds: all finished, 0 rescues, worst spread 12.4 s.
- `npm run test:e2e`: desktop, phone landscape and phone portrait: boot, menus, 15 s race, pause, no
  console errors; service worker ready. Screenshots in dev/shots (not committed).

Not tested yet: a real phone, real GPU frame rates (headless software rendering runs ~12 fps), real
gamepads, and how it feels to play. Those need a human.
