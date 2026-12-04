# Track generation

Code: `src/track/`. Entry point `generateTrack(code)` in `generator/index.ts`. Runs in a worker.

## Seed codes

`PREFIX-XXXX-XXX`, Crockford base32 (no I, L, O, U). The prefix names the biome (`FARM` etc.).
Length class is the first payload character's value mod 3 (short, medium, long). The whole code is
hashed (cyrb128) to seed the streams, so the same code always gives byte-identical `TrackData`.

## Pipeline

1. **Family**: picked once per seed by biome weight: blob (noisy radial), pieceWalk (turtle walk of
   straights and arcs), figureEight (two lobes with a bridge), elongated (long straights with hairpins).
   Pieces-based families close with a two-straight closure solver.
2. **Spline**: closed centripetal Catmull-Rom, resampled every 1 m; signed curvature.
3. **Widths** vary between corners and straights. **Start** is placed on the longest straight.
4. **Elevation** from smooth noise with a grade limit; crossings get bridge separation (7 m).
5. **Banking** in corners, capped at 10 degrees.
6. **Validation** (reject the candidate): length band per class, min radius 14 m, inner barrier must not
   fold, clearance between non-adjacent sections (or a bridge), no illegal self-intersection, start
   straight at least 120 m, grade at most 12%, bank at most 10 degrees, corner variety.
7. **Scoring**: isoperimetric quotient (penalises circles), corner variety, signature corner quality.
   Best of the valid candidates wins once 6 are valid or 40 have been tried. The last 25% of
   attempts use pieceWalk; if all fail, one of 3 hand-authored templates is used.
8. **Placement**: hazards, chilly-bin rows (3 to 4, never in the 40 m before a bend tighter than the
   bend radius, first row at least 60 m in, relaxed second pass for twisty laps), boost pads (straights
   only), kiwifruit lines (racing line and risky edge lines), landmarks clear of barriers,
   checkpoints every 50 m, 8-slot grid.
9. **Racing line** by iterative smoothing within the road, then **minimap** path and a **name** from the
   curated list in `names.ts`.

## Numbers

See the latest sweep in the README "Test results" section.
