# threshold — Design (v1, POC-targeted)

**Status:** frozen design, ready to scaffold. Canonical spec — supersedes the scratch
`docs/archive/NOTES.md` (chronological rationale) and `GLOSSARY.md` for correctness.
**Working name:** *threshold* — the doorway you pass through into each world.
**Date:** 2026-07-19.

> The initial build is an explicit **POC** (build-to-learn, disposable) — **not V1**. Do not
> force the scaffolding into a V1; promotion is a decision made *after* learning. Deferred wants
> live in `user-wants.md`.

---

## 1. Vision & north stars

A self-hosted, local "Steam-like" suite of custom games sharing **one universe**: a single
**traveler** (name, stats, backpack) walks a hub of "doors" (a Nightmare-Before-Christmas
Holiday-Doors vibe), each door a Game. Built to play with:
- **buddy** — keyboards, at computers, sometimes on different networks; and
- **family** — phones joining via a code, as controllers or second screens, usually same-room.

North stars:
- **One traveler, many worlds.** Shared UI/character cement "this is one universe," even where a
  given element is mechanically irrelevant (a minimap in trivia).
- **Crossover is a feature.** A 3D gun renders in a 2D sidescroller; an apple that heals in one
  Game does something similar-but-novel in another — each Game *interprets* shared objects.
- **Low-guidance authoring.** A rich library of reusable, composable components so a future
  human/AI builds a new Game ~90% by composition + thin bespoke glue. **AI-authorability is a
  first-class driver** (V10) — it's *the* deciding factor behind the language and rendering-substrate
  choices (see §3, §8), not an afterthought.
- **Low-friction access** (V11). Anyone at the table can show up and play at near-zero cost of entry
  — no setup, no account, no expertise. When a choice is close, favor the one that lowers the barrier.
- **For funsies — but only in the games, never the framework.** Fun/whimsy shapes the *personality
  and theming of the games and the build experience* (V6); it does **not** trade away framework rigor.
  The framework itself stays robust, well-tested, and coherent — **framework quality is non-negotiable**
  (V9), independent of how playful the games on top are. (Optimize for flexibility + fun in the game
  layer; hold the line on correctness in the framework layer.)

## 2. Non-goals / POC scope

**In the POC:** one server; the `Server → Realm → Place → Room` skeleton (a **Game** is a Place of
`type:'game'`, the only type the POC builds); two deliberately
dissimilar Games — **trivia** (shared-screen, thin controllers) and a **tiny 2D sidescroller**
(per-player-view, inventory) — plus the thinnest `enter Realm → hub → one Game → back` path; the
durable engine-agnostic core types; a starter slice of the component library extracted bottom-up.

**Explicitly deferred** (see `user-wants.md`): accounts; durable persistence (*when built, it goes
**behind an ORM / repository seam** — the concrete datastore is a swappable implementation detail
(SQLite for local/light, a production-worthy DB in prod); decision **D30**, realizing the personal
swappable-persistence principle `me:code/common:CP15`. The seam is a durable commitment even though
the store itself is deferred*); real-time netcode (prediction/reconciliation); immersive walkable
hub; in-Game trading; the full component library, engine-facade surface, and virtual-controls suite;
teams; a Realm clock; Game-level persistent world state; Server-scope PlayerState; companion
second-screen *features*.

## 3. Tech stack

- **TypeScript everywhere** — the shared item/state model is literally the same types on server
  and client; strong typing is a big lever for AI-driven work. (Framing note: the *durable* driver
  is **correctness via cheap, durable, always-on checks** (GVP `project` correctness principle); static
  typing / TS is **this build's realization** of it and is supersedable — see GVP `v0` static-typing
  principle — should a non-static approach ever cost the same-or-fewer bugs *and* buy efficiency. The
  GVP library is canonical for that reasoning; this doc just states the current choice.)
- **Authoritative Node/TS server** — the single source of truth. Browsers are the **only**
  clients. LAN vs internet only changes *where the server process runs*.
- **React** for the HUD/UI chrome (renderer-agnostic; floats over any world).
- **Three.js + react-three-fiber (R3F) + drei** for the game world, behind an **engine facade**
  (§8) so most Games never touch Three directly.

## 4. Session hierarchy

```
Server → Realm → Place → Room
```

Every node in this region hierarchy carries a **`type`** and **`tags`** (see *Generic nodes*
below), so the tiers are uniform and filterable at any scope.

