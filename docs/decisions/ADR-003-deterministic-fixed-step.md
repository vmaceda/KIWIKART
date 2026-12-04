# ADR-003: Deterministic 120 Hz fixed step with seeded RNG streams

**Status:** accepted

**Decision:** The sim steps at 120 Hz with an accumulator; rendering interpolates from the previous
step's pose. All sim randomness uses sfc32 seeded from a cyrb128 hash, split into named streams
(`layout`, `decor`, `hazards`, `items`, `ai`). `Math.random` is banned by lint. Menus use `uiRandom()`.

**Consequences:** Headless races, reproducible bugs, ghosts later. Teleports must reset the
interpolation history.
