# threshold — planning notes (scratch)

> ⚠️ **HISTORICAL / SUPERSEDED.** The canonical, polished spec is
> `docs/plans/2026-07-19-threshold-design.md`. This file is the chronological brainstorm
> (batches 1–10) kept for *rationale*; it is NOT authoritative for correctness. Notably, the
> instance tier was renamed **`Match` → `Room`** (Server → Realm → Game → **Room**) and earlier
> batches use pre-rename names (World/House/Room→Realm/Game/Room) — read them through the design doc.

> Working name: **threshold** — the doorway/frame you pass through into each world
> (fits the "Nightmare Before Christmas Holiday Doors" hub metaphor). Renameable.
>
> Status: **design → POC scaffolding.** The initial build is explicitly a **POC
> (build-to-learn, disposable) — NOT V1.** Do not force the scaffolding into a V1; promotion
> is a decision made *after* learning. Deferred wants live in `user-wants.md`. This doc locks
> decisions so we can pressure-test them.

---

## The pitch (verbatim, from the original request)

> hi! i'd like to create a sort of local steam / mini-game setup at home with custom games... mini-game is not necessarily the right word? more of a suite of games, even if some end up being whole entire games themselves.
>
> my buddy and i, and my family and i, all like playing games periodically together, and i think it'd be cool to be able to custom roll our own. for my buddy and i, we typically just use our keyboards at our computers, sometimes on different networks. for my family, we typically connect our phones to a website via some join code and use our phones as controllers for our player. my buddy and i will usually play something like Unturned or a strategy game like Pente. my family and i usually play party games with quizzes, trivia, silly scrollers, etc...
>
> what i'm envisioning is something where we have some common UI elements and player characters to give the sense of a single player traversing multiple "worlds" where each one is its own game. common ui elements like displaying your character's name / stats / minimap might be shared across games, even if themed slightly differently sometimes for that specific game rather than implementing the default theme for those ui elements. some elements might be dropped altogether -- i don't necessarily need a compass overlay at the top of the screen if i'm playing a trivia game. some might be kept just to help retain the feel of "this is a shared universe" -- e.g.: the minimap. not relevant in a trivia game, but helps cement the vibe. even a backpack of inventory might be cool to carry into a trivia game. and why not? i carry my backpack with me sometimes to different places even if i don't need all/any of the stuff in it :shrug: and with a carryable backpack of inventory, we can even lean into cool crossover stuff where i can bring some Unturned-style game's 3D gun into my Super Meatboy style 2D sidescroller game :p or an apple that boosts your health in one game into my trivia game, and it has some similar-but-slightly-novel effect in the different game (which lends to the idea that perhaps all games should share all common objects and define how they handle common categories of objects/uses/effects).
>
> that said, when my buddy and i built Pente3D (as the name suggests, a 3D version of Pente) with AI, we ran into all manner of issues lol. we're on a 3rd rebuild now hoping it goes well :p we'd prefer -- since this is for funsies -- if we didn't have to guide an AI toooo much. but that means strong foundation that supports and makes it easy to build a wide variety of games we might play -- from simple text based games to 3D games to Unturned-style FPS type games to party trivia games and sidescrollers. doable, just means some effort needs to be put into the initial modeling, providing a wide library of reusable components, ensuring its very modular, and putting thought towards how we ensure those components seamlessly fit together for a unified experience across games (and perhaps easily translate from 3D to 2D if we want to use the same 3D component in a 2D sidescroller).
>
> anywho, that's the pitch lol. wanna help me plan and build?

---

## North stars (what "done right" feels like)

- **One traveler, many worlds.** A single character with a name, stats, and a backpack
  walks through a hub of "doors," each door a different game. Shared UI cements the
  "this is one universe" vibe even when a given element is mechanically irrelevant.
- **Crossover is a feature.** A 3D gun from an FPS shows up in a 2D sidescroller; an
  apple that heals in one game does something similar-but-novel in trivia.
- **Low AI-guidance to add a game.** Strong foundation + a big library of reusable,
  composable, configurable components so a future human/AI assembles a new game by
  *composing*, not reinventing.
- **This is for funsies.** Optimize for fun + flexibility over rigor/perf.

---

## Locked decisions (with rationale)

### Play model: one engine, not two
- **Decision:** No "party engine" vs "buddy engine." One engine.
- **Context:** Two play contexts — buddy (keyboards, cross-network) and family
  (phones-as-controllers, shared screen, usually same-room).