- **Server** — the process / authority / one URL.
- **Realm** — an isolated tenant: a friend-group's shared space, invisible to other Realms. The
  **traveler + Realm-scoped PlayerState (incl. the backpack) persist here.** A server may be
  **locked to a single implicit Realm** (LAN convenience — skips picking a Realm).
- **Place** — a destination reachable from the hub, with a **`type`** (`game`, `app`, …). A
  **Game is a Place of `type: 'game'`** (Trivia, Checkers, UnturnedClone); future non-game types
  (a chat, a shared whiteboard, a zen garden — see `user-wants.md`, **not built now**) are just
  other Place types. A Place declares its own rules, render topology, netcode tier, interpreters,
  and `RoomState` shape, and **contains ≥1 Room.**
- **Room** — a live instance of a Place (join · spectate · create · **rejoin**). "Room" (not
  "Match") because instances aren't always bounded contests (open-world, persistent instances).

**Convention:** the rest of this doc says **"Game"** for a `type:'game'` Place — the only type in
the POC. The tier, the Manifest, Rooms, PlayerState scoping, and the hub are all **generic over
Place type**; substitute App/other later.

### Generic nodes (type + tags at every tier)
Every region-hierarchy node (Realm, Place, Room — and nominally Server) is a **Node**:
`{ id, type, tags, ...typeData }`. Cheaply, now, this buys:
- **Filtering at any scope** — the hub can filter Places by `type`/tag (`type:game & tag:strategy`,
  `type:app & tag:creative`); Realms and Rooms are likewise taggable/filterable.
- **Per-type contracts** — the mandatory **core capabilities** (§11) are keyed by Place `type`:
  `type:'game'` requires the game core set; a passive `zen-garden` app might require only
  `enter/exit`. Load-time validation checks the node's *type-appropriate* required set.
- Reuses the item **tags** philosophy (type = a query over tags; multi-membership) for
  system-wide consistency.
- *Rationale:* the user wants "Game" to be a swappable label without planning other flavors now —
  this makes the label a `type` field and the tier generic at ~zero cost, while building **zero**
  non-game features.

Third-friend example: a new browser hits the URL → joins the Server → picks a Realm (or auto-drops
if locked) → lands at that Realm's **hub** → may enter a Place and spectate/join a Room per
admission policy. Different Realm ⇒ fully isolated.

## 5. Identity & sessions

- **Now:** an immutable `sessionId` (UUID, minted first visit, never mutated, in localStorage) +
  a mutable `username`. Traveler/backpack keyed by `sessionId` within a Realm.
- **Sessions never merge.** An **account claims exactly one session** (no many-to-one linking);
  logging in on a device **replaces** that device's current guest session. **Guest play is never
  removed** (raw-`sessionId` always works — accounts are an additive flex point). *Rationale:*
  merging divergent inventories/stats has no correct answer; refusing to merge means we never
  write merge logic.
- **Three non-merging device mechanisms:**
  - **Pairing** — a phone becomes an *auxiliary surface* of a live Participant (e.g. secret
    input). No identity transfer → no conflict.
  - **Session transfer (control hand-off)** — move a session's **primary-control** role to
    another surface; the old surface becomes inactive or a companion. Only primary control is
    one-at-a-time.
  - **Session switching** — localStorage may hold several session/account ids; pick which is
    active. Never merges — just selects.
  - Each `sessionId` is immutable (never mutated once minted); a device may hold several and
    select an active one.

## 6. Surfaces, Views, Participants

