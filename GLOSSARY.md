# threshold — Glossary

> **CANONICAL — living single-source-of-truth for shared language.** This root glossary is the
> central vocabulary for the whole project; use these terms consistently across design, plan, GVP,
> and code (value V4: Consistency). The design doc (`docs/plans/2026-07-19-threshold-design.md`) is
> canonical for *mechanics*; this file is canonical for *terms*. When they disagree, fix the drift
> (they must not).
>
> Canonical hierarchy: **`Server → Realm → Place → Room`** — a **Game** is a Place of `type:'game'`
> (the only type built so far); every tier node carries `{ type, tags }` for filtering at any scope.
> (Supersedes the earlier `Match`→`Room` and `Game`-tier→`Place` renames.)
>
> ⚠️ *Refresh pending:* some entries below predate the `Place`/`RoomState` additions and are being
> reconciled term-by-term against design §20 during the V1 design/plan re-review. Where an entry here
> conflicts with the design doc, the design doc wins until this file is updated.

Concrete, coherent language so terms stay consistent across design + code. Keep authoritative as
concepts solidify. Add terms as we coin them.

---

## Play model & networking

- **Server / Authority** — the standalone process that holds the single source of truth
  for world state. Always present. Computes true state from client input and broadcasts
  it. LAN vs internet only changes *where this process runs*.
- **Client** — a web browser. The only kind of client. Renders views, sends input.
- **Netcode** — the code that keeps multiple machines agreeing on "what is the state of
  the world right now" despite a slow / lossy / jittery network.
- **Netcode tier** — a per-game knob for how much sync machinery is needed:
  1. **turn-based / lockstep** — nothing happens between turns; send move → validate →
     broadcast. Nearly free.
  2. **authoritative-snapshot** — server broadcasts periodic world snapshots.
  3. **prediction + reconciliation** — clients predict locally and correct against the
     authority to hide latency. Only real-time-across-the-internet needs this. A client-only
     layer (strict superset of the architecture) → **deferred for the POC** (which stays
     latency-tolerant: LAN / local server).
- **Client-side prediction** — a client shows the result of its own input immediately
  without waiting for the server round-trip.
- **Reconciliation** — smoothly correcting a client's predicted state when the
  authority's true state arrives and differs ("rubber-banding" when bad).
- **Interpolation** — drawing *other* players slightly in the past, smoothly, between
  received snapshots.
