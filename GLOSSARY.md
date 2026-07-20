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
     authority to hide latency. Only real-time-across-the-internet needs this.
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
- **Participant** — a connected person's seat in a Match. Owns an input source (virtual
  controller), a **traveler** (character + backpack), and **one or more surfaces** (each with a
  privacy + role). The person-level entity that `View`/`Surface`/input all attach to. All the
  Participant's surfaces render *assigned views* of the same server-authoritative stream, so
  they stay in sync for free (no new machinery; still nothing to merge).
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
- **Representation** — how an item is drawn in a given context: `mesh3d`, `sprite2d`,
  `glyph`, `emoji`. Default: reuse the 3D mesh flattened by an orthographic camera in 2D;
  supply a bespoke 2D sprite only for a deliberately different look.
- **Interpreter** — a per-game mapping from abstract affordances → that game's concrete
  mechanics (e.g. `vitality` ⇒ `+HP` in a sidescroller, ⇒ `+1 guess` in trivia). New game
  ⇒ new interpreter, not new items.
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
- **Currency / stacking** — no new concept: an item tagged `currency` (or any stackable) with
  a `quantity` in instance state, not N separate instances.
- **ItemHandle** — the opaque accessor that is the ONLY surface game code touches. Exposes
  *only* query methods (`hasTag`, `getAffordance`, `getProp<T>`); the raw record is
  private/branded with no enumeration and no raw ref. Instances are deep-frozen. No
  `.getObject()` is provided (add later only if truly needed, returning a frozen clone).
- **Backpack / Inventory** — a player-owned collection of ItemInstances that persists as the
  traveler moves between Games within a Realm (a Game may not *use* everything, but carries
  it).
- **Core verb (mandatory)** — a verb every Game MUST address or the server refuses to load
  it (enforces the crossover experience). Tiny, tweakable list: `enter`, `exit`,
  `eliminated`/`die`, `resolve` (reach an end/win state), `acquire`, `vitality`. A Game may
  formally `optOut` (declare it does nothing) rather than implement real behavior.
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
Server → Realm → Game → Match
```

- **Server** — the process / authority / one URL (also defined under networking).
- **Realm** — an isolated tenant on the server: a group of friends' shared space,
  invisible to other Realms on the same server. The **traveler + backpack persist at this
  level**, across Games. Config: a server may be **locked to a single implicit Realm**
  (LAN convenience — skips the "pick a Realm" step).
- **Game** — a single game reachable from the hub (Checkers, Trivia, UnturnedClone); its
  own rules, render topology, netcode tier, and interpreters. Contains one or more Matches.
  (Renamed from "House"; and note this is the tier formerly colliding with "World.")
- **Game Manifest** — a Game's **declarative contract**, readable without running it. Carries
  identity (name/theme/art), render topology + renderer, netcode tier, Match admission (both
  axes), player min/max + roles, vitals config, HUD config, interpreted/opted-out verbs, and
  surface requirements (e.g. `requiresPrivateSurface`). Triple duty: (1) the server
  **validates** it at load and refuses the Game if mandatory core verbs are unaddressed; (2)
  the hub **renders the door placard** from it (*"👥 2–8 · ⚠ Food drains · 🔒 needs your
  phone"*); (3) **drives** admission, HUD assembly, and surface-pairing prompts.
- **Match** — a live session/instance of a Game (join · spectate · create · **rejoin**).
  Default on entering a Game with an active Match: **wait-and-watch (spectate)**.
- **Match admission (two axes)** — how you get into a Match:
  - *Concurrency:* single-match vs **multi-match** (many concurrent Matches).
  - *Admission:* `open-join` · `lobby` · `spectate-and-wait` (join only on an event, e.g.
    next round) · `spectate-only`.
  - Friendly presets on top: *Multi-room* = multi-match + open-join; *Lobby* = lobby;
    *spectateAndWait* = spectate-and-wait; *default* = single-match + open-join. (Compose:
    multi-match + spectate-and-wait = many Chess Matches joinable only between rounds.)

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
- **Vitals module** — an *optional* framework implementation of the `vitality` core verb.
  **There is no privileged "Health"** — only **Vitals**, each declared as
  `{ id, label, color, min=0, max=100, initial, drain?, onZero?, scope, visible?, icon?,
  criticalThreshold? }`. `health`/`hunger`/`thirst`/custom `psychic`/`sanity` are all just
  Vitals; a Game declares the *set* it wants in its Manifest. Inter-vital effects ("hunger
  empty → drains health") are just event-based **sources**. Damage/heal is a general
  event-based system (fall, drain, poison, a Checkers-gun hit are all sources emitting
  `damage`/`heal` against a vital). Core verb = mandatory acknowledgment; Vitals module =
  the batteries-included way to satisfy it.
- **PlayerState** — umbrella for a player's mutable state (**Vitals, Statuses, Inventory**,
  …). Any category can be **scoped** to a session tier: **Realm** (persists across all Games —
  default home for health/status/backpack), **Game** (persists across that Game's Matches, no
  leak to other Games), or **Match** (ephemeral). (**Server** scope exists as the outermost
  tier but crosses Realm isolation → reserved for global/account data; **deferred**.)
- **PlayerState resolution strategy** — how a Game/Match handles each PlayerState category:
  **inherit** (use the Realm instance directly) · **extend** (inherit Realm + add local, e.g.
  Realm `health` + Game-local `psychic`) · **isolate** (fresh local copy; no propagation up) ·
  **ignore** (absent here).
- **Inventory scope (locked)** — Inventory is **hardcoded to `inherit`/`extend`** — the Realm
  backpack is always present and always travels; a Game may extend with a Match-scoped loadout
  container or restrict usability (via `accepts`/interpreters), but may **never** `isolate` or
  `ignore` it. Enforces the unified experience at the data layer.
- **Vital scope** — a Vital's PlayerState scope: **Realm** (persists across Games, e.g.
  `health`), **Game** (across a Game's Matches), or **Match** (resets, e.g. a "focus meter").
- **Status / Condition** — a named, traveler-attached effect-source expressed in shared
  vocabulary (`poisoned` = "drain `health` 2/s until cured"), persisted at the Realm level
  like the backpack. Applies in any Game that has the target vital; **degrades** (carried but
  inert, optionally shown as an icon) where a Game lacks it. Kept minimal (name + effect +
  optional duration); no stacking/immunity rules yet (YAGNI).