- **View** — one player's camera into the world.
- **Surface** — a physical display target (TV, browser tab, phone), with two orthogonal
  attributes:
  - **Privacy:** `public/shared` (host TV) or `private/personal` (a phone; required for secret
    input).
  - **Role:** `primary-control` (drives main input; **exactly one active per session at a
    time**) or `companion` (arbitrarily many secondary surfaces with **Game-defined**
    capabilities, from pure read-only — minimap, base-cam, spectator angle — through *scoped
    writes that don't conflict with primary control* — submit a secret answer, ping the map).
    Companions unify the secret-input pad, the FPS second-screen, and spectator views.
- **Render topology** (per-Game): `shared-screen` (all players share one view on one surface;
  thin controllers) or `per-player-view` (one view per player, *packed onto* surfaces —
  multiple views on one surface = split-screen; one per surface = fullscreen-each).
- **Participant** — a person's **seat in a Realm**: a connected person (`sessionId`) owning an
  input source, a **traveler** (character + backpack), and ≥1 surface (each with a privacy +
  role). A Participant *may additionally* occupy a seat in a Room. (Realm-level, not Room-bound —
  so hub trading and the traveler/backpack have a well-defined owner outside any Room.) All of a
  Participant's surfaces render *assigned views* of the same authoritative stream, staying in
  sync for free.

**Home-page entry:** first visit asks "I am playing with [a keyboard] / [my phone]." Phone →
show join code, hold until first phone connects, then enter; Keyboard → enter directly. A join
code is always available (configurably hidden) so anyone can join from a phone anytime.

### Hard invariants (server-enforced, POC day one)
1. **Single primary surface** — at most one `primary-control` surface per session, ever; role
   switches require a server-verified **handoff handshake** (no silent promotion).
2. **Two hard checks:** (a) **Uniqueness** — reject/repair any state giving a session >1 primary,
   checked atomically at every role assignment; (b) **Provenance** — never action a
   state-changing request unless it originates from the session's *current* primary surface,
   checked at the point of actioning any state-changing input; non-primary sources are dropped.
3. **Frictionless guest entry — a hard requirement, never weighed** (GVP User Requirement `U1`). A
   person can **always** play with zero account/registration friction — a raw `sessionId` works out
   of the box and guest play is **never removed**, even after accounts exist (accounts are a purely
   additive upgrade layer). This is an acceptance **gate**, not a nicety or a consequence of the
   no-merge decision: gate a guest and the deliverable is *rejected*. Design for the least-technical,
   most-reluctant participant ("my mom will not want to make an account to play trivia").

## 7. Input

- **Virtual controller** — every participant's input normalizes to one stream (buttons, axes,
  pointer, **text/choice events**). Games read "player N's input" without knowing the source
  (keyboard, phone, gamepad).
- **Input gate** — a per-Game condition that drops input (`not-your-turn`, `dialogue-open`,
  `stunned`, `dead`); the engine drops gated input uniformly + fires a per-Game feedback hook.
  FPS declares zero gates. (Gates read turn state owned by `RoomState`; see §9/§12.)
- **Virtual controls** (mobile-first) — a declarative overlay: joysticks (→ 2D vector / axis),
  buttons (→ actions), sliders, d-pads, gesture zones, at arbitrary anchored positions, each
  mapped to arbitrary axes/actions in the virtual-controller stream. **Desktop maps the same
  abstract inputs to keyboard/mouse.** Game logic reads abstract axes/actions, source-blind.
- **Mobile-first:** every Game renders *aesthetically* on mobile (responsive layout/HUD/canvas),
  even where control is wonky (FPS). Wonky control accepted; ugly rendering never.

## 8. Rendering

- **Two sanctioned world renderers, one HUD layer:**
  - **HUD/chrome — always React/DOM**, renderer-agnostic; floats over any world. This is where
    shared-universe consistency lives.
  - **World — React/DOM** (text / pure-UI Games — they skip Three yet keep the HUD) **or
    Three+R3F** (anything spatial). No third per-Game renderer; exotic libs allowed only as
    *content inside* a sanctioned surface (e.g. a 2D `<canvas>` drawing surface shown as a
    texture in Three).
- **2D = an orthographic camera** over a Three scene. So a 3D asset renders in a "2D" Game for
  free; author a bespoke 2D sprite only for a deliberately different look. Item representation
  fallback chain: `mesh3d → sprite2d → glyph → emoji → name`.
- **In-world UI** via `drei <Html>`: a React component (e.g. a health bar) is built once and
  either floats as a screen-space HUD overlay or embeds at a 3D coordinate.
- **Engine facade** — a high-level API layered on R3F (`Three → R3F → threshold facade → Games`)
  so most Games place/move entities, attach sprites/models, and use prebuilt camera rigs **without
  touching Three**. Escape hatch to R3F/raw Three for stronger control. The facade *is* how the
  world-primitive library presents itself, and it's a **renderer-swap seam** (most game code stays
  renderer-agnostic — insurance, not a full-portability guarantee, since escape hatches leak).
- **Renderer selection (WebGPU vs WebGL2) — deterministic detect + explicit override** (decision
  **D35**, principle `project:P12`): pick the backend by a **runtime feature-detect** (prefer WebGPU
  when a real `requestAdapter()` succeeds; fall back to WebGL2) **plus** an explicit `?renderer=` /
  settings **override**. **No page-load micro-benchmark auto-pick** — "available ≠ faster" is
  driver-dependent, and inferring a winner from a noisy measurement is exactly the kind of opaque
  auto-tuning we reject; the choice stays inspectable, reproducible, and user-overridable. One
  codebase, prefer-WebGPU-when-present; WebGL2 is the reliable default. (Perf detail in `LESSONS.md`.)