- **Lag compensation** — the authority rewinding time to judge an action (e.g. "did the
  shot hit where the shooter *saw* the target?").

## Rendering & display

- **View** — one player's camera into the world.
- **Surface** — a physical display target: a TV, a browser tab, a phone screen. Two orthogonal
  attributes:
  - **Privacy:** **public/shared** (visible to others, e.g. the host TV) or **private/personal**
    (only that participant sees it, e.g. their phone). Secret input requires a private one.
  - **Role:** **primary-control** (drives the main input — move/aim; **exactly one active per
    session at a time**, so two devices never fight over one character; "session transfer" =
    handing this role to another device) or **companion** (arbitrarily many secondary surfaces;
    capabilities are **Game-defined**, from pure read-only — minimap, a placed base-cam/monitor,
    a spectator angle — through *scoped writes that don't conflict with primary control* — submit
    a secret answer, ping the map, place a camera). Companion surfaces unify the secret-input
    pad, the FPS second-screen, and spectator views into one concept. **Hard invariant
    (server-enforced):** ≤1 primary-control surface per session, ever, via a verified handoff
    handshake; state-changing actions from non-primary surfaces are rejected (see NOTES → Hard
    invariants).
- **Participant** — a person's **seat in a Realm**: a connected person (`sessionId`) owning an
  input source (virtual controller), a **traveler** (character + backpack), and **≥1 surface**
  (each with a privacy + role). A Participant **may ALSO occupy a seat in a Room**. Realm-level,
  not Room-bound — so hub trading and the traveler/backpack have a well-defined owner outside any
  Room. The person-level entity that `View`/`Surface`/input all attach to. All the Participant's
  surfaces render *assigned views* of the same server-authoritative stream, so they stay in sync
  for free (no new machinery; still nothing to merge).
- **Device pairing** — lightweight, account-free flow to attach another device (usually a
  phone) to an existing Participant as a private surface: phone joins with the same name →
  host surface asks *"Someone joined from `<Prettified UA>` — is this you?"* → seated player
  confirms on the host → linked. Name-matching is spoofable by design; the host-confirm gate
  is the guard (fine for a friends-only Realm). Full accounts = optional later upgrade.
- **Render topology** — a per-game declaration of how views map to surfaces:
  - **shared-screen** — all players share one view on one surface (thin controllers).
  - **per-player-view** — one view per player, *packed onto* surfaces. Multiple views on
    one surface = **split-screen**; one view per surface = fullscreen-each (e.g. remote).

## Input

- **Virtual controller** — the normalized input stream from a participant (buttons, axes,
  text events, pointer). Abstracts away whether the source is a keyboard, phone, or
  gamepad. Games read "player N's input" without knowing the source.
- **Input gate** — a per-game condition under which a player's input is dropped
  (not-your-turn, dialogue-open, stunned, dead, ...). Engine drops gated input uniformly
  and fires a per-game feedback hook. FPS declares zero gates.
- **Join code** — the code that lets a phone (or another browser) join a running session.
  Always available; configurably hidden.

## Shared objects

- **Item** — pure, engine- and game-agnostic data: identity, tags, affordances,
  properties, representations. Source of truth on the server. Shared TS types across
  server + client.
- **Affordance** — an abstract, declarative capability an item offers, e.g.
  `{ verb: "consume", confers: { vitality: +20 } }`. Deliberately game-neutral.
- **Verb** — the action portion of an affordance (`consume`, `equip`, `throw`, ...) drawn
  from the shared vocabulary.
- **Stat / vocabulary term** — an abstract, game-neutral quantity an affordance references
  (e.g. `vitality`, not `health`). Part of the shared vocabulary each game interprets.
- **Representation** — how an item is drawn in a given context, with a fallback chain
  `mesh3d → sprite2d → glyph → emoji → name`. Default: reuse the 3D mesh flattened by an
  orthographic camera in 2D; supply a bespoke 2D sprite only for a deliberately different look.
- **Interpreter** — a per-game mapping from abstract affordances → that game's concrete
  mechanics (e.g. `vitality` ⇒ `+HP` in a sidescroller, ⇒ `+1 guess` in trivia). New game
  ⇒ new interpreter, not new items.
- **Effect** — the **data an interpreter emits** (it does not mutate state); each Effect names
  its subject/target (e.g. `{heal:{target:actor, vital:health, amount:20}}`,
  `{"trivia:grantGuess":{target:actor, n:1}}`). Using an affordance runs server-side through the
  **trigger → guard → interpret → apply** pipeline: *trigger* (a player uses a verb on an
  instance) → *guard* (input gates + does the Game interpret it + item satisfies required
  props/world-capabilities; fail → unusable-handler chain) → *interpret* (the Game's pure
  interpreter returns `Effect[]`) → *apply* (a dispatcher routes shared `heal`/`damage` → Vitals,
  namespaced effects → the Game's RoomState reducer, instance mutations → the instance;
  sequential, one transaction, all-or-nothing). The interpreter's frozen **`ctx`** carries
  `item` (ItemHandle), `actor`, `target(s)`, `participants`, a Game-typed **RoomState read-view**,
  and `worldQuery`.
- **Semantics / Representation / Netcode** — the three layers we keep separated behind
  stable interfaces. Semantics (durable data model) survives pivots; representation is the
  disposable layer.
- **ItemType (definition)** — the canonical archetype of an item (identity, tags,
  affordances, representations, base props). **One source of truth**, lives in a catalog,
  immutable/shared. Extended only **additively + namespaced** (`drawing:brush.toeShape`);
  never per-Game value-patched. Conflicting *intrinsic* values → make a different ItemType.
- **ItemInstance** — a concrete item in a backpack, with a unique **`instanceId`** and
  **mutable per-instance state** (ammo, durability, dyed color, inscription, stack
  `quantity`). Affordances act on instances (e.g. `fire` decrements *this* instance's ammo)
  — never on the definition. Dissolves most apparent "patch" needs: "my shirt is blue" /
  "3 rounds left" is instance state, not a type change.
- **Container** — a *capability*, not a new kind of thing: an ItemInstance whose instance
  state holds child `instanceId`s + an **`accepts(ItemHandle) => bool`** predicate (built on
  tags) + optional capacity. The **backpack IS the first Container**; chests, quivers,
  wallets, magazines, and equipment-slots all reuse it. Nesting falls out (containers hold
  containers by reference).
- **World Container** — the **Room owns a root Container**: ground loot, board pieces, and
  spawned pickups are instances in a Room-owned container (not a backpack). Acquisition uses the
  trading atomic-move primitive (server-serialized → race-free) and is **fallible** — on
  `accepts`/capacity rejection it routes to a **can't-acquire handler** (mirrors the
  unusable-handler chain) with a **drop-to-world fallback**.
- **Currency / stacking** — no new concept: an item tagged `currency` (or any stackable) with
  a `quantity` in instance state, not N separate instances.
- **ItemHandle** — the opaque accessor that is the ONLY surface game code touches. Exposes
  *only* query methods (`hasTag`, `getAffordance`, `getProp<T>`); the raw record is
  private/branded with no enumeration and no raw ref. Instances are deep-frozen. No
  `.getObject()` is provided (add later only if truly needed, returning a frozen clone).
- **Backpack / Inventory** — a player-owned collection of ItemInstances that persists as the
  traveler moves between Games within a Realm (a Game may not *use* everything, but carries
  it).
- **Vocabulary** — the shared language items and Games speak: a small curated **core** (verbs
  like `consume`/`equip`/`throw`, stat terms like `vitality`; defined in the design doc) plus
  **namespaced game-local extensions** (`drawing:brush.toeShape`). Items declare abstract
  affordances in it; each Game interprets them → local mechanics.
- **Core capability (mandatory)** — a capability every Game MUST address or the server refuses to
  load it (enforces the crossover experience). Tiny, tweakable list: `enter`, `exit`,
  `eliminated`/`die`, `resolve` (reach an end/win state), `acquire`, `vitality`. Note `vitality`
  is a mandatory *capability acknowledgment* ("do you have a notion of vitality?") — **NOT** an
  action verb. A Game may formally `optOut` (declare it does nothing) rather than implement real
  behavior. The required set is **keyed by Place `type`** (§4): this is the `type:'game'` set;
  other Place types define their own smaller sets.
- **Optional verb (degradable)** — every other verb; graceful degradation applies when a
  Game doesn't interpret it.
- **World capability** — advisory tag on a verb (`needs-space`, `needs-targets`,
  `needs-realtime`) describing what the *game-world* must provide for the verb to mean
  something. Picks sensible *defaults* only (degrade + which unusable-dialogue). NOT a
  prohibition — a Game is always sovereign and may opt in to any verb (Checkers-with-guns).
- **Unusable-handler chain** — a prioritized list of `(item) => message | null` handlers; the
  first non-null wins, falling through to a global default catch-all. Lets you show
  item-specific messages ("The Ring hums, but stays silent here") instead of one generic
  line. Per-Game handlers optionally prepend; kept swappable.
- **Tolerant reader** — guarantees (by *construction*, not discipline) that no Game ever
  breaks on unexpected item data: ItemTypes are **open, additively-evolving records** (schema
  *preserves* unknown keys, e.g. Zod `.passthrough()`); access is **pull-based via
  ItemHandle** — a Game *asks* by name and can never see a field it didn't query, so there is
  nothing to choke on; queried-but-missing fields **degrade** (inert + unusable-dialogue or a
  default), never crash. Extension fields are **namespaced** (`drawing:brush.toeShape`).
- **Trading subsystem** (parked) — a cross-cutting traveler/hub-level mechanic for
  sharing/giving/trading backpack items between players; operates *around* Games, not
  inside them. Design TBD.

## Session hierarchy (multi-tenancy)

```
Server → Realm → Place → Room
```

- **Server** — the process / authority / one URL (also defined under networking).
- **Realm** — an isolated tenant on the server: a group of friends' shared space,
  invisible to other Realms on the same server. The **traveler + backpack persist at this
  level**, across Places. Config: a server may be **locked to a single implicit Realm**
  (LAN convenience — skips the "pick a Realm" step).
- **Place** — a destination reachable from the hub, with a **`type`** (`game`, `app`, …); a
  **Game** is a Place of `type:'game'` (Checkers, Trivia, UnturnedClone) — the only type built
  so far. Declares its own rules, render topology, netcode tier, interpreters, and `RoomState`
  shape, and **contains ≥1 Room.** Future non-game types (a chat, a shared whiteboard) are just
  other Place types.
- **Node (region hierarchy)** — every tier (Realm/Place/Room, nominally Server) is a Node
  carrying `{ id, type, tags }`. This buys **filtering at any scope** (the hub filters Places by
  `type`/tag — `type:game & tag:strategy`; Realms and Rooms are likewise taggable) and
  **per-type contracts** (the mandatory core capabilities are keyed by Place `type`: a
  `type:'game'` node requires the game core set, a passive `zen-garden` app might require only
  `enter/exit`). Reuses the item **tags** philosophy for system-wide consistency.
- **Game Manifest** — a Game's **declarative contract**, readable without running it. Carries
  identity (name/theme/art), render topology + renderer, netcode tier, Room-admission (both
  axes), player min/max + roles, vitals config, HUD config, **RoomState shape**,
  interpreted/opted-out verbs, surface requirements (e.g. `requiresPrivateSurface`), and
  **disconnect/reap policy**. Triple duty: (1) the server **validates** it at load and
  **refuses that Game per-Game, not the whole Server** if mandatory core capabilities are
  unaddressed (rendering a **disabled door placard with the reason**); (2) the hub **renders the
  door placard** from it (*"👥 2–8 · ⚠ Food drains · 🔒 needs your phone"*); (3) **drives**
  admission, HUD assembly, and surface-pairing prompts.
- **Room** — a live instance of a Place (join · spectate · create · **rejoin**). "Room" (not
  "Match") because instances aren't always bounded contests (open-world, persistent instances).
  Default on entering a Game with an active Room: **wait-and-watch (spectate)**.
- **Room admission (two axes)** — how you get into a Room:
  - *Concurrency:* single-room vs **multi-room** (many concurrent Rooms).
  - *Admission:* `open-join` · `lobby` · `spectate-and-wait` (join only on an event, e.g.
    next round) · `spectate-only`.
  - Friendly presets on top: *Multi-room* = multi-room + open-join; *Lobby* = lobby;
    *spectateAndWait* = spectate-and-wait; *default* = single-room + open-join. (Compose:
    multi-room + spectate-and-wait = many Chess Rooms joinable only between rounds.)
- **Connection state / disconnect policy / rejoin / seat materialization** — per-Participant
  connection state (`connected | disconnected-grace | gone`); a per-Game **disconnect policy**
  (`freeze | forfeit | skip-turn | pause-room`) + **room-empty policy** (reap-immediately vs
  keep-N-min); **rejoin** = reattaching to a still-live Room (Room-scoped state held server-side
  across the grace window; only *ending* the Room discards it; Realm-scoped state always
  persists); **seat materialization** = a build-time `onParticipantJoin(room)` hook minting an
  initial seat/PlayerState (spectator→participant promotion).

## Universe / experience

- **Traveler** — the single player-character that moves through all Games within a Realm,
  carrying a name, stats, and backpack.
- **Identity** — now: an immutable `sessionId` (UUID, first visit, never changes, in
  localStorage) + a mutable `username`. Traveler/backpack are keyed by `sessionId` within a
  Realm. **Sessions never merge.** An **account claims exactly one session** (no linking many
  sessions to one account); logging in on a device **replaces** (loses) that device's current
  guest session. **Guest play is never removed** (raw-sessionId always works — accounts are a
  flex point / additive layer). Rationale: merging divergent inventories/stats is a
  no-correct-answer nightmare; refusing to merge means we never write merge logic.
  Three non-merging device mechanisms:
  - **Pairing** — a phone becomes an *auxiliary surface* of a live Participant (secret input).
    No identity transfer → no conflict. (This, not transfer, is how a keyboard player gets a
    private surface.)
  - **Session transfer (control hand-off)** — move a session's **primary-control** role to
    another surface (switching hands off control; the old surface becomes inactive or a
    companion). Only *primary control* is one-at-a-time — **companion surfaces are additive**
    (see Surface → Role). No drift: only the server writes state, only one surface controls.
  - **Session switching** — localStorage holds several session/account ids; pick which is
    active. Preserves a separate phone session; never merges — just selects.
  - (Exact locking edge-semantics: a build-time question, not a design blocker.)
- **Hub / Holiday Doors** — the Realm's home page where the traveler chooses which Game
  (door) to enter. Balances "you are a character walking through worlds" with convenient UI.
- **HUD module** — a shared UI element (nameplate, stats, minimap, backpack, compass). Each
  Game declares a **HUD config**: which modules are *available*, their position, style/
  theme, and trigger (always-on / on-demand / event-driven). Default theme + per-Game
  override. Kept even when mechanically irrelevant, to preserve the shared-universe vibe.
- **Vitals module** — an *optional* framework implementation of the `vitality` core capability.
  **There is no privileged "Health"** — only **Vitals**, each declared as
  `{ id, label, color, min=0, max=100, initial, drain?, onZero?, scope, visible?, icon?,
  criticalThreshold? }`. `health`/`hunger`/`thirst`/custom `psychic`/`sanity` are all just
  Vitals; a Game declares the *set* it wants in its Manifest. Inter-vital effects ("hunger
  empty → drains health") are just event-based **sources**. Damage/heal is a general
  event-based system (fall, drain, poison, a Checkers-gun hit are all sources emitting
  `damage`/`heal` against a vital). Core capability = mandatory acknowledgment; Vitals module =
  the batteries-included way to satisfy it.
- **PlayerState** — umbrella for a player's mutable state (**Vitals, Statuses, Inventory**,
  …). Any category can be **scoped** to a session tier: **Realm** (persists across all Places —
  default home for health/status/backpack), **Place** (persists across a Place's Rooms, no
  leak to other Places), or **Room** (ephemeral). (**Server** scope exists as the outermost
  tier but crosses Realm isolation → reserved for global/account data; **deferred**.)
- **PlayerState resolution strategy** — how a Place/Room handles each PlayerState category:
  **inherit** (use the Realm instance directly) · **extend** (inherit Realm + add local, e.g.
  Realm `health` + Game-local `psychic`) · **isolate** (fresh local copy; no propagation up) ·
  **ignore** (absent here).
- **Inventory scope (locked)** — Inventory is **hardcoded to `inherit`/`extend`** — the Realm
  backpack is always present and always travels; a Game may extend with a Room-scoped loadout
  container or restrict usability (via `accepts`/interpreters), but may **never** `isolate` or
  `ignore` it. Enforces the unified experience at the data layer.
- **Vital scope** — a Vital's PlayerState scope: **Realm** (persists across Places, e.g.
  `health`), **Place** (across a Place's Rooms), or **Room** (resets, e.g. a "focus meter").
- **Status / Condition** — a named, traveler-attached effect-source expressed in shared
  vocabulary (`poisoned` = "drain `health` 2/s until cured"), persisted at the Realm level
  like the backpack. Applies in any Game that has the target vital; **degrades** (carried but
  inert, optionally shown as an icon) where a Game lacks it. Kept minimal (name + effect +
  optional duration); no stacking/immunity rules yet (YAGNI).

## Game-private state (the RoomState leg)

- **RoomState** — the **third leg of state**: Game-owned, **strongly-typed,
  server-authoritative reducer state** (the board position, the current question, whose turn it
  is, projectile positions, world entities). Unlike Items (cross-Game, open) it is
  **Game-private** — the Game owns its own typed shape, so *no* tolerant-reader; used with full
  types. Declared in the Manifest; synced via the Game's netcode tier.
- **Reducer** — game-specific effects (namespaced, e.g. `trivia:grantGuess`) are actions
  dispatched to the Game's RoomState reducer. (Shared effects `heal`/`damage` stay
  framework-owned/unprefixed → Vitals.)
