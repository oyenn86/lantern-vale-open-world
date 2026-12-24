[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/oyenn86/lantern-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/oyenn86/lantern-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Lantern Vale

An entry for make.fun's **Make the best open world game** (`best-open-world-game-20261224-0000`).

The great Lantern Tower has gone dark and its five glowshards are scattered
across the vale. Cross a hand-built open world on foot and by rowboat —
Emberlight Village, Willow Market, Mistfall Bridge, the Crystal Cave,
Sunspire Ruins, the Harbor of Reeds and Windmill Hill — through six quests,
day and night, rain and fireflies, and relight the vale.

## Play

Static files, no build step, no network. Serve `game/` with any static
server, or run `node serve.ts` and open http://localhost:8080.

- **WASD / arrow keys** move, **Shift** runs (roads are faster)
- **E** talks, takes the rowboat, steps ashore, lights braziers
- **Click** walks to a point; click near yourself (or **Space**) swings your lantern at wisps
- **M** opens the map of the vale with your golden route
- **Esc** pauses, **N** toggles the procedural music and sound
- Progress saves automatically in `localStorage`

## Structure

- `game/index.html` — page shell
- `game/src/world.js` — landmarks, roads, river, quests, people, scatter
- `game/src/render.js` — terrain, buildings, landmarks, characters, boat
- `game/src/game.js` — state, input, quests, wisps, HUD, maps, screens
- `game/src/audio.js` — procedural WebAudio music and effects
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in (dossier builder)
- `screenshots/` — real renders of the running game

MIT licensed. All art, names, music and code are original.
