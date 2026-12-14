# SHADOWLINE — Sundial Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ardikusuma25/mf-shadowline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ardikusuma25/mf-shadowline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Turn-based tactics on a turning sundial. Every round the sun rotates and
pillars and forests throw a two-tile indigo shadow in a new direction —
strike **from** shadow for +2 damage, stand **in** shadow to take -2.
Every enemy blow is telegraphed before it lands, and every forecast is
exact. No dice anywhere.

![Mid-battle: blue move tiles, red strike tile, indigo shadow, numbered enemy intent badges and the exact forecast panel](screenshots/1-cover.jpg)

## How to play

- **Select** a teal hero (click or **Tab**). Blue tiles are movement
  (Dijkstra over terrain costs), red tiles are strike range.
- **Move**, then take one action: attack, skill, heal or wait.
  **U** undoes the move before you act.
- Click a red foe for the **exact forecast**: damage with every modifier
  named (Shadow +2, Concealed -2, forest cover, high ground), the counter,
  the push destination ("push into water — drowns!", "slam into pillar +1")
  and a **KILL** marker. Click again or press **Enter** to commit.
- Red badges are **enemy intent**: resolve order · exact damage, with an
  arrow to the tile that will be hit. Step off that tile and the blow
  misses; shove the foe and its intent shifts with it; kill it and the
  intent vanishes. **D** toggles the danger zone, **E** ends the turn,
  **H** opens help. Arrow keys + Enter play fully from the keyboard.

## The game

- **5 heroes**, each with its own move/range and a cooldown skill:
  Warden (pushing sword, Shield Slam), Lancer (range-2 Piercing Line),
  Archer (range 2–3, +1 on high ground, Arrow Rain), Alchemist (splash
  flask, Mend), Skirmisher (move 6, Dash & Swap) — 10 abilities in all.
- **7 foe kinds**: Raider, push-resistant Brute, Slinger, cross-AoE Hexer,
  move-6 Runner, cover-granting Shieldbearer, and the **Sundial Tyrant**
  boss (great cross AoE, calls raiders at half HP).
- **6 campaign maps** (12×9) with varied objectives — rout, defend the
  shrine, seize the golden gate, a second wave, hexfire vigil, boss
  finale — plus 1–3 stars per map, XP and a level-up choice of two cards,
  a campaign map screen, and a seeded skirmish.
- **Terrain**: forest (cover -2, move cost 2, casts shadow), high ground
  (+1 damage), water (the pushed drown), pillars (block + cast shadow),
  shrines (heal 3 each round).
- Procedural WebAudio (steps, sword, bow, splash, heal, phase gong).
  No assets, no libraries, no network.

## Run it

Serve the `game/` folder with any static file server and open
`index.html`, or build the make.fun entry dossier with Node 22:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source is split one job per file under `game/src/`
(`maps-and-objectives`, `heroes-and-foes`, `shadow-and-terrain`,
`move-and-range`, `enemy-intent`, `forecast`, `enemy-ai`, `turn-order`,
`render-board`, `render-units`, `hud-and-panels`, `audio`, `shots`,
wired together by `main`).

MIT licensed.
