# Golden Sprout

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/teknikmesintm-netizen/gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/teknikmesintm-netizen/gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A cozy gardening game that plays offline in a desktop browser. Plant, water
and harvest through Spring, Summer, Autumn and Winter — and grow **300 coins
by the end of Winter** to win the Harvest Festival.

Built for the [make.fun bounty "Make the best gardening game"](https://make.fun/bounty/best-gardening-game-20261201-2200).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no network, no libraries — plain HTML, CSS-free
canvas and vanilla JavaScript ES modules.

- **WASD / arrow keys** — walk the gardener around the garden
- **Mouse click a bed** — use the tool in hand (the gardener walks over first
  if the bed is far away)
- **1–5** — pick a tool: Radish seed, Carrot seed, Pumpkin seed, Watering
  can, Trowel (or click the toolbar / the seed-shop rows)
- **Click Buy** in the seed shop — buy seeds with coins
- **Click the pond** — refill the watering can (10 waterings per fill)
- **P** — pause · **R** — restart · **Space / Enter** — start / confirm

## The garden

Three crops, each with its own schedule and favourite season:

| Crop | Seed cost | Sells for | Grows in | Loves |
| --- | --- | --- | --- | --- |
| Radish | 2 coins | 5 | 2 days | Spring |
| Carrot | 4 coins | 10 | 3 days | Summer |
| Pumpkin | 8 coins | 22 | 4 days | Autumn |

A crop harvested in its own season pays **+50%** (rounded): a Pumpkin in
Autumn sells for 33 instead of 22.

Crops grow only on **wet soil in daylight** (half speed at dusk, none at
night). Wet soil dries out over about a day and a half of daylight, so keep
watering. **Rain showers** water every bed for free. **Weeds** halve growth
until pulled; **aphids** nibble a crop until it withers — clear both, and
withered plants, with the trowel. Weeds and aphids never appear in Winter;
aphids are more common in Summer.

Four seasons × six days = a 24-day year. The season calendar in the top bar
shows every day; the current day is gold, past days are filled in. Ripe
crops sparkle — click them to harvest. Your best coin total is remembered
in `localStorage`.

## Files

```
game/
  index.html        the page (1280×720 canvas)
  src/config.js     constants: crops, seasons, tools, layout
  src/random.js     seeded random (mulberry32)
  src/input.js      keyboard + mouse input
  src/world.js      game state and rules (plant, water, grow, harvest, seasons)
  src/render.js     all canvas drawing: scene, crops, gardener, HUD
  src/shots.js      deterministic screenshot scenes (?shot=…&seed=…)
  src/main.js       boot, main loop, click dispatch
main.ts             hand-in program: copies game/ + screenshots/ and writes dossier.json
screenshots/       1-garden, 2-watering, 3-harvest, 4-night (real renders)
shots.json          the four screenshot URLs
```

## Screenshots

The four staged scenes are deterministic (`?shot=…&seed=1`):

1. `1-garden.jpg` — Spring day 2, morning: radishes nearly ready, carrots
   sprouting, pumpkins just in, a weed and aphids to spot.
2. `2-watering.jpg` — Summer day 3, midday: the gardener mid-watering, can
   tilted, droplets falling, dry plots marked with water drops.
3. `3-harvest.jpg` — Autumn day 3: ripe pumpkins and carrots sparkling, the
   basket full, the festival goal bar near 70%.
4. `4-night.jpg` — Winter night: moon, stars and fireflies over mature crops.

## License

MIT — see `LICENSE`.
