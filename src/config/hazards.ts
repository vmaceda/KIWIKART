/** Farm Country hazard tuning (sheep crossings, tractor). */
export const HAZARDS = {
  sheep: {
    count: 5,
    radius: 1.2, // kart-to-sheep contact distance (m)
    spacing: 2.2, // metres between sheep along the road
    margin: 2.5, // they start and finish this far beyond the road edge
    slow: 0.55, // speed multiplier on contact (soft wool, no spin)
    knock: 4, // sideways knock (m/s)
    cooldown: 0.8,
    warnAhead: 90, // bark when the player is this close and a crossing is about to start
  },
  tractor: {
    halfLength: 2.6,
    halfWidth: 1.4,
    route: 180, // metres driven before turning off into a paddock
    pause: 6, // seconds in the paddock before it pulls out again
    clearBefore: 15, // stop the route this far before a jump, bridge or crossing
    knock: 5,
  },
} as const;