## 9. The three legs of state

State has three first-class legs. **Everything is server-authoritative.**

### 9a. Items (cross-Game → open / tolerant-reader)
- **ItemType (definition)** — canonical archetype (identity, tags, affordances, representations,
  base props). One source of truth in a catalog; immutable/shared. Extended **only additively +
  namespaced** (`drawing:brush.toeShape`); never per-Game value-patched. Conflicting *intrinsic*
  values → a different ItemType.
- **ItemInstance** — a concrete item with a unique `instanceId` + mutable per-instance state
  (ammo, durability, dyed color, stack `quantity`). Affordances act on instances, never the
  definition. ("my shirt is blue" / "3 rounds left" is instance state, not a type change.)
- **ItemHandle** — the **opaque accessor** that is the *only* surface game code touches: exposes
  only query methods (`hasTag`, `getAffordance`, `getProp<T>`); raw record is private/branded (no
  enumeration, no raw ref); instances are deep-frozen. No `.getObject()` (add later only if
  unavoidable, returning a frozen clone).
- **Tolerant reader (by construction, not discipline):** ItemTypes are open, additively-evolving
  records (schema *preserves* unknown keys, e.g. Zod `.passthrough()`); access is pull-based via
  ItemHandle, so a Game **can never see a field it didn't query** → nothing to choke on;
  queried-but-missing fields **degrade** (inert + unusable-dialogue or default), never crash.
- **Container** — a capability: an instance holding child `instanceId`s + an
  `accepts(ItemHandle) => bool` predicate + optional capacity. The **backpack is the first
  Container**; chests/quivers/wallets/magazines/equipment-slots reuse it; nesting falls out.
  Currency/stacking = a `quantity` field, not N instances.
- **World Container** — the **Room owns a root Container**: ground loot, board pieces, spawned
  pickups are instances in a Room-owned container (not a backpack). Acquisition = the trading
  **atomic-move** primitive; server serialization → race-free (two players grabbing one med-kit
  resolves deterministically). Acquisition is **fallible** — on `accepts`/capacity rejection,
  route to a **can't-acquire handler** (mirrors the unusable-handler chain) with drop-to-world
  fallback.

### 9b. Vitals (there is no privileged "Health")
- Only **Vitals**, each `{ id, label, color, min=0, max=100, initial, drain?, onZero?, scope,
  visible?, icon?, criticalThreshold? }` (`min`/`max` optional with those defaults; `initial`
  required). `health`/`hunger`/`thirst`/custom `psychic`/`sanity` are all just Vitals; a Game
  declares the set it wants in its Manifest. Inter-vital effects ("hunger empty → drains health")
  are just event-based sources.
- **Damage/heal is a general event-based system** — fall damage, drain, poison, a Checkers-gun
  hit are all **sources** emitting `damage`/`heal` against a vital. A Game opts into the sources
  it wants ("free snacks during trivia" = disable hunger/thirst drain).
- **Vitals module** = the optional batteries-included implementation of the `vitality` core
  capability (§11).
- **Status / Condition** — a named, traveler-attached effect-source in shared vocabulary
  (`poisoned` = drain `health` until cured), persisted at Realm level like the backpack. Applies
  wherever the target vital exists, degrades where it doesn't. Minimal (name + effect + optional
  duration); no stacking/immunity yet.
- **A Game honors persisted PlayerState opt-IN, and may nullify/ignore ANY of it** (`project:P8`
  games sovereign, `project:V3`/`v0:P14` right-size). The framework *carries* Realm-persisted
  PlayerState (Vitals, Statuses, …) across Games, but **a Game must opt IN to render/apply a given
  present condition** — the default is that a carried condition does **not** take effect here (you
  shouldn't have to hunt a potion-cure before sitting down to family trivia; the trivia room can be
  a god-blessed zone of "ephemeral immortality"). This is designed **abstractly + flexibly**: a Game
  can nullify, ignore, or transform *any* PlayerState element, not just a hard-coded set of
  conditions — the opt-in/opt-out mechanism is general, never locked to specific conditions.
  > **TBD (own discussion — design before Phase 2):** the *scope model* for a condition's effect is
  > open. When `poisoned` drains health, is that drain a **Realm-level** deduction from an
  > overall/Realm health, or a **per-Place** effect a Game opts into? (Leaning: **opt-in to render
  > present conditions**, i.e. a condition is carried at Realm scope but only *acts* where a Game
  > opts in.) Whichever we choose, keep it abstract. Mark and revisit before building Vitals/Status
  > (Phase 2). Tracked in `docs/DEFERRALS.md`.

