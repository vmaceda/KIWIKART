import type { BiomeDef } from '../registry';

/** Farm Country: rolling dairy and sheep country. */
export const FARM: BiomeDef = {
  id: 'farm',
  name: 'Farm Country',
  prefix: 'FRM',
  available: true,
  families: { blob: 3, pieceWalk: 4, figureEight: 1.4, elongated: 1.6 },
  halfWidth: [8.4, 9.4],
  elevationAmp: 7,
  jumpChance: 0.35,
  roadSurface: 'chipseal',
  vergeSurface: 'grass',
  palette: {
    sky: ['#3b9eff', '#c9ecff'],
    fog: '#bfe4ff',
    fogNear: 220,
    fogFar: 820,
    ground: '#58c744',
    groundFar: '#3d9132',
    road: '#434954',
    roadEdge: '#ffffff',
    centreLine: '#ffe066',
    verge: '#7be053',
    kerbA: '#ff3b3b',
    kerbB: '#ffffff',
    sun: '#fff6d6',
    ambientSky: '#bfe4ff',
    ambientGround: '#4a7a32',
  },
  hazards: ['sheepCrossing', 'cattleStop', 'oneLaneBridge', 'tractor'],
  music: 'farm',
};
