/** Licence classes (difficulty) and weight classes. */
export type LicenceId = 'learner' | 'restricted' | 'full' | 'northern';
export type WeightClass = 'light' | 'medium' | 'heavy';

export interface LicenceDef {
  id: LicenceId;
  name: string;
  badge: string;
  topSpeed: number; // m/s
  aiSkill: number; // 0..1
  mirrored: boolean;
}

export const LICENCES: Record<LicenceId, LicenceDef> = {
  learner: { id: 'learner', name: 'Learner', badge: 'L', topSpeed: 25, aiSkill: 0.55, mirrored: false },
  restricted: {
    id: 'restricted',
    name: 'Restricted',
    badge: 'R',
    topSpeed: 29,
    aiSkill: 0.78,
    mirrored: false,
  },
  full: { id: 'full', name: 'Full Licence', badge: 'F', topSpeed: 34, aiSkill: 0.93, mirrored: false },
  northern: {
    id: 'northern',
    name: 'Northern Hemisphere',
    badge: 'N',
    topSpeed: 34,
    aiSkill: 0.93,
    mirrored: true,
  },
};

export const LICENCE_ORDER: LicenceId[] = ['learner', 'restricted', 'full', 'northern'];

export type LengthClass = 'short' | 'medium' | 'long';
export const LENGTHS: Record<LengthClass, { target: number; min: number; max: number; label: string }> = {
  short: { target: 900, min: 780, max: 1020, label: 'Short' },
  medium: { target: 1200, min: 1060, max: 1340, label: 'Medium' },
  long: { target: 1500, min: 1340, max: 1660, label: 'Long' },
};
export const LENGTH_ORDER: LengthClass[] = ['short', 'medium', 'long'];
