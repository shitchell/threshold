# threshold 🚪

A self-hosted, local multi-game **"shared universe"** framework — a single traveler walks a hub
of doors, each door a game (or, later, an app). Buddy-mode (keyboards, cross-network) and
family-mode (phones as controllers / second screens) run on **one engine**.

> **Status (2026-12-26): POC complete; v0 (the first real build) is being planned from game sketches — see [`.ai/STATE.md`](.ai/STATE.md), which is the current entry point.** The 2026-07 notes below call the same build "V1".
>
> **Earlier status: POC complete → building V1.** The proof-of-concept validated every core architectural
> bet (crossover, component reuse, engine facade, the skeleton) and de-risked the engine; V1 is a
> **fresh build** carrying the validated model forward (POC code archived on `build/poc-scaffold`).
> - **Guidance is canonical:** the `.gvp/` cairn library (`cairn export --format markdown`, cairn ≥ 2.1.2).
> - **Design spec:** [`docs/plans/2026-07-19-threshold-design.md`](docs/plans/2026-07-19-threshold-design.md).
> - **V1 plan:** [`docs/plans/2026-07-19-v1-plan.md`](docs/plans/2026-07-19-v1-plan.md) · **how we build:**
>   [`docs/agents/EXECUTION.md`](docs/agents/EXECUTION.md) + [`docs/agents/AGENTS.md`](docs/agents/AGENTS.md).
> - **Vocabulary:** root [`GLOSSARY.md`](GLOSSARY.md) · **deferred wants:** [`user-wants.md`](user-wants.md).

## What the POC proved (archived; carried into V1)

The POC (on `build/poc-scaffold`) validated the thinnest real vertical slice of the architecture —
these bets held and carry into V1 (evidence in [`docs/archive/POC-CHARTER.md`](docs/archive/POC-CHARTER.md)):

- **Hierarchy** `Server → Realm → Place → Room` (a *Game* is a Place of `type:'game'`).
- **Authoritative server** — the single source of truth; browsers are the only clients; all state
  mutation happens server-side via a Place's reducer.
- **Manifest-driven hub** — the "Holiday Doors" hub renders a door per Place from its Manifest.
- **Two deliberately-dissimilar Games** (to keep the abstractions honest):
  - **Trivia** — shared-screen, turn-based (RoomState reducer + scoring/`resolve`).
  - **Coin Dash** — a real-time 2D sidescroller (per-player-view; a 30 Hz authoritative-snapshot
    **tick loop**; rendered via **Three/react-three-fiber** with an orthographic 2D camera; coin
    pickup = the minimal inventory seam).
- **enter Realm → hub → Game → back** end-to-end over WebSocket.

Deliberately **not** here yet (next increments): the engine facade, the items/affordances/effects
pipeline, PlayerState/Vitals, netcode prediction, ORM persistence, surfaces/roles. See the design
doc.

## Layout

```
packages/
  core/     # durable, engine-agnostic shared types (ids, nodes, manifest, protocol, item model)
  server/   # Node/TS authoritative WebSocket server + Place registry + Games (trivia, sidescroller)
  web/      # React + Vite client (hub + room views; Three/R3F for the sidescroller)
```

## Run

```sh
pnpm install
pnpm dev          # starts server (ws://localhost:8787) + web (http://localhost:5173)
pnpm typecheck    # "does it compile" across all packages
```

Open the web URL in two tabs (or a phone on the LAN) to see multiple participants in one Room.
