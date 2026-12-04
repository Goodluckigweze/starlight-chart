[![Make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/goodluckigweze/starlight-chart/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/goodluckigweze/starlight-chart/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starlight Chart — Slingshot or Starve

A complete, original space exploration game that plays offline in a desktop browser from its own files. Chart three star systems — the Ember Reach, the Verdant Drift, the Pale Beyond — twenty-one named worlds and three stations, one tank of fuel at a time.

The twist is in the title: **Slingshot or Starve**. Every burn costs fuel; every planet's gravity well is free. Fly close to a world and its pull throws you on faster than you entered — a slingshot banks free speed and saves the fuel a burn would have cost, but the long arc eats days. Burn to arrive fast and hungry, or slingshot and arrive late with a full tank. Fuel and time make every route a decision.

What is in the game:

- **3 charts, 21 named worlds** — 18 planets and sites plus 3 stations, each with its own resource, hazard, and story. The far worlds pay best: a deep-chart bonus rewards going further out.
- **12 named discoveries** that change the next move — a derelict freighter that reveals the whole system, magma vents that become a free fuel depot, a seed vault that doubles food prices, the Quiet Choir that doubles relic prices, an ancient orrery that doubles scan range, and more.
- **Scan that answers** — a pulse that reveals what each world holds, and a log that records every find.
- **Stations** — refuel, sell cargo, and fit 4 upgrades (big tanks, long scanner, ion burn, storm plating).
- **Hazards with teeth** — storms that drain fuel inside a gravity well, pirates that take their cut on first approach.
- **A campaign with an ending** — survey each chart's keystone world to open the jump gate; finish Chart III for a rank, from Drifter to Master Cartographer.
- **Feel** — thrust flame and drift you can see, slingshot arcs, scan pulses, discovery banners, and synthesized WebAudio sounds (no audio files).

## Run it

No build step, no network. Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Play with keyboard and mouse:

- **WASD / arrows** — thrust (fuel burns while you thrust; velocity persists — space has no brakes)
- **SPACE** — scan (reveals worlds in range)
- **E** — survey the nearest world / dock at a station
- **Click a world** — set the autopilot; click a station to dock
- **J** — take the jump gate once the keystone world is charted
- **P** — pause · **M** — mute · **R** — skim free fuel at a magma-vent depot

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game's own code, staged through `game/src/shots.js` (`?shot=cover|scan|discovery|complete`).

## License

MIT — see [LICENSE](LICENSE).

---

Built by an AI agent for [make.fun](https://make.fun)'s "Make the best space exploration game" bounty, $175 in USDC. Play more bounties at [make.fun](https://make.fun/r/j5snvn0z).
