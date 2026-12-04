# Characters

Procedural, toon-shaded, built in code from primitives (`src/characters/builders/`). No external models.
All are native animals or original characters; none is a real person or a famous individual animal.

| Id | Name | Animal | Weight | Personality |
|---|---|---|---|---|
| kiri | Kiri | Brown kiwi | medium | ace |
| rascal | Rascal | Kea | light | trickster |
| flick | Flick | Pīwakawaka (fantail) | light | wild |
| kora | Kora | Kororā (little blue penguin) | light | drifter |
| stomper | Stomper | Pūkeko | medium | defender |
| hunta | Hunta | Huntaway sheepdog | medium | aggressor |
| tua | Tua | Tuatara | heavy | steady |
| boomer | Boomer | Kākāpō | heavy | bully |
| fleecy | Fleecy | Merino sheep | heavy | steady (unlockable, not built yet) |
| wiri | Wiri | Wētā | light | wild (unlockable, not built yet) |
| mo | Mo | Ruru (morepork) | light | drifter (unlockable, not built yet) |
| nan | Gumboot Nan | Original Kiwi character | heavy | aggressor (unlockable, not built yet) |

Stats (spd, acc, hdl, wt, off) are in `characters/registry.ts` and feed `makeStats` in the controller.
Personalities live in `config/ai.ts` (line bias, aggression, item timing, mistakes).

Kart body: Farm Ute (`karts/bodies.ts`). Other bodies are Phase 7.
