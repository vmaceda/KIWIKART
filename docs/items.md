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

| Item | Id | Status | Behaviour (as built) |
|---|---|---|---|
| Flat White | `flatWhite` | built | 1.3 s boost, steam puff |
| Pav Splat | `pavSplat` | built | Hold to keep it behind (blocks a hit from behind), release to drop 3 m back; aim forward to lob it ~24 m ahead. Spins out whoever hits it |
| Gumboot | `gumboot` | built | Thrown at 48 m/s along the road (aim back to throw behind), ricochets off barriers up to 5 times, 7 s life. Hold to keep it behind as a shield |
| Homing Kererū | `kereru` | built | Follows the road to the racer one place ahead, eases into their lane, dives on them. Blocked by a held item. Triggers the warning icon and alarm for its target |
| No. 8 Wire | `no8Wire` | built | 10 s shield that absorbs the next hit of any kind |
| Others (14) | see `config/items.ts` | Phase 7 | Odds rows exist; the roller only offers built items (`ENABLED_ITEMS`) |

Hits spin the kart out for 1.1 s, drop 3 kiwifruit (scattered, collectable by anyone else for 9 s) and
lose any held item.

## AI tactics (`items/aiTactics.ts`)

Each AI waits a random 0.6 to 2.2 s after the roulette, then:
- Flat White on a straight (or after a while).
- No. 8 Wire when a kererū is chasing it, or after a short hold.
- Kererū whenever not leading.
- Pav Splat: held behind; dropped when someone is close behind in the same lane, lobbed when someone is
  ~24 m ahead in line, otherwise dropped after 4 to 9 s (kept while a kererū is incoming).
- Gumboot: held behind; thrown forward at a kart within 40 m and in line on a straight, backward at a
  kart close behind, or forward after a while.

## Odds

`config/items.ts` holds the brief's full table (Section 9.3). `itemOdds(place)` normalises a position's
column over the enabled items; tests check every column sums to 1 and sampling matches the weights.