### 9c. RoomState (Game-private → closed & fully typed) — the third leg
- **RoomState** — Game-owned, **strongly-typed, server-authoritative reducer state**: the board
  position, the current question, whose turn it is, projectile positions, world entities. Unlike
  Items (cross-Game, open), RoomState is **Game-private** — the Game owns its own typed shape, so
  *no* tolerant-reader; it's used with full types. Declared in the Manifest; synced via the
  Game's netcode tier (§13).
- **Reducer** — game-specific effects (namespaced, e.g. `trivia:grantGuess`) are actions
  dispatched to the Game's RoomState reducer. (This *names* the "Game reducer.") Shared effects
  (`heal`/`damage`) stay framework-owned/unprefixed → Vitals.
- **Turn manager** — a standard RoomState reducer module owning `currentTurn`; the input gate is
  a thin read over it. (No new concept.)

### PlayerState scoping
- **PlayerState** = umbrella for a player's mutable state (**Vitals, Statuses, Inventory**, …).
  Each category is scoped to a session tier: **Realm** (persists across Places — default home for
  health/status/backpack), **Place** (persists across a Place's Rooms, no leak to other Places), or
  **Room** (ephemeral). (**Server** scope exists but crosses Realm isolation → reserved for
  global/account data; **deferred**.) (Scope tiers mirror the region hierarchy — Realm/Place/Room;
  a **Game** being a `type:'game'` Place, "Place scope" = the per-Game-persistence a Game gets.)
- **Resolution strategy** per category, per Place/Room: `inherit` (use the Realm instance) ·
  `extend` (Realm + local additions) · `isolate` (fresh local copy; no propagation) · `ignore`.
- **Inventory is locked** to `inherit`/`extend` — the Realm backpack is always present and always
  travels; a Game may extend (a Room-scoped loadout container) or restrict usability, but may
  never `isolate` or `ignore` it. Unified experience enforced at the data layer.

### 9d. Scoped shared/world state + the client-agnostic contract

- **Scoped shared state (read-up tree).** Beyond per-player PlayerState, each tier
  (Server/Realm/Place/Room) may hold **shared** state (non-player: a clock, `timeScale`, weather). A
  Place/Room reads its own **+ ancestor** tiers' shared state (read *up* the tree); only the owning
  tier (server authority) **writes**. Enables cross-game unification — e.g. a Realm-level `timeScale`
  every game renders at — without the coupling/isolation problems of arbitrary any-to-any reads.
  (Decision D34; generalizes PlayerState scoping. **Built upfront as first-class** — the read-up
  scoped-state seam is cheap now and issue-prone to retrofit, so it's a foundational primitive for
  every tier, not deferred until a concrete trigger.)
- **Client-agnostic contract (forward-compat for Unity / any client).** All authoritative state
  lives on the **server** as plain serializable data, exposed via a **language-neutral protocol**
  (JSON now; if binary, a cross-language format — protobuf/MessagePack, §13 — so C# types can be
  generated). The client is a thin **`render(state) + sendInput`** that persists only its own
  **identity** (browser localStorage, Unity PlayerPrefs, …). **Nothing in the contract assumes a
  browser; no authoritative state or game-deciding logic lives in the client.** Consequence: a
  non-Three client (e.g. Unity) is mostly a **re-skin** — new rendering/input reusing the same
  server-side logic — not a logic rewrite (except the prediction tier, which needs the reducer
  in-language). (Decision D33.)

## 10. The interpreter / effects pipeline

Using an item affordance runs server-side through **trigger → guard → interpret → apply**:
1. **Trigger** — a player uses a verb on an ItemInstance.
2. **Guard** — input gates + does the Game interpret this verb + does the item satisfy the verb's
   required props/world-capabilities. Fail → the **unusable-handler chain** (a prioritized list of
   `(item) => message | null`; first non-null wins; falls to a global default; per-Game handlers
   optionally prepend; kept swappable).
3. **Interpret** — the Game's **pure** interpreter runs and returns **effects as data** (it does
   not mutate state):

   ```ts
   // ctx is the frozen public contract — get it right before any interpreter exists.
   type InterpretFn = (ctx: {
     item: ItemHandle
     actor: ParticipantRef
     target?: EntityRef; targets?: EntityRef[]     // resolved from input (aim/click) pre-interpret
     participants: ParticipantRef[]
     roomState: RoomStateReadView                   // Game-typed read view (POC code names this
                                                    // `matchState` — a pre-rename residue; V1 uses `roomState`)
     worldQuery: WorldQuery
   }) => Effect[]                                    // each Effect names its subject/target
   ```
   Example — same apple: sidescroller `consume` → `[{heal:{target:actor, vital:health, amount:20}}]`;
   trivia `consume` → `[{ "trivia:grantGuess": {target:actor, n:1} }]`.
