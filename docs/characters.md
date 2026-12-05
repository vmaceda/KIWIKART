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

## Voice taunts

Each character has six voiced lines, one per race moment: start, overtake, hit, boost, win, ouch.
Lines and clip paths are in `src/audio/taunts.ts`; clips are in `public/audio/taunts/<id>/`.
`TauntDirector` picks at most one line per race event, with a shared cooldown (one voice at a time),
a 20 s no-repeat window per line, and chance rolls from `uiRandom` (never a sim stream). Who speaks:

| Event | Speaker |
|---|---|
| GO | player, start |
| Player gains a place | player, overtake |
| Player loses a place | the rival who passed, overtake |
| Player spun by a rival's item | that rival, hit (or player, ouch) |
| Player's item spins a rival | player, hit |
| Drift turbo tier 3 or Flat White | player, boost |
| First kart over the line | winner, win (always plays) |

Music ducks under a line; the voice rides the sound effects bus, and the line is captioned.
Settings has a "Character taunts" toggle (`settings.taunts`, default on).

Kart body: Farm Ute (`karts/bodies.ts`). Other bodies are Phase 7.