- **Turn manager** — a standard RoomState reducer module owning `currentTurn`; the input gate is
  a thin read over it. (No new concept.)
- **RoomOutcome** — emitted when `resolve` fires: a per-participant result
  `{ rank / score / status }` + room-level `{ winner | draw }`. Score is typically a Room-scoped
  Vital (composes) or a scoreboard module. Enables a shared "you won" HUD + trophy-item crossover.
- **Scoped shared state / world state (read-up tree)** — beyond per-player PlayerState, each
  tier (Server/Realm/Place/Room) may hold **shared** (non-player) state — a clock, `timeScale`,
  weather. A Place/Room reads its own **+ ancestor** tiers' shared state (read *up* the tree);
  only the owning tier (server authority) **writes**. Enables cross-game unification (a
  Realm-level `timeScale` every game renders at) without arbitrary any-to-any coupling.
  (Generalizes PlayerState scoping; **built upfront as first-class** for all tiers — the read-up
  seam is cheap now and issue-prone to retrofit, so it's a foundational primitive, not deferred.
  Decision D34.)

## Forward-compat & infrastructure

- **Engine facade** — a high-level API layered over R3F/Three (`Three → R3F → threshold facade →
  Games`) so most Games place/move entities and use prebuilt camera rigs **without touching
  Three**. It *is* how the world-primitive library presents itself, and it's the
  **renderer-swap seam** (most game code stays renderer-agnostic — insurance, not full-portability,
  since escape hatches to raw R3F/Three leak).