4. **Apply** — a dispatcher routes each effect to its owning system: shared `heal`/`damage` →
   **Vitals**; **namespaced** game-specific effects → the Game's **RoomState reducer**; instance
   mutations (spend ammo) → the instance. **Ordering & atomicity:** effects apply **sequentially in
   emission order, within one server transaction, all-or-nothing on error**; interpreters see the
   **pre-effect** snapshot; derived events (`onZero`, cascades) fire **after** the batch settles.

**RoomOutcome** — when `resolve` fires, the Room emits a `RoomOutcome`: per-participant
`{ rank/score/status }` + room-level `{ winner | draw }`. Score is typically a **Room-scoped
Vital** (composes) or a scoreboard module. Enables a shared "you won" HUD + trophy-item crossover.

## 11. Crossover model & core verbs

- Items declare **abstract affordances** (`{ verb, confers/params }`) in shared vocabulary (`verb`s
  like `consume`/`equip`/`throw`; stat terms like `vitality`, deliberately *not* `health`). Each
  Game **interprets** them → local mechanics. New Game ⇒ new interpreters, not new items; new item
  ⇒ works in every Game that understands its affordances.
- **Vocabulary** = a small curated **core** (in this doc) + **namespaced game-local extensions**.
- **Core capabilities (mandatory)** — every Game must address these or the server refuses to load
  it (enforces crossover): `enter`, `exit`, `eliminated`/`die`, `resolve` (reach an end/win state),
  `acquire`, and **`vitality`** (a mandatory *capability acknowledgment* — "do you have a notion of
  vitality?" — **not** an action verb; a Game may `optOut` = declare it does nothing). Everything
  else is an **optional verb** under graceful degradation. The required set is **keyed by Place
  `type`** (§4): this is the `type:'game'` set; other Place types define their own smaller sets.
- **World capability** — advisory verb tags (`needs-space`, `needs-targets`, `needs-realtime`)
  describing what the game-world must provide; pick sensible *defaults* only (degrade + which
  unusable-dialogue). **Not** prohibitions — a Game is always sovereign and may opt in to any verb
  (Checkers-with-guns: shoot a piece, consume ammo, run to another Game to reload).

## 12. Game Manifest

Every Game ships a **declarative Manifest** — its contract, readable without running it. Carries:
identity (name/theme/art), render topology + renderer, netcode tier, Room-admission (both axes),
player min/max + roles, vitals config, HUD config, RoomState shape, interpreted/opted-out verbs,
surface requirements (`requiresPrivateSurface`), and disconnect/reap policy (§14).

Triple duty: (1) the server **validates** it at load and **refuses that Game per-Game, not the
whole Server** if mandatory core capabilities are unaddressed — rendering a **disabled door
placard with the reason** (distinguish schema errors from contract errors; log structured detail);
(2) the hub **renders the door placard** (`👥 2–8 · ⚠ Food drains · 🔒 needs your phone`); (3)
**drives** admission, HUD assembly, and surface-pairing.

## 13. Netcode

One model: clients send input → the **server (authority)** computes true state → broadcasts. Three
per-Game **tiers** (a Manifest knob):
1. **turn-based / lockstep** — nothing happens between turns; send move → validate → broadcast.
   Nearly free.
2. **authoritative-snapshot** — the server broadcasts periodic world snapshots.
3. **prediction + reconciliation** — clients predict locally and correct against the authority to
   hide latency. Only real-time-across-the-internet needs this.

Turn-based games broadcast on change; real-time games add periodic snapshots (tier 2) and
*optionally* prediction+reconciliation (tier 3). Tier 3 is a client-only layer that changes nothing
about the architecture — so it's a strict superset, and **deferred for the POC** (POC stays
latency-tolerant: LAN / local server). The authority means no client-side drift is possible.

### Lag-mitigation seams (design-ready, deferred)

Per the user's direction — "design this in ways where, even if we don't implement all of them now,
they are trivially added as need arises" — the netcode is structured so each standard lag-fighting
technique drops into a specific layer without touching game logic. **None are built in the POC.**