- **Rationale:** The input device (phone vs keyboard) is NOT the thing that splits the
  engine — both normalize to an input stream ("virtual controller"). The real seam is
  **render topology** (see glossary) + **netcode tier**, and those are *pluggable
  dimensions per game*, not separate engines.

### Always ship an authoritative server; browsers are the only clients
- **Decision:** Ship a standalone server that is the single source of truth. Clients are
  just web browsers. Everything is network-transparent (LAN vs internet = only *where
  the server process lives*).
- **Rationale:** Collapses party-vs-buddy entirely. "Shared screen" was never about
  locality — it's just a browser client rendering the full world while others watch
  (proof: Discord-screenshare a trivia game to friends across the planet, all join the
  same server). Goal: **all games playable across the internet**, even if in practice
  buddy games run over LAN.

### Real-time vs turn-based is a superset, not a fork
- **Decision:** Same model for both — clients send input → server computes true state →
  broadcasts. Turn-based stops there. Real-time *adds* an optional **client-side
  prediction + reconciliation** layer to hide latency.
- **Rationale:** That layer is client-only and changes nothing about the architecture.
  Turn-based games just leave it off. So no non-unifying consideration; only cost
  differs.

### Input authorization via declarative "input gates"
- **Decision:** Every game declares a set of input gates (not-your-turn, dialogue-open,
  stunned, dead, ...). Engine uniformly drops gated input + fires a per-game feedback
  hook. FPS declares zero gates.
- **Rationale:** Unifies "whose input counts when" across turn-based and real-time.
  (Note: input *authorization* is a separate problem from netcode / world-state
  *agreement*.)

