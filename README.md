# Velvet Apex — Grand Prix Racing

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/bowxxx/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/bowxxx/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Entry for the make.fun bounty: https://make.fun/bounty/best-racing-game-20261202-2000

A top-down grand prix racer in plain canvas JavaScript — no engine, no network,
no assets. Eight cars, three laps, and a field that stays close enough to matter.

## The game

- **Three circuits**, each a hand-shaped spline with its own character:
  Velvet Coast (lagoon daylight), Ember Dunes (sunset desert, tight and dusty)
  and Neon Harbor (midnight docklands, headlights and lamp glow).
- **Three cars** that drive differently: Falcon GT (balanced), Viper S (fastest,
  nervous rear end) and Badger R (huge grip, brakes late).
- **Seven named rivals** who follow a racing line, brake for corners they can
  see coming, swing out to overtake, and rubber-band just enough to keep the
  pack honest for all three laps.
- **Drift to boost**: hold SPACE through a corner to charge a boost, release to
  fire it. SHIFT spends the nitro meter, which refills on clean fast laps.
- **Full race flow**: circuit/car menu with live track overview, countdown
  lights, lap counter, position, speedometer, standings, minimap, pause,
  results table and instant restart.
- Procedural WebAudio engine, skid and fanfare sounds — no audio files.

## Controls

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| SPACE | Handbrake / drift |
| SHIFT | Nitro |
| P / ESC | Pause |
| R | Restart race |
| M | Mute |
| Mouse | Menu buttons |

## Run it

Serve `game/` with any static HTTP server and open `index.html`, or run the
hand-in program, which copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/track.js` — circuit definitions, spline sampling, geometry queries
- `game/src/cars.js` — car definitions and drawing
- `game/src/race.js` — physics, rival AI, laps, positions, timing
- `game/src/render.js` — circuit, effects, HUD, menus, results
- `game/src/audio.js`, `game/src/input.js` — procedural sound, keyboard/mouse
- `game/src/main.js` — state, main loop, countdown, screenshot staging
- `main.ts` — hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game (first by name is the cover)

## License

MIT — see [LICENSE](LICENSE).