| Technique | Slots into | Already enabled by |
|---|---|---|
| Binary / bit-packed wire | the serialization **codec** (one choke point; JSON today) | typed `ClientMsg`/`ServerMsg` |
| Snapshot delta-compression | server broadcast (diffs vs full state) | authoritative snapshots |
| Client prediction + reconciliation | client re-runs the **same reducer** on pending inputs (needs input sequence numbers) | **TS-everywhere + shared `core` reducers (§3, §9c)** |
| Entity interpolation | client renders from a past-buffered snapshot | per-player-view topology |
| Lag compensation | server keeps a ring-buffer of past authoritative states | server authority |
| Fixed tick + input batching | server tick loop | authoritative server |

**Deliberately JSON for now:** a POC is build-to-learn, and a *readable* wire is worth more than
saved bytes while diagnosing behavior — a binary protocol fights observability. Swap to a binary
codec only when a real-time cross-network game actually feels bad (the tier-3 trigger). Biggest
payoff is free: because the reducer is shared TypeScript, client prediction re-runs the *exact*
server logic — the bug-prone part of prediction (keeping client/server sims identical) is already
solved.

### Message codec (deferred design)

The serialization seam is a **schema-defined codec**: each wire message is declared **once** (a Zod
schema — which also yields runtime validation + the TS type), and a pluggable encoder turns an
instance into the configured format. A single config flag (`THRESH_WIRE=json|binary`) flips the
*whole* wire between **readable JSON** (default; debuggable, incl. in prod when something breaks) and
a compact binary encoding — **zero per-call-site effort**, since send/receive already go through one
choke point. (This realizes the user's "threshpacket" idea: one dataclass-like schema → `.encode()`
to JSON or compressed bits via a flag → decode back to a validated instance.)

Binary tier — prefer an **established format** over hand-rolled bit-packing, cheapest-first:
- **MessagePack / CBOR** — near-drop-in, ~half of JSON, still tool-decodable. First choice.
- **protobuf / FlatBuffers** — schema-driven, smaller (varints, numeric field tags).
- **Custom bit-packing** (declared field bit-widths, packed to the bit) — maximal compression, but
  fiddly (endianness/alignment/versioning). **Not adopted — not part of v0.** Considered only *if* a
  specific hot path (high-frequency / per-tick, bandwidth-dominating — movement/physics snapshots)
  ever measurably needs sub-MessagePack compression; hand-rolling *all* serialization is a maintenance
  tax + a reinvention our "right tools over vanilla hacks" rule warns against. (Recorded as the
  discarded hand-rolled alternative under `v0:D32`.)

None built now (JSON only). Schema-once keeps adding a codec localized — it never touches game or
view logic.

## 14. Room lifecycle & connection state

- **Admission (two axes):** *Concurrency* — single-room vs **multi-room**; *Admission* —
  `open-join` · `lobby` · `spectate-and-wait` (join on an event, e.g. next round) · `spectate-only`.
  Friendly presets: *Multi-room* = multi-room+open-join; *Lobby*; *spectateAndWait*; *default* =
  single-room+open-join. (Compose: multi-room + spectate-and-wait = many Chess Rooms joinable only
  between rounds.)
- **Connection state** per Participant: `connected | disconnected-grace | gone`. Per-Game
  **disconnect policy** (Manifest): `freeze | forfeit | skip-turn | pause-room`. **Room-empty
  policy:** reap-immediately vs keep-N-min for rejoin.
- **Rejoin = reattaching to a still-live Room.** Room-scoped state is held server-side across the
  grace window; only *ending* the Room discards it. (Realm-scoped state always persists regardless.)
- **Seat materialization** (build-time hook): `onParticipantJoin(room) => initial seat/PlayerState`;
  a spectator→participant promotion event. Decidable when the first multi-round Game is built.

## 15. Hub / Holiday-Doors

The Realm's home page renders a **door per Game** from its Manifest (placard: name/art, player
count, vitals warnings, requirements, active-Room count). Entering a door → join/spectate/create a
Room per admission policy. **Insight:** the hub is itself just a special Game (a Three scene whose
doors are interactable objects) — so the immersive walkable version is a later skin. **POC:** a
simple placard grid (proves the Manifest→door pipeline).

## 16. Trading subsystem

Cross-cutting, traveler/hub-level. A give/trade is an **authoritative atomic move** of an
ItemInstance (with its `instanceId` + state) between two sessions' Realm backpacks — **no cloning**
(prevents dupe exploits). Give = one-way; trade = two-way + confirm. **POC:** hub-level with a
confirm handshake. **Deferred:** in-Game trading, escrow.

