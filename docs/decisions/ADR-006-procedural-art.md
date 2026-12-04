# ADR-006: Procedural toon art, merged geometry, instanced scenery

**Status:** accepted

**Decision:** Characters, karts and props are built from primitives in code with vertex colours,
merged per object, drawn with a toon material plus an inverted-hull outline. Repeated scenery is
instanced. This keeps draw calls low (21 to 75 measured in a race) and avoids third-party assets.

**Consequences:** Outlines double character triangle counts (about 190k to 250k in a race). Revisit in
the Phase 8 performance pass if real phones struggle.
