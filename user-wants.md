# threshold — user wants & deferrals

Running capture of wants/desires/thoughts to review **before** committing to a real V1.
The initial build is a **POC** (build-to-learn, disposable) — see docs/archive/NOTES.md. Nothing here is
promised; it's a parking lot. Three buckets:

## 1. Known future wants (V1+ candidates — deliberately NOT built in the POC)
- **Accounts** — an account claims exactly one session (login replaces the device's guest
  session); guest play always remains. Strong future want.
- **Durable backpack/PlayerState persistence** — via an **ORM** (swappable local ↔ production DBs;
  DECISIONS D30). POC scaffold is still in-memory-per-Realm; the ORM seam goes in when persistence
  is first needed.
- **Immersive walkable "Holiday Doors" hub** — a navigable Three-rendered hub where the
  traveler physically walks to doors (the hub is itself just a special Game). POC uses a
  simple placard grid.
- **In-Game trading** — trade/give items while inside a Game. POC does hub-level trading only.
- **Companion / second-screen surfaces** — attach a phone as a secondary display for a session
  (FPS second-screen minimap, placeable base-cam/monitor, spectator angle). Framework seam
  (surface roles) is built **and validated** in v0 (multi-client harness, S4); the actual info-view
  *features* are **designed-around but not committed to v0** — included only if trivial to wire in
  when the first game needing a second-screen view is built, otherwise deferred (trigger: **DL14**;
  see `me:personal:P17`). (Core seam in NOTES batch 9.)
- **Real-time netcode tier** — client-side prediction + reconciliation for cross-internet
  real-time games (FPS). POC stays latency-tolerant (LAN / local server).
- **Bespoke 2D sprite authoring** — deliberately-styled 2D art. POC reuses flattened 3D meshes.
- **Rich reusable-component library (beyond items)** — world primitives, HUD, layouts, mechanic
  systems, input schemes — so future games are ~90% composition + thin glue (e.g. globe
  country-quiz). Core goal, elevated to a first-class principle in docs/archive/NOTES.md. POC **seeds** it
  bottom-up from the first two games; the *rich* library is a V1+ accumulation, not pre-built.

- **Full engine-facade surface** — the complete simple-API coverage over Three so nearly all
  games avoid touching Three directly. POC seeds a few primitives; grows bottom-up. (Core
  principle in NOTES batch 8.)
- **Full virtual-controls suite** — every control type (joystick/button/slider/d-pad/gesture) at
  arbitrary positions mapping to arbitrary axes/actions, mobile + desktop. POC seeds joystick +
  button. (Core principle: mobile-first, NOTES batch 8.)

- **Non-game Place types** — chat, shared whiteboard, zen garden, etc. The framework is generic
  over Place `type` (Server → Realm → **Place** → Room, each node typed + tagged; core
  capabilities per-type — design doc §4), but the POC builds only `type:'game'`. Non-game types
  are a future flavor, not planned now.

## 2. Deferred flex points (real, on record, not building now)
- Teams / factions (a Participant attribute).
- Shared Realm clock / time-of-day.
- Game-level persistent world state (e.g. an UnturnedClone base outliving a Match).
- Server-scope PlayerState (global/account data crossing Realm isolation).
- Status stacking / immunity rules (POC keeps Statuses minimal).
- Possibly removing per-Game HUD overrides if they prove unwanted.

## 3. Raw incoming thoughts (unprocessed — triage later)
_(drop quick ideas here as they come; we'll sort them into the buckets above)_
