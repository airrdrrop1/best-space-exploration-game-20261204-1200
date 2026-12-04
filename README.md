# VELA SURVEY

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/airrdrrop1/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/airrdrrop1/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot the survey ship **SS Vela** through the **Kestrel Reach** sector: scan planets, mine resources, watch your fuel, and deliver cargo to Harbor Station to complete the survey.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). No network needed — everything is local files.

- **W / ↑** — thrust (burns fuel) · **Shift** — boost · **A / D** — steer · **S** — brake
- **Q** — scan nearby bodies (reveals resources; Xenocrystal unlocks a deep scan)
- **E** (hold) — mine when slow near a planet or site · **E** near Harbor Station — dock, deliver, refuel
- **Click** a planet or site — set a nav target · **M** — mute · **R** — rescue tug when stranded, or fly again after winning

## The survey

- **Fuel is the decision.** Every burn costs fuel; Harbor Station is the only free refuel. Plan routes, or mine Cryo Ice on Vell.
- **Discoveries change the next move.** The derelict *Long Runner* holds charts of every planet; Xenocrystal powers a deep scan that finds the hidden **Whisper Rift** anomaly.
- **Win** by delivering **120 units** to Harbor Station. **Lose** your fuel and you drift — call a rescue tug (-25 score) or find ice.

## Files

- `game/` — the playable game (static files, no build step)
  - `index.html`, `style.css`
  - `src/config.js` — constants and the sector definition
  - `src/rng.js` — seeded random numbers
  - `src/world.js` — starfield, planets, sites, asteroids
  - `src/ship.js` — thrust / drift / fuel physics
  - `src/input.js` — keyboard and mouse
  - `src/audio.js` — synthesized WebAudio sounds (no audio files)
  - `src/discoveries.js` — the discovery log
  - `src/game.js` — rules: scan, mine, dock, deliver, win
  - `src/render.js` — canvas drawing: sector, ship, HUD, minimap, log
  - `src/main.js` — bootstrap, screenshot staging (`?shot=`), self-test (`?selftest=1`)
- `main.ts` — entrypoint: copies `game/` + `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — make.fun's dossier library, copied from the kit unchanged
- `screenshots/` — 4 real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).
