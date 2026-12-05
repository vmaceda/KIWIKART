import type { CharacterId } from '../registry';
import type { CharacterParts } from './common';
import { buildBoomer } from './boomer';
import { buildFleecy } from './fleecy';
import { buildFlick } from './flick';
import { buildHunta } from './hunta';
import { buildKiri } from './kiri';
import { buildKora } from './kora';
import { buildMo } from './mo';
import { buildNan } from './nan';
import { buildRascal } from './rascal';
import { buildStomper } from './stomper';
import { buildTua } from './tua';
import { buildWiri } from './wiri';

export const BUILDERS: Partial<Record<CharacterId, () => CharacterParts>> = {
  kiri: buildKiri,
  rascal: buildRascal,
  flick: buildFlick,
  kora: buildKora,
  stomper: buildStomper,
  hunta: buildHunta,
  tua: buildTua,
  boomer: buildBoomer,
  fleecy: buildFleecy,
  wiri: buildWiri,
  mo: buildMo,
  nan: buildNan,
};

export function buildCharacter(id: CharacterId): CharacterParts {
  return (BUILDERS[id] ?? buildKiri)();
}
