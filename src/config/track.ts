/** Track generator constants (Section 4 of the brief). */
export const TRACK = {
  version: 1,
  spacing: 1, // metres between centreline samples (approximately; exact = length / n)
  minRadius: 14,
  clearanceExtra: 8,
  bridgeSeparation: 7,
  bridgeHeight: 8.5,
  startStraight: 120,
  straightRadius: 260, // |curvature| below 1/this counts as straight
  startLineInto: 100, // start line placed this far into the start straight
  maxGrade: 0.12,
  maxBankDeg: 10,
  bankEase: 25,
  verge: 3, // grass shoulder between road edge and barrier
  innerWidthShare: 0.72, // inner half-width capped at this share of the bend radius
  minHalfWidth: 5,
  wideningMax: 2.5,
  candidates: 40,
  enoughValid: 6, // stop generating candidates once this many are valid (deterministic)
  iqMin: 0.15,
  iqMax: 0.7,
  checkpointSpacing: 50,
  gridSlots: 8,
  gridFirstGap: 9,
  gridRowGap: 6.5,
  gridLateral: 3.4,
  corner: {
    detectRadius: 160, // |k| above 1/this is part of a corner
    sweeperMin: 60,
    tightMax: 25,
    dirChangeGap: 70,
  },
  jump: {
    rampLength: 7,
    launchSlope: 0.17,
    landingStraight: 40,
    maxLaunchSpeed: 30 * 1.32 * 1.1,
  },
  placement: {
    itemRowFirst: 60,
    itemRowClearBefore: 40, // no row within this distance before a bend tighter than bendRadius
    bendRadius: 60,
    itemRowsMin: 3,
    itemRowsMax: 4,
    boostPadsMin: 2,
    boostPadsMax: 3,
    kiwiLinesMin: 4,
    kiwiLinesMax: 6,
    landmarkClearance: 4, // extra metres between a landmark footprint and the barrier
  },
  racingLine: { edgeMargin: 2.2, iterations: 260 },
} as const;
