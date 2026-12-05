# Kiwi Kart design summary

A bright, cute, original kart racer set across Aotearoa New Zealand. Eight racers, three laps, every
track generated from a shareable seed code. It runs in a browser, installs as a PWA and plays offline.

## Pillars

1. **Feel first.** Responsive steering with a ramp and speed-sensitive lock, a hop-drift with three
   mini-turbo tiers, walls that slide you along rather than stop you dead, and a rescue chopper so no
   kart is ever stuck.
2. **Endless, fair tracks.** Four layout families, hard validation (widths, radii, grades, clearance,
   start straight), scoring for shape and variety, and a signature corner per track.
3. **Kiwi warmth, with care.** Native animals and everyday Kiwi life; te reo Māori used correctly and
   sparingly from a curated list; nothing sacred used as decoration (see culture-and-ip.md).
4. **Deterministic.** Same seed and same inputs give the same race, so tests, replays and bug reports
   are reproducible.

## Game flow (Quick Race)

Title, driver select, setup (scene, licence, length or seed code), loading, track intro fly-by,
STOP/GO lollipop countdown with rocket start, race, results (save track, copy seed code, next track,
race again).

## Licences (difficulty)

Learner 22 m/s, Restricted 26 m/s, Full 30 m/s top speed (see `config/classes.ts`).

## Phase status

| Phase | State | Notes |
|---|---|---|
| 0 Foundations | done | Vite + TS strict, ESLint (bans Math.random), Prettier, Vitest, Playwright, RNG streams, fixed step, debug overlay (F3), build label |
| 1 Track generator | done | See tracks.md for sweep numbers |
| 2 Drivable slice | done | Road, terrain, fences, controller, jumps, chopper rescue, chase camera, laps, wrong way, HUD, keyboard, gamepad, touch |
| 3 Rivals | done | 8 starters modelled, AI with personalities, results. Victory/defeat animations are simple |
| 4 Items v1 | done | Chilly bins, kiwifruit, Flat White, Pav Splat, Gumboot, Homing Kererū, No. 8 Wire; see items.md |
| 5 Polish | done, awaiting feel feedback | Sheep crossings (baa + huntaway bark, warning sign), cattle stops, one-lane bridge, tractor, synthesised engine and Farm song, STOP/GO lollipop, rocket start, drift sparks, menus, settings, PWA (manifest, icons, offline service worker) |

## Deliberately skipped or deferred

- Unlockable drivers (Fleecy, Wiri, Mo, Gumboot Nan) are listed but not modelled yet.
- Keyboard players cannot lob a Pav Splat forward (up is also accelerate); gamepad stick-up and touch joystick can.

- Biomes other than Farm Country (Phase 6).
- Items beyond the Phase 4 five (Phase 7).
- Grand Prix, Time Trial, ghosts, unlocks (Phase 7).
- Real-device performance checks: only measured under headless software rendering so far.

## Release gates (not done)

- [ ] Cultural review by a Māori cultural advisor completed (human task).
- [x] Licence chosen by the owner.
- [ ] Checked on a real phone.
