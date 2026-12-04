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
    sky: ['#5aa9e6', '#d8f0ff'],
    fog: '#cfe8f5',
    fogNear: 140,
    fogFar: 620,
    ground: '#6fbf4a',
    groundFar: '#4e9a3a',
    road: '#5d5f66',
    roadEdge: '#f4f1e6',
    centreLine: '#f4f1e6',
    verge: '#8fcf5a',
    kerbA: '#f2c230',
    kerbB: '#f4f1e6',
    sun: '#fff4dc',
    ambientSky: '#cfe9ff',
    ambientGround: '#5b7a3a',
  },
  hazards: ['sheepCrossing', 'cattleStop', 'oneLaneBridge', 'tractor'],
  music: 'farm',
};
