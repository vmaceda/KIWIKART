# Culture and intellectual property

Kiwi Kart celebrates everyday New Zealand life and native wildlife. These rules are mandatory.
Check every new name, item, sound, prop and track descriptor against this list before it lands.

## Original work only

- [x] No names, characters, item names, sounds, music, logos, UI layouts or track designs from any
      existing kart game or other commercial game.
- [x] Banned words in UI and code identifiers: "shell", "banana", "mushroom", "star" (as an item),
      "rainbow road", question-mark boxes. Item crates are chilly bins with a fern decal.
      (A `grep -ri` for these words over `src/` is part of each phase check.)
- [x] No New Zealand brand names or logos (drinks, ice creams, confectionery, spreads, clothing, toys),
      no national sports team names, logos or fern marks, no film-franchise names or locations,
      no real tourism operators, venues or companies. Use generic descriptions.
- [x] No real people, likenesses or famous individual animals.
- [x] The reference project (stevkazt/kart-rush) has no licence. It was read for ideas and lessons only.
      None of its code, models, music or text is in this repo. It lives in `reference/`, which is gitignored.
- [x] All music and sound effects are synthesised in code and composed for this game.
- [x] Character taunt lines are original, use only glossary te reo ("Kia ora", "Ka pai") and Kiwi slang,
      and are voiced with an Apache-2.0 TTS model (see CREDITS.md). A unit test checks the banned words.
- [x] Font: Fredoka, SIL Open Font Licence, self-hosted with its licence file (see CREDITS.md).

## Respect for te ao Māori

- [x] Te reo Māori words are spelled correctly with macrons (Aotearoa, kākāpō, kererū, pūkeko,
      pīwakawaka, kororā, pōhutukawa, kōwhai, kūmara, wētā...).
- [x] Every te reo Māori word in the game comes from one curated list: `src/ui/glossary.ts`
      (with plain-English meanings shown in the in-game glossary) and the track-name parts in
      `src/track/names.ts`.
- [x] No haka, tā moko, whakairo (carvings), marae, wharenui, pounamu taonga, karakia or waiata as
      decoration, power-ups, hazards or sound effects.
- [x] No tracks named after, or built on, specific ancestral mountains or other sacred sites.
      Biomes use generic landscape descriptors ("Volcanic Plateau", "Fiord Falls").
- [ ] **Release gate: Cultural review by a Māori cultural advisor completed.** This is a human task.
      It is flagged here and must not be ticked by an automated agent.

## When in doubt

Leave it out, write an ADR, and ask the owner.
