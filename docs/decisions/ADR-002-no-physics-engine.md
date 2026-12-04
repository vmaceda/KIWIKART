# ADR-002: Kinematic arcade controller in track space, no physics engine

**Status:** accepted

**Context:** The reference project fought flips, wheelies, wall snags and stuck karts with a rigid-body
vehicle. Procedural tracks make those bugs more likely.

**Decision:** Karts are kinematic. Position is projected to track space (s, lateral) every step. Road
height and bank come from the track. Walls are lateral limits with a glancing slide versus head-on
bounce rule; jumps are explicit lips with a ballistic arc; kart contacts are mass-weighted knocks.

**Consequences:** No tipping over by construction. Off-road shortcuts and free 3D terrain driving are
not possible unless added explicitly. Rescue still exists for no-progress cases.
