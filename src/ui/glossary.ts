/**
 * In-game glossary of every te reo Māori and Kiwi slang term used in the game, with plain-English
 * meanings. This is the single curated, reviewable list (see docs/culture-and-ip.md).
 */
export interface GlossaryEntry {
  term: string;
  kind: 'te reo Māori' | 'Kiwi slang';
  meaning: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'Aotearoa', kind: 'te reo Māori', meaning: 'New Zealand.' },
  { term: 'Kia ora', kind: 'te reo Māori', meaning: 'Hello; a warm greeting (also thanks, or good health).' },
  { term: 'Ka kite anō', kind: 'te reo Māori', meaning: 'See you again.' },
  { term: 'Ka pai', kind: 'te reo Māori', meaning: 'Good; well done.' },
  {
    term: 'kiwi',
    kind: 'te reo Māori',
    meaning: 'A flightless native bird, and an everyday name for New Zealanders.',
  },
  { term: 'kea', kind: 'te reo Māori', meaning: 'A cheeky, clever alpine parrot.' },
  { term: 'kākāpō', kind: 'te reo Māori', meaning: 'A large, flightless, nocturnal parrot.' },
  { term: 'kererū', kind: 'te reo Māori', meaning: 'The New Zealand wood pigeon.' },
  { term: 'pūkeko', kind: 'te reo Māori', meaning: 'A swamp hen with indigo feathers and a red bill.' },
  {
    term: 'pīwakawaka',
    kind: 'te reo Māori',
    meaning: 'The fantail, a small bird that flits around people.',
  },
  { term: 'kororā', kind: 'te reo Māori', meaning: 'The little blue penguin.' },
  { term: 'ruru', kind: 'te reo Māori', meaning: 'The morepork, a small native owl.' },
  {
    term: 'tuatara',
    kind: 'te reo Māori',
    meaning: 'A reptile found only in New Zealand, from an ancient lineage.',
  },
  { term: 'wētā', kind: 'te reo Māori', meaning: 'A large native insect.' },
  { term: 'pōhutukawa', kind: 'te reo Māori', meaning: 'A coastal tree with bright red summer flowers.' },
  {
    term: 'kōwhai',
    kind: 'te reo Māori',
    meaning: 'A native tree with yellow flowers; also the colour yellow.',
  },
  { term: 'kūmara', kind: 'te reo Māori', meaning: 'Sweet potato.' },
  { term: 'tōtara', kind: 'te reo Māori', meaning: 'A native tree with strong timber.' },
  { term: 'harakeke', kind: 'te reo Māori', meaning: 'New Zealand flax.' },
  { term: 'raupō', kind: 'te reo Māori', meaning: 'A native bulrush that grows in wetlands.' },
  { term: 'mānuka', kind: 'te reo Māori', meaning: 'A native shrub or small tree (tea tree).' },
  { term: 'pāua', kind: 'te reo Māori', meaning: 'A shellfish with an iridescent blue-green shell.' },
  {
    term: 'Kaikōura',
    kind: 'te reo Māori',
    meaning: 'A coastal town known for whale watching (Whale Coast is inspired by its coast).',
  },
  { term: 'Sweet as', kind: 'Kiwi slang', meaning: 'Great; no problem.' },
  { term: 'Chur', kind: 'Kiwi slang', meaning: 'Thanks; cheers; awesome.' },
  { term: 'Good as gold', kind: 'Kiwi slang', meaning: 'Everything is fine.' },
  { term: 'Hard out', kind: 'Kiwi slang', meaning: 'Absolutely; with full effort.' },
  { term: "She'll be right", kind: 'Kiwi slang', meaning: "It'll be fine." },
  { term: 'Oi', kind: 'Kiwi slang', meaning: 'Hey! (to get attention).' },
  { term: 'mate', kind: 'Kiwi slang', meaning: 'Friend.' },
  { term: 'jandal', kind: 'Kiwi slang', meaning: 'A flip-flop sandal.' },
  { term: 'chilly bin', kind: 'Kiwi slang', meaning: 'A portable cooler box.' },
  { term: 'bach', kind: 'Kiwi slang', meaning: 'A small, simple holiday home.' },
  { term: 'ute', kind: 'Kiwi slang', meaning: 'A pickup truck.' },
  { term: 'dairy', kind: 'Kiwi slang', meaning: 'A corner shop.' },
  { term: 'gumboots', kind: 'Kiwi slang', meaning: 'Rubber boots.' },
  { term: 'jug', kind: 'Kiwi slang', meaning: 'An electric kettle ("put the jug on" = make a cuppa).' },
  { term: 'flat white', kind: 'Kiwi slang', meaning: 'A coffee with steamed milk.' },
  { term: 'hokey pokey', kind: 'Kiwi slang', meaning: 'Honeycomb toffee, often in ice cream.' },
  { term: 'pav', kind: 'Kiwi slang', meaning: 'Pavlova, a meringue dessert.' },
  {
    term: 'No. 8 wire',
    kind: 'Kiwi slang',
    meaning: 'Fencing wire; shorthand for fixing anything with whatever is at hand.',
  },
  { term: 'metal road', kind: 'Kiwi slang', meaning: 'A gravel road.' },
  { term: 'southerly', kind: 'Kiwi slang', meaning: 'A cold wind from the south.' },
  { term: 'huntaway', kind: 'Kiwi slang', meaning: 'A loud-barking New Zealand sheepdog breed.' },
  { term: 'L plate, R plate', kind: 'Kiwi slang', meaning: 'Learner and Restricted driver licence plates.' },
];
