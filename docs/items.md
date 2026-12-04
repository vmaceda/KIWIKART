# Items

Ids in code are original (`flatWhite`, `pavSplat`, `gumboot`, `kereru`, `no8Wire`, ...).
Items, hazards and projectiles are simulated in track space with distance checks (no physics bodies).

## Pickups

- **Chilly bins**: rows across the road, respawn 2 s after collection. Driving through starts a
  roulette in the HUD item box; the result is rolled from the `items` RNG stream using the odds for the
  kart's position at the moment of pickup.
- **Kiwifruit**: +1% top speed each, capped at 10. Lose 3 when hit; they scatter and can be re-collected.

## Phase 4 items

See the status table below; behaviour tests are in `tests/unit/items.test.ts`.
