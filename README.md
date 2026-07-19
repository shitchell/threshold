# threshold 🚪 (POC)

A self-hosted, local multi-game **"shared universe"** framework — a single traveler walks a hub
of doors, each door a game (or, later, an app). Buddy-mode (keyboards, cross-network) and
family-mode (phones as controllers / second screens) run on **one engine**.

> ⚠️ This is an explicit **POC** (build-to-learn, disposable) — **not V1**. The canonical design
> is [`docs/plans/2026-07-19-threshold-design.md`](docs/plans/2026-07-19-threshold-design.md);
> deferred wants live in [`user-wants.md`](user-wants.md).

## What the POC proves

The thinnest real vertical slice of the architecture:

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
