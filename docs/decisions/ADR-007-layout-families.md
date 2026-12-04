# ADR-007: Four layout families, family chosen per seed, closure solver, template fallback

**Status:** accepted

**Context:** Early sweeps passed only 72% with family chosen per candidate and pieces that did not close.

**Decision:** Pick one family per seed by biome weight so a seed has a consistent character. Pieces-based
families close with a solver that fits two final straights. The last 25% of candidates fall back to
pieceWalk, then to one of three hand-authored templates.

**Consequences:** 99.5% pass without fallback on 400 seeds (see README for the 2,000-seed run).