- **Client-agnostic contract** — all authoritative state lives on the **server** as plain
  serializable data, exposed via a **language-neutral protocol** (JSON now; a cross-language
  binary format later, so e.g. C# types can be generated). The client is a thin
  **`render(state) + sendInput`** that persists only its own **identity** (browser localStorage,
  Unity PlayerPrefs, …). Nothing in the contract assumes a browser; no authoritative state or
  game-deciding logic lives in the client. Consequence: a non-Three client (e.g. Unity) is mostly
  a **re-skin**, not a logic rewrite (except the prediction tier, which needs the reducer
  in-language).
- **Message codec / `THRESH_WIRE`** — the serialization seam: each wire message is declared
  **once** (a Zod schema → runtime validation + the TS type), and a pluggable encoder turns an
  instance into the configured format. A single config flag (`THRESH_WIRE=json|binary`) flips the
  *whole* wire between readable **JSON** (default; debuggable) and a compact binary encoding
  (MessagePack/CBOR first choice) — **zero per-call-site effort** (one choke point). None built
  now (JSON only).
- **Virtual controls** — a **mobile-first declarative overlay** (joysticks → 2D vector/axis,
  buttons → actions, sliders, d-pads, gesture zones, at arbitrary anchored positions), each mapped
  to arbitrary axes/actions in the virtual-controller stream. Desktop maps the same abstract
  inputs to keyboard/mouse; game logic reads abstract axes/actions, source-blind. (Distinct from
  the **Virtual controller**, which is the resulting normalized input *stream*.)
