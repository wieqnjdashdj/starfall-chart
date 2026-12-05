# Starfall Chart

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wieqnjdashdj/starfall-chart/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wieqnjdashdj/starfall-chart/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game, built for the make.fun bounty
"Make the best space exploration game". Pilot the survey ship **SS Meridian**
across the Kestrel Reach: chart all seven worlds, scan anomalies, harvest
exotic matter, mind your fuel — then jump home.

Referral: https://make.fun/r/9xed67jh

## The game

- **Fly**: WASD / arrow keys thrust (Newtonian drift, visible engine flame and
  trail), Space brakes, mouse click sets an autopilot waypoint — the leg to
  it is drawn as a dashed route line. Press E and the ship flies the best
  route, not just the nearest world: the destination with the most exotic
  matter per unit of fuel (`chooseRoute` in `world.js`).
- **Scan**: click a world or anomaly — or press E near one — to run a 3-second
  scan. A completed scan charts the world, banks exotic matter and credits,
  writes the find into the discovery log, and unlocks the next destination
  (`unlockDestination`): the survey always has a next leg worth the fuel.
- **Manage fuel**: thrust burns it, life support sips it. Refuel slowly at
  Lantern Station; scanning the ice world Glace refines +18 fuel from its ice.
- **Win**: chart all 7 worlds and gather 100 exotic matter, then press J to
  fire the jump drive home. Run out of fuel adrift and the survey ends.
- **Extras**: pause (P), restart (R), mute (M), a live sector minimap, a
  mission clock, and synthesised WebAudio bleeps — no audio files.
- **Art**: every planet, star, nebula and the ship itself is drawn in code
  (canvas gradients, procedural planet sprites). No external assets, no
  network requests, no build step.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

Staged views for screenshots (real gameplay states, seeded and scripted):

- `?scene=title` — title screen, ship at anchor by Lantern Station
- `?scene=explore` — mid-flight just off the ringed giant Halcyon, log populated, next leg set
- `?scene=scan` — a scan pulse hitting a world
- `?scene=discovery` — a discovery banner over a full log, a world in frame behind it

Add `&seed=7` (or any integer) to rebuild the same system.

## Files

- `game/index.html` — the page; `game/src/` — the source, one file per job:
  `main.js` (boot and loop), `world.js` (the star system, route choosing
  and destination unlocks), `ship.js` (flight), `planets.js` (procedural art), `resources.js` (fuel, exotic
  matter, credits), `log.js` (discovery log), `render.js` (drawing and HUD),
  `audio.js` (synthesised sound), `input.js` (keyboard and mouse),
  `config.js` (tuning), `random.js` (seeded RNG), `shots.js` (staged scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game in a browser.
- `shots.json` — the scene and seed behind each screenshot.

## License

MIT — see `LICENSE`.
