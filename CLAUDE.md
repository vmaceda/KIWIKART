# Kiwi Kart: working notes for Claude

Original browser 3D kart racer set in Aotearoa New Zealand, with procedurally generated tracks.
The full brief is the project's KIWI_KART_BRIEF.md (kept outside the repo). This file is the living
map: how to run, where things are, what we learned, and what is open.

## Run

```
npm install
npm run dev            # Vite dev server
npm test               # Vitest: unit, property (PROP_SEEDS=120), sim (SIM_SEEDS=8)
npm run typecheck      # tsc strict
npm run lint           # eslint (bans Math.random)
npm run build          # typecheck + production build to dist/ (relative base, PWA)
npm run test:e2e       # after npm run build: Playwright smoke at desktop + phone viewports (starts vite preview itself)
node tools/make-icons.mjs              # redraw the PWA icons in public/icons
node dev/items-shots.mjs [url]         # screenshots of bins, kiwifruit and each item (needs npm run dev)
npm run tracks:sweep -- --count 2000    # generator sweep: pass rate, fallback, p50/p95 timing
npm run tracks:gallery -- --count 48    # writes dev/gallery/farm.html (outlines)
npm run sim -- --count 50               # headless 8-kart 3-lap races
```

Bump `BUILD` in `src/core/build.ts` with every change (shown on the title screen as "build N.M").

## Architecture in one breath

- Deterministic sim at 120 Hz (`core/loop.ts`), render interpolates between the previous and current step.
- All sim randomness comes from named seeded streams (`core/rng.ts`: layout, decor, hazards, items, ai).
  `uiRandom()` is the only non-seeded source, for menus. ESLint bans `Math.random`.
- Tuning lives in `src/config/*` (kart, classes, surfaces, track, ai, items).
- Track generation (`track/generator`) is pure and runs in a Web Worker (`track/worker.ts`,
  `track/client.ts` with memory + IndexedDB cache and main-thread fallback). Output `TrackData` is typed arrays.
- No physics engine. `physics/kartController.ts` is a kinematic arcade controller in track space
  (`physics/trackSpace.ts` projects world positions to s/lateral). Walls, jumps and bumps are explicit rules.
- `race/raceSim.ts` owns karts, countdown, laps, places, rescue and wrong-way. Extra behaviour plugs in
  as `SimModule`s (`race/trackFeatures.ts`, `items/*`). `race/headless.ts` runs whole races with no renderer.
- `modes/raceSession.ts` glues sim, views, HUD and audio for one race. `app.ts` runs the menu flow.

## File map

| Area | Files |
|---|---|
| Core | `core/rng.ts`, `loop.ts`, `events.ts`, `stateMachine.ts`, `mathx.ts`, `save.ts` (versioned, migrations), `build.ts` |
| Config | `config/kart.ts`, `classes.ts`, `surfaces.ts`, `track.ts`, `ai.ts`, `items.ts` |
| Biomes | `biomes/registry.ts` (12 ids, only `farm` available), `biomes/farm/def.ts`, `scenery.ts` |
| Track | `track/spline.ts`, `geometry.ts`, `validate.ts`, `features.ts`, `score.ts`, `placement.ts`, `racingLine.ts`, `names.ts`, `seedCode.ts`, `minimap.ts`, `mesh.ts`, `generator/` (families, templates) |
| Driving | `physics/trackSpace.ts`, `kartController.ts` |
| Race | `race/raceSim.ts`, `headless.ts`, `trackFeatures.ts` (pads, cattle stops), `hazards.ts` (sheep, tractor); `ai/driver.ts`, `speedProfile.ts`; `items/itemSystem.ts`, `aiTactics.ts`, `types.ts` |
| Look | `render/itemViews.ts`, `hazardViews.ts`, `scene.ts`, `toonMaterials.ts`, `meshKit.ts`, `kartView.ts`, `camera.ts`, `effects.ts`, `idleScene.ts`; `characters/builders/*`; `karts/bodies.ts` |
| Sound | `audio/synth.ts`, `engine.ts`, `sfx.ts`, `raceAudio.ts`, `taunts.ts` (voice lines + director), `music/*` |
| UI | `ui/hud/hud.ts`, `ui/hud/itemIcons.ts`, `ui/menus/*`, `ui/strings.ts`, `ui/glossary.ts`, `ui/portraits.ts` |
| Input | `input/keyboard.ts`, `gamepad.ts`, `touch.ts`, `index.ts` |
| PWA | `public/manifest.webmanifest`, `public/icons/*`, `src/sw-template.js` (vite plugin in vite.config.ts writes dist/sw.js with a precache list; cache name follows BUILD) |
| Tools | `tools/seed-sweep.ts`, `track-gallery.ts`, `sim-races.ts`, `make-taunts.py` (voice clips); `dev/play.mjs` (scripted playthrough, screenshots to dev/shots) |

## Conventions

- Heading: forward = (sin h, cos h). Left normal = (tz, -tx). Curvature positive = left turn.
  Bank positive = left side lower; height(lateral) = y - lateral * tan(bank).
- MeshKit parts use Euler order YXZ. Quads wind [a, b, c, b, d, c] so road faces point up.
- Item ids and every identifier must be original (see docs/culture-and-ip.md). Te reo Māori only from
  `ui/glossary.ts` and `track/names.ts`, always with macrons.
- Files stay under ~800 lines.

## Gotchas found so far

- `InputHub` reports the item button as held, not as a press edge: the items module turns press and
  release into hold-behind and throw. A one-frame edge would throw instantly.
- Hazards and obstacles reach the AI through `sim.obstacles` (refreshed each step); the AI always steers
  round entries flagged `obstacle`, regardless of personality, or it rear-ends the tractor.
- `RaceSession.debugPlace(s, lateral)` (via `window.__kk.session`) teleports the player for screenshots.
- `vite preview` started from a script must be killed by process group, or the next run finds the port busy.
- Portrait screens need a wider vertical FOV (`ChaseCamera.fovBase`), or the road falls out of view.

- A ShaderMaterial with `fog: true` must merge `UniformsLib.fog` into its uniforms or three throws
  "reading 'value'" at render.
- Three PlaneGeometry with huge sizes gives NaN normals; terrain distance is clamped to 400 m.
- Playwright from ESM scripts: `createRequire(import.meta.url)('playwright')`. Chromium headless needs
  `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`; frame rate there (~12 fps) is not
  representative.
- Pieces-based layouts only close reliably with the two-straight closure solver in `pieceWalk.ts`.
- Item rows on twisty laps need the relaxed second pass in `placement.ts` (still never before a tight bend).

## Status

Phases 0 to 5 are done (build 1.6). Waiting on the owner's feel feedback before Phase 6 (biomes).
See docs/design.md "Phase status" for open items and deliberate skips.