### Surfaces vs Views (see glossary)
- **Decision:** Separate **views** (a player's camera into the world) from **surfaces**
  (a physical display/tab/phone). Shared-screen = all players share one view on one
  surface. Per-player-view = one view per player, *packed onto* surfaces (2 computers
  across the net = one view/surface each; 3 phones at one TV = 3 views on one surface =
  split-screen). Same rule, both cases fall out.
- **Home-page entry:** first visit asks "I am playing with [a keyboard] / [my phone]."
  Phone → shows join code, holds until first phone connects, then enters. Keyboard →
  enters directly. Either way a join code is always available (configurably hidden) so
  anyone can join from a phone anytime. Kills the "phone player is implicitly player 2"
  assumption.

### Tech stack
- **Decision:** **TypeScript everywhere** · authoritative **Node/TS server** · **React**
  for the HUD/UI chrome · **Three.js + react-three-fiber (R3F) + drei** for the game
  world.
- **Rationale:**
  - *TS everywhere* → shared item/game types are literally the same types on server +
    client; strong typing + "does it compile" is a big lever for AI-driven projects.
  - *Three (not Babylon)* → maximize the possibility space / avoid getting boxed in by a
    batteries-included engine.
  - *R3F + drei* → resolves the "Three is flexible but assembly-heavy" tension: express
    the 3D scene as composable React components (the reusable-component-library model we
    want), and unify the mental model (HUD and world are both React). drei ships a big
    prebuilt-helper library.
  - *Known pattern, not a limitation:* per-frame hot loops (e.g. FPS moving many
    entities) use `useFrame` + direct mutation, not React state.

### The "magic wand": build once, render in 2D or 3D
- **In-world objects:** because every game is a Three scene, **"2D" is just an
  orthographic camera.** So a 3D gun renders in a 2D sidescroller *for free* — same mesh,
  flat camera. Author a separate 2D sprite ONLY when you want a deliberately different
  (e.g. pixel-art) look.
- **In-world UI:** `drei`'s `<Html>` renders real React/DOM at a 3D coordinate. So a
  health-bar React component is built **once** and either floats as a screen-space HUD
  overlay (2D) or embeds above a character in 3D.

---

## Design so far: shared objects — Part 1 (LOCKED-ish)

**The inversion that makes crossover work.** Items do NOT bake in effects
(`apple.onEat = () => player.health += 20` is the trap — it hardcodes one game's meaning
and kills crossover). Instead:

- An **item** is pure, engine- and game-agnostic data (shared TS types, source of truth
  on the server):

  ```ts
  Item = {
    id: "apple",
    tags: ["food", "consumable", "organic"],
    affordances: [
      { verb: "consume", confers: { vitality: +20 } }  // abstract, NOT "health"
    ],
    representations: { mesh3d: "apple.glb", sprite2d: "apple.png", emoji: "🍎" }
  }
  ```

- Items declare **abstract affordances** (from a shared vocabulary — note `vitality`,
  not `health`). Each **game supplies an interpreter** mapping affordances → its own
  mechanics:
  - Sidescroller: `consume → vitality` ⇒ `+20 HP`.
  - Trivia: same apple ⇒ `+1 extra guess this round` (similar-but-novel; zero changes to
    the apple).
- **Result:** build the apple once. New game ⇒ write an interpreter, not new items.
  New item ⇒ works in every game that understands its affordances. `semantics` is the
  durable core; it survives renderer swaps and pivots.

---

## Durable-design principle (anti-burn-down insurance)

Separate **semantics** (data + effects, engine-agnostic) from **representation** (how
it's drawn) from **netcode** (how it syncs), with stable interfaces between them.
Rendering is the *disposable* layer; the authoritative data model is the *durable* one.
Keep the core model clean + engine-agnostic so pivots hit rendering, not game/item
definitions. Expectation: this project is build-to-learn; we WILL pivot — design for
cheap pivots, try to avoid a full v1 burn-down.

---

## Locked decisions (batch 2)

### Session hierarchy: Server → World → House → Room
- **Decision:** Four nested tiers (see GLOSSARY). **Server** (process/authority/URL) →
  **World** (isolated friend-group tenant; traveler+backpack persist here) → **House** (a
  game) → **Room** (a live match/session; join·spectate·create·rejoin).
- **Rationale:** Answers "third friend hits the URL": he joins the Server, picks a World
  (or auto-drops if server is locked to one), lands at that World's hub, can enter a House
  and spectate/join its Room. Multiple Houses/Rooms run concurrently — each Room is its own
  little live world. Rejoin falls out free (leave Checkers to reload elsewhere, return,
  rejoin your Room) because traveler state is World-scoped.
- **Per-House Room policy:** default = wait-and-watch (spectate) an active Room; Houses that
  need concurrent matches (Chess) spawn a Room per match.
- **Config:** server flag to **lock to a single implicit World** (LAN skips world-picking).
  Cheap now, saves a rebuild later. (Naming collision fixed: a *game* is now a **House**;
  *World* = tenant.)

### Core verbs are mandatory (two-tier verb system)
- **Decision:** A tiny curated set of **core verbs** every House must address or the server
  won't load it: `enter`, `exit`, `eliminated`/`die`, `resolve`, `acquire`, `vitality`.
  Houses may `optOut` (declare inert) rather than implement. Everything else = optional
  verbs under graceful degradation.
- **Rationale:** Enforces the crossover experience (poison→die works in trivia; the forcing
  function nudges whimsy/world-building or an explicit opt-out). List is cheap to tweak.

### World capabilities are advisory, not prohibitive
- **Decision:** Verb tags (`needs-space`, `needs-targets`, `needs-realtime`) pick *defaults*
  only. A House is always sovereign and may opt in to any verb (Checkers-with-guns:
  shoot a piece, consume ammo, run to another House to reload).

### Type model: tags + affordances (CONFIRMED)
- **Decision:** No hierarchy. Items *are* their tag set (multi-membership); **affordances**
  are the behavioral truth; an optional **tag-implication DAG** (`apple ⟹ food ⟹
  consumable`) saves restating. "Type" is a *query over tags*, not a declared slot.

### Unusable-handler chain
- **Decision:** Prioritized `(item) => message | null` list; first non-null wins; global
  default catch-all always present; per-House handlers optionally prepend (kept swappable).

### Tolerant reader (schema evolution — no game ever breaks on new fields)
- **Decision:** Items are open, additively-evolving records (unknown keys preserved, e.g.
  Zod `.passthrough()`). Access is **pull-based** — a House queries only what it wants
  (`hasTag`/`getAffordance`/`getProp`) and never sees unqueried fields, so it can't choke on
  them. Missing queried fields **degrade** (inert + unusable-dialogue or default), never
  crash. Extension fields **namespaced** (`drawing:brush.toeShape`).
- **Rationale:** Directly answers "ensure in a unified way that no game freaks out over
  unexpected fields." Same tolerant-reader rule already used for unknown affordances,
  extended to all item data. Lets items gain fields over time without forced back-updates.

### HUD is game-configurable
- **Decision:** HUD = declared module set; each House declares which modules are available +
  position + style/theme + trigger (always-on / on-demand / event-driven). Default theme +
  per-House override.

---

## Locked decisions (batch 3)

> **TERMINOLOGY UPDATE (applies retroactively):** the hierarchy tiers are now
> **`Server → Realm → Game → Match`**. Earlier batches say World/House/Room — read them as
> Realm/Game/Match respectively. GLOSSARY.md uses the new names throughout.

### Tolerant reader enforced by construction (not discipline)
- **Decision:** Game code never receives a raw item — only an **opaque `ItemHandle`** whose
  TS type exposes *only* query methods (`hasTag`, `getAffordance`, `getProp<T>`). Raw record
  is private/branded (no enumeration, no raw ref); instances are deep-frozen. No
  `.getObject()` provided now — add later only if unavoidable (returning a frozen clone).
- **Rationale:** "No game freaks out on an unexpected field" becomes *structurally
  impossible* (compile-time + encapsulation), not a rule people follow. User explicitly
  rejected "discipline" as the guarantee.

### One source of truth for item definitions — no per-game patches
- **Decision:** Single canonical **ItemType** definition, extended only **additively +
  namespaced** (`drawing:brush.toeShape`). No per-Game value patches (avoids veil-breaking
  drift — Game A dyes shirt blue, Game B red). Conflicting *intrinsic* values → different
  ItemTypes.
- **Key distinction introduced — ItemType vs ItemInstance:** the backpack holds
  **ItemInstances** carrying mutable per-instance state (ammo, durability, dyed color,
  inscription). Affordances act on instances (`fire` decrements *this* instance's ammo),
  never on the definition. Dissolves ~90% of apparent patch needs. Also the on-ramp to
  Part 3 (interpreters act on instances).

### Match admission = two orthogonal axes
- **Decision:** *Concurrency* (single-match vs multi-match) × *Admission* (`open-join` /
  `lobby` / `spectate-and-wait` / `spectate-only`). User's 4 presets ride on top:
  Multi-room = multi-match+open-join; Lobby = lobby; spectateAndWait = spectate-and-wait;
  default = single-match+open-join.
- **Rationale:** Composes in ways a flat preset list can't (multi-match + spectate-and-wait
  = many Chess Matches joinable only between rounds).

### Framework Vitals module (opt-in), event-based damage
- **Decision:** `vitality` core verb = mandatory acknowledgment. **Vitals module** = optional
  batteries-included implementation: independently-enable-able vitals (`health`, `hunger`,
  `thirst`, …) with overridable drain rates. Damage/heal is a **general event-based system**
  — fall damage, drain, poison, a Checkers-gun hit are all just **sources** emitting
  `damage`/`heal` events against a vital; a Game registers the sources it wants.
- **Rationale:** More composable than an enumerated damage-type list; a new source needs zero
  framework changes. "Free snacks during trivia" = disable hunger/thirst drain.

---

## Locked decisions (batch 4)

### Effects-as-data interpreter pipeline (Part 3a — CONFIRMED)
- **Decision:** Using an item affordance runs server-side through: **trigger → guard**
  (gates + does-Game-interpret-verb + required props/world-caps; fail → unusable-handler
  chain) **→ interpret** (Game's pure `(ItemHandle, actor, matchState) => Effect[]` function;
  no direct mutation) **→ apply** (dispatcher routes each effect to its owning system: shared
  `heal`/`damage` → Vitals; game-specific `grantGuess` → Game reducer; instance mutations too).
- **Rationale:** Item carries intent in shared vocabulary (`confers.vitality: 20`); each
  interpreter converts the magnitude to local currency (20 HP vs 1 guess). Interpreters are
  pure/testable; shared effects handled uniformly; no out-of-band state corruption. Cost: one
  indirection layer + a growing known `Effect` vocabulary (same governance as verbs).

### Participant + surface privacy + private-surface games
- **Decision:** Introduce **Participant** (person-level seat: input + traveler + one-or-more
  surfaces). **Surfaces** are flagged **public/shared** or **private/personal**. A Game may
  declare `requiresPrivateSurface` (secret input). If a Participant lacks one (keyboard-only
  on the public host screen), the framework runs a **device-pairing flow** to attach their
  phone as a private surface; secret prompts route only there.
- **Device pairing:** account-free — phone joins with same name → host asks "joined from
  `<Prettified UA>`, is this you?" → confirm on host → linked. Spoofable by design; host-confirm
  is the guard (fine for friends-only Realm). Accounts = optional later.

### Game Manifest (the "sign on the door")
- **Decision:** Every Game ships a **declarative Manifest** (identity, render topology +
  renderer, netcode tier, admission axes, players, vitals, HUD config, verbs
  interpreted/opted-out, surface requirements). Triple duty: server load-validation (refuse if
  mandatory verbs unaddressed) · hub door-placard rendering ("👥 2–8 · ⚠ Food drains · 🔒
  needs phone") · drives admission/HUD/pairing.
- **Rationale:** Declarative-over-imperative; one source of a Game's contract; delivers "read
  the requirements on the outside of the door before entering."

---

## Locked decisions (batch 5)

### Identity: sessionId + username now; accounts are a flex point
- **Decision:** Immutable `sessionId` (UUID in localStorage, never changes) + mutable
  `username`; traveler/backpack keyed by `sessionId` per Realm. Accounts later = additive
  layer that links sessionIds; **guest play never removed** ("mom won't make an account for
  trivia"). Composes with device-pairing.

### Generalized Vitals — no privileged "Health"
- **Decision:** Only **Vitals**, each `{id,label,color,min,max,initial,drain?,onZero?,scope,
  visible?,icon?,criticalThreshold?}`. Games declare the set they want; inter-vital effects
  are just event-based sources. **`scope: traveler|match`** decides persistence across Games.
- **Rationale:** Removes the "is Health separate from Food/Water weird?" problem — nothing is
  privileged/forced; a custom `psychic`/`sanity` vital is the same primitive.

### Status/Condition (poison carries over)
- **Decision:** Traveler-attached, Realm-persisted named effect-source in shared vocabulary
  (`poisoned` = drain `health` until cured). Applies where the target vital exists, degrades
  where it doesn't. Minimal now (name + effect + duration); no stacking/immunity yet.

### Containers + instanceId
- **Decision:** Every ItemInstance has a unique **`instanceId`**. **Container is a
  capability** (instance holding child instanceIds + `accepts()` predicate + optional
  capacity); the **backpack IS the first Container**; chests/quivers/wallets/magazines/
  equipment-slots reuse it. Currency/stacking = a `quantity` field, not N instances.

### Stress-test result: model is holding
- **Fell out for free (no new concept):** currency, equipment slots, cooldowns.
- **Consciously deferred as flex points (NOT building now):** teams/factions (Participant
  attribute), shared Realm clock / time-of-day, Game-level persistent state (base that
  outlives a Match — Realm-scoped, Game-owned). On record only.

---

## Locked decisions (batch 6)

### Sessions never merge; account claims one session
- **Decision:** `sessionId` immutable per device; **sessions never merge**; an **account claims
  exactly one session**; logging in replaces the device's current guest session; **guest play
  never removed**.
- **Rationale:** merging divergent inventories/stats has no correct answer → refusing to merge
  means never writing merge logic (right call for a funsies project).
- **Three non-merging device mechanisms:** **Pairing** (phone = auxiliary surface of a live
  Participant for secret input; no identity transfer → no conflict; THIS is how a keyboard
  player gets a private surface) · **Session transfer/locking** (move one session between
  surfaces; one active client per session; unlock from either to switch back) · **Session
  switching** (localStorage holds several ids; pick active; never merges). Locking edge-cases =
  build-time question.

### PlayerState scoped to session tiers (Realm/Game/Match)
- **Decision:** **PlayerState** umbrella (Vitals, Statuses, Inventory, …); each category scoped
  to **Realm** (default, persists across Games) / **Game** (across a Game's Matches) / **Match**
  (ephemeral). Server scope = deferred (crosses Realm isolation; global/account data only).
- **Resolution strategy per category:** `inherit` · `extend` · `isolate` · `ignore`. (Renames
  the earlier Vital `traveler|match` scope → `Realm|Game|Match`.)
- **Inventory locked:** hardcoded to `inherit`/`extend` — Realm backpack always present + travels;
  Games may extend (Match loadout) or restrict usability, never isolate/ignore. Forces the
  unified experience at the data layer.

---

## Core principle: a reusable-component library *beyond items*

**Goal (from the original pitch, elevated to first-class):** a rich library across *every*
layer so a future Claude composes a new game ~90% from prebuilt parts + thin bespoke glue.
Categories:

0. **Engine facade** (over R3F/Three): the simple high-level API most games use so they never
   touch Three directly (place/move entities, attach sprite/model, prebuilt camera rigs);
   escape hatch to R3F/raw Three for stronger control. This *is* how the rest of the library
   presents itself; also a renderer-swap seam. See batch 8.
1. **World primitives** (R3F/Three, via the facade): globe, board/grid, tilemap, terrain,
   **camera rigs** (2D-ortho, top-down, isometric, FPS), character/avatar controller, projectile.
2. **UI/HUD** (React): bars, nameplate, minimap, dialog, timer, scoreboard, lobby, join-code,
   question-card, answer-buttons, buzzer.
3. **Layout templates:** shared-screen, split-screen, phone-controller pads, quiz layout
   (host board + phone answer pad).
4. **Mechanic systems:** turn manager, round/timer loop, scoring, matchmaking/lobby, grid
   movement, hit detection, voting/buzzer, quiz Q&A flow, spawner.
5. **Input schemes:** d-pad, aim+fire, text-entry, buzzer, drawing — plus the **virtual-controls
   overlay** system (batch 8), all feeding the normalized virtual-controller stream.
6. **Interpreters/effects:** reusable affordance interpreters.

**Worked example (user's):** "globe country-quiz" = Globe primitive + marker-placement +
quiz-Q&A mechanic + scoring + round-timer + text/multiple-choice input + standard HUD ≈ 90%
prebuilt; bespoke glue = "pick a random country, place the X, check the answer."

**POC discipline:** do NOT pre-build the library (over-design trap). **Grow it bottom-up** —
the two dissimilar POC games (trivia + sidescroller) force out the first real components; the
scaffolding's job is clean **contribution pattern + package boundaries** so the library
*compounds* per game instead of each game reinventing.

---

## Locked decisions (batch 7 — the "B pass", POC-scoped)

> Each notes the cheap POC choice + the deferred want (→ `user-wants.md`).

### Backpack persistence
- **Decision:** Backpack = Realm-scoped Container of ItemInstances keyed by `sessionId`, held
  by the authoritative server; instance-state changes write back immediately. Crossover loop
  (pick up gun → carry → reload elsewhere) works because it's one Realm-scoped store.
- **POC:** in-memory per-Realm (lost on restart). **Deferred:** durable store (SQLite/file).

### Hub / Holiday-Doors
- **Decision:** Realm hub renders a door per Game from its Manifest (placard: name/art, player
  count, vitals warnings, requirements, active-Match count); entering → join/spectate/create
  per admission policy. **Insight: the hub is itself just a special Game** (Three scene, doors
  = interactable objects), so the immersive version is a later skin.
- **POC:** simple placard grid. **Deferred:** immersive walkable hub.

### Trading subsystem
- **Decision:** Cross-cutting, traveler/hub-level. Give/trade = **authoritative atomic move**
  of an ItemInstance (instanceId + state) between two sessions' Realm backpacks — **no cloning**
  (prevents dupe exploits). Give = one-way; trade = two-way + confirm.
- **POC:** hub-level give/trade with a confirm handshake. **Deferred:** in-Game trading, escrow.

---

## Locked decisions (batch 8)

### Engine facade over Three.js
- **Decision:** A high-level **threshold engine facade** layered on R3F so most games never
  touch Three directly (place/move entities, attach sprite/model, use prebuilt camera rigs).
  Escape hatch: drop to R3F or raw Three for stronger control. The facade *is* the engine layer
  of the component library and the public "representation" API.
- **Rationale:** Simplest possible game-authoring API (user's goal: "a game doesn't even have to
  know Three.js is under the hood"). **Bonus:** it's a **renderer-swap seam** — most game code
  stays renderer-agnostic, reclaiming much of the "boxed into a library" flexibility (insurance,
  not a full portability guarantee — escape hatches leak).
- **POC:** facade + a few primitives (scene/entity, ortho-2D camera rig, sprite helper). Full
  surface grows bottom-up.

### Mobile-first for every game + virtual-controls system
- **Decision:** Every game renders **aesthetically on mobile** (responsive layout/HUD/canvas),
  even where control is wonky (FPS). Wonky *control* accepted; ugly *rendering* never. Baked into
  all layout/HUD components.
- **Virtual controls:** a declarative overlay system — joysticks (→ 2D vector / axis), buttons
  (→ actions), sliders, d-pads, gesture zones — at **arbitrary anchored positions**, each mapped
  to **arbitrary axes/actions** in the normalized virtual-controller stream. Desktop maps the
  *same abstract inputs* to keyboard/mouse; game logic reads abstract axes/actions, source-blind.
- **POC:** responsive rendering + a basic joystick + button. Full control suite grows
  (→ `user-wants.md`).

---

## Locked decisions (batch 9)

### Multiple surfaces per session via a surface ROLE axis (refines batch 6)
- **Decision:** A session/Participant may attach **many surfaces**, each with a **role**:
  **primary-control** (drives main input; **exactly one active at a time** so two devices never
  fight over one character; "session transfer" = handing off this role) and **companion**
  (arbitrarily many; **Game-defined** capabilities from pure read-only — minimap, placed
  base-cam/monitor, spectator angle — through *scoped writes that don't conflict with primary
  control* — submit secret answer, ping map, place camera).
- **Unifies** three previously-separate ideas: the private secret-input pad, the FPS
  second-informational-screen, and the one-controller-per-character guarantee → all just
  "surface role."
- **Sync is free:** all of a Participant's surfaces render *assigned views* of the same
  server-authoritative stream. No new machinery; **no-merge/no-drift guarantee preserved** (only
  the server writes state; only one surface holds primary control).
- **Refines batch 6:** "one active client per session" → "one *primary-control* surface per
  session (hand-off allowed); arbitrary *companion* surfaces."
- **POC:** put the cheap surface-role *seam* in now (load-bearing). Actual companion-screen
  features (second-screen minimap, base-cam) grow later (→ `user-wants.md`).

---

## Hard invariants (MUST enforce — server-side, POC day one)

Favor these **strongly** in the design; they are cheap, load-bearing guarantees, not deferrals.

1. **Single primary surface.** At most **one** primary-control surface per session, *ever*. Role
   switches require a server-verified **handoff handshake** — no silent/implicit promotion.
2. **Two hard checks (authority-side):**
   - **(a) Uniqueness:** reject/repair any state that would give a session >1 primary surface —
     checked **atomically at every role assignment**.
   - **(b) Provenance:** **never** action a state-changing request unless it originates from the
     session's *current* primary surface — checked **at the point of actioning any state-changing
     input**; non-primary sources are dropped (companions may perform only their Game-scoped,
     non-state-conflicting interactions).

These two checks are the guarantee that no session ever has multiple primaries and that no
non-primary source can mutate authoritative state.

---

## Locked decisions (batch 10 — the "third leg": MatchState + review actions)

> Prompted by the gap review: the **item** pillar was over-served, the **non-item game-logic**
> pillar under-served. The two POC games (esp. trivia) can't be built without this — it fills a
> hole, it is not new ambition.

### MatchState — first-class peer of Inventory & Vitals
- **Decision:** Game-owned, **strongly-typed, server-authoritative reducer state** (board,
  current question, projectiles, turn order, world entities). **Key distinction:** Items are
  cross-game → *open / tolerant-reader*; **MatchState is Game-private → closed & fully typed**
  (the Game owns its own shape, no tolerant-reader needed). Declared in the Manifest; synced via
  the Game's netcode tier (snapshots). Names the "Game reducer" from batch 4: game-specific
  (namespaced) effects are actions dispatched to this reducer; shared effects (`heal`/`damage`)
  stay framework-owned → Vitals.

### Interpreter context — a frozen public contract (get right BEFORE any interpreter)
- **Decision:** Widen `(ItemHandle, actor, matchState) => Effect[]` to `(ctx) => Effect[]` where
  `ctx = { item, actor, target?/targets?, participants, matchState (read view), worldQuery? }`.
  **Effects name their subject/target** so multi-target affordances work (grenade area-damage,
  shoot-a-piece, feed-another-player an apple). Target resolved from input (aim/click → target id)
  before interpretation.
- **Rationale:** widening this later is a breaking change across every game.

### Effect ordering & atomicity
- **Decision:** Effects apply **sequentially in emission order, within one server transaction,
  all-or-nothing on error.** Interpreters see the **pre-effect** snapshot (purity). Derived
  events (`onZero`, cascades) fire **after** the batch settles.

### MatchOutcome / scoring
- **Decision:** `resolve` emits a **MatchOutcome**: per-participant `{ rank/score/status }` +
  match-level `{ winner | draw }`. Score = a **Match-scoped Vital** (composes) or a scoreboard
  module. Enables a shared "you won" HUD + trophy-item crossover.

### World-owned items
- **Decision:** The Match owns a **root world Container** — ground loot, board pieces, spawned
  pickups are instances in a **Match-owned** container (not a backpack). Acquisition = the trading
  **atomic-move** primitive; server serialization → race-free (two players grabbing one med-kit
  resolves deterministically).

### Turn manager
- **Decision:** A standard MatchState reducer module owning `currentTurn`; the input **gate** is a
  thin read over it. No new concept.

### Match lifecycle & connection state (cheap, load-bearing — from both agents)
- **Decision:** Participant **connection state** `connected | disconnected-grace | gone`. Per-Game
  **disconnect policy** (Manifest field): `freeze | forfeit | skip-turn | pause-match`.
  **Match-empty policy:** reap-immediately vs keep-N-min for rejoin. Clarifies rejoin:
  **rejoin = reattaching to a still-live Match**; Match-scoped state is held server-side across the
  grace window; only *ending* the Match discards it.

### Review dispositions (both agents)
- **Actioned here (batch 10):** MatchState leg · interpreter ctx · effect ordering · outcome/
  scoring · world container · turn manager · connection/lifecycle (covers gap-agent #1,2,3,4,5,6,12
  and consistency-agent #2).
- **To bake into the consolidated design doc (canonical fixes):** World/Houses→Realm/Games in the
  stale "next" section · 3-tier netcode enum in prose (batch 1) · Participant = **Realm**-level seat
  (not Match-bound) · `vitality` core-verb reworded as a *capability acknowledgment* (not an action
  verb) · "each `sessionId` immutable" wording (drop "per device" cardinality) · Vital `min=0,max=100`
  defaults · **namespaced** game-specific effects (`trivia:grantGuess`) · Manifest-validation fails
  **per-Game not per-Server** (disabled placard + reason) · a **can't-acquire** handler mirroring the
  unusable-handler chain.
- **Parked to build-time:** spectator→player seat-materialization hook · pure-text HUD-overlay
  confirmation · container-overflow feature depth.

---

## Open threads / next

1. **Shared objects — Part 3:** the cross-game **effect/interpreter system** in depth +
   backpack persistence mechanics at the World level.
2. **Trading subsystem:** cross-cutting share/give/trade of backpack items (traveler/hub
   level, around Houses). Design TBD.
3. **Architecture / flex points:** the big composability discussion the user flagged.
4. **First vertical slice:** trivia (shared-screen, thin controllers) + a tiny 2D
   sidescroller (per-player-view, inventory) — deliberately dissimilar to force the
   surface/view + item abstractions to be real. Sidescroller stays latency-tolerant
   (LAN/local server, no prediction) for slice 1; "add prediction layer" is a later
   milestone triggered by playing it across the internet and feeling the lag.
5. **Home page / hub design:** the World's "Holiday Doors" traveler-through-Houses hub.
6. **Renderer rule (LOCKED):** HUD always React/DOM (renderer-agnostic); world has exactly
   two sanctioned renderers — React/DOM (text/pure-UI Houses) or Three+R3F (anything
   spatial). No third per-House renderer; exotic libs allowed only as *content inside* a
   sanctioned surface (e.g. a 2D `<canvas>` drawing surface shown as a texture in Three).
7. **GLOSSARY.md:** keep it authoritative as language solidifies.

---

## Stress-test roster (the recurring exercise)

Repeatedly throw wildly varied games at the current model and hunt for breakage /
resolvable friction. Starting roster (grow it):

- Unturned-style **FPS** (real-time, per-player-view, cross-network — the hard corner)
- **Pente / Pente3D** (turn-based strategy, per-player-view)
- Party **trivia / quiz** (shared-screen, thin controllers)
- **Worms**-style artillery (turn-based, per-player-view, physics/projectiles)
- **Super Meatboy**-style 2D **sidescroller** (real-time-ish, inventory, crossover)
- Simple **text-based** game (no 3D at all — does the model survive "no world"?)
- "Silly scrollers" / party mini-games (family-facing)

_(Add: rhythm game? drawing/Pictionary? co-op vs competitive? asymmetric roles? spectators?)_