## 17. Component library (core goal)

A rich library across every layer so a future Claude composes a new Game ~90% from prebuilt parts +
thin glue. Categories:
0. **Engine facade** (over R3F/Three) — the simple high-level API most Games use (§8).
1. **World primitives:** globe, board/grid, tilemap, terrain, **camera rigs** (2D-ortho, top-down,
   isometric, FPS), character/avatar controller, projectile.
2. **UI/HUD** (React): bars, nameplate, minimap, dialog, timer, scoreboard, lobby, join-code,
   question-card, answer-buttons, buzzer.
3. **Layout templates:** shared-screen, split-screen, phone-controller pads, quiz layout.
4. **Mechanic systems:** turn manager, round/timer loop, scoring, matchmaking/lobby, grid movement,
   hit detection, voting/buzzer, quiz Q&A flow, spawner.
5. **Input schemes:** d-pad, aim+fire, text-entry, buzzer, drawing — plus the virtual-controls
   overlay, all feeding the virtual-controller stream.
6. **Interpreters/effects:** reusable affordance interpreters + effect handlers.

Worked example: "globe country-quiz" = Globe primitive + marker-placement + quiz-Q&A mechanic +
scoring + round-timer + text/multiple-choice input + standard HUD ≈ 90% prebuilt; bespoke glue =
"pick a random country, place the X, check the answer."

**Discipline:** do NOT pre-build the library (over-design trap). **Grow it bottom-up** — the two
dissimilar POC Games force out the first real components; the scaffolding's job is a clean
**contribution pattern + package boundaries** so the library compounds per Game.

## 18. Durable-design principle

Separate **semantics** (data + effects, engine-agnostic) from **representation** (how it's drawn)
from **netcode** (how it syncs), behind stable interfaces. Rendering is the disposable layer; the
authoritative data model is durable. Keep the core model clean + engine-agnostic so pivots hit
rendering, not Game/item definitions. This is build-to-learn; design for cheap pivots.

## 19. Deferred wants

See `user-wants.md` — the running parking lot reviewed before any V1 commitment.

---

## 20. Glossary (quick reference)

- **Server / Authority** — the process holding the single source of truth; the only writer of state.
- **Realm** — isolated friend-group tenant; home of the traveler + Realm-scoped PlayerState.
- **Place** — a hub destination with a `type` (`game`, `app`, …) and tags; **Game** = a Place of
  `type:'game'`; contains ≥1 Room. (POC builds only `type:'game'`.)
- **Node (region hierarchy)** — every tier (Realm/Place/Room, nominally Server) carries
  `{ id, type, tags }`, enabling filtering at any scope and per-type contracts.
- **Room** — a live instance of a Place (join/spectate/create/rejoin).
- **Traveler** — the player-character moving through all Games in a Realm (name/stats/backpack).
- **Participant** — a person's Realm seat (sessionId + input + traveler + surfaces); may also hold a
  Room seat.
- **Surface** — a display target, with `privacy` (public/private) × `role` (primary-control /
  companion).
- **View** — one player's camera into the world. **Render topology** — shared-screen vs
  per-player-view.
- **Virtual controller** — the normalized input stream. **Input gate** — per-Game condition dropping
  input.
- **ItemType / ItemInstance / ItemHandle** — item definition / concrete instance / opaque accessor.
- **Affordance / Verb / Interpreter / Effect** — abstract capability / action / Game's mapping to
  mechanics / the data a interpreter emits.
- **Container / World Container** — capability holding child instances / the Room-owned root.
- **Vital / Status** — a tracked quantity / a persistent traveler-attached effect-source.
- **RoomState** — Game-private, typed, authoritative reducer state (board/question/turn/entities).
- **RoomOutcome** — per-participant result + room winner/draw, emitted on `resolve`.
- **PlayerState** — umbrella (Vitals/Statuses/Inventory) scoped Realm/Place/Room via
  inherit/extend/isolate/ignore.
- **Game Manifest** — a Game's declarative contract (validated per-Game; drives the door placard).
- **Netcode tier** — turn-based / authoritative-snapshot / prediction+reconciliation.
- **Hub / Holiday-Doors** — the Realm home page of doors.
- **Core capability** — a mandatory verb/acknowledgment every Game must address (`enter`, `exit`,
  `eliminated`, `resolve`, `acquire`, `vitality`).
